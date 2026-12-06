const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { Pool } = require("pg");
const request = require("supertest");
const { createApp } = require("../src/app");
const { createDatabasePool, databaseOptions } = require("../src/config/database");
const { createPostgresStore } = require("../src/store/postgres.store");

const sessionSecret = "test-only-session-secret-not-for-local-use";
const adminUrl = process.env.TEST_DATABASE_ADMIN_URL;
const migrations = ["001_initial_schema.sql", "002_blog_crud.sql"]
  .map((name) => readFileSync(path.join(__dirname, "../database", name), "utf8"));

test("uses certificate verification and rejects TLS overrides in the URL", () => {
  const hosted = "postgresql://example:password@db.example.test:5432/postgres";
  assert.deepEqual(databaseOptions({ DATABASE_URL: hosted }).ssl, { rejectUnauthorized: true });
  assert.throws(() => databaseOptions({ DATABASE_URL: hosted + "?sslmode=disable" }), /no query options/);
  assert.throws(() => databaseOptions({ DATABASE_URL: hosted, DATABASE_SSL: "disable" }), /loopback/);
  assert.throws(() => databaseOptions({}), /DATABASE_URL/);
  assert.throws(() => createApp({ sessionSecret }), /store is required/);
});

test("database errors return sanitized service-unavailable responses", async () => {
  const brokenStore = createPostgresStore({
    async query() {
      throw new Error("internal driver diagnostic containing credentials");
    },
  });
  const app = request(createApp({ sessionSecret, store: brokenStore }));
  const expected = { error: { message: "The blog database is temporarily unavailable." } };
  await app.get("/api/health").expect(503, expected);
  await app.get("/api/blogs").expect(503, expected);
  await app.get("/api/blogs/5d478d12-1503-44ee-a2e5-eb65dbc8a00b").expect(503, expected);
  await app.post("/api/auth/login").send({ email: "test@example.test", password: "TestPassword42" })
    .expect(503, expected);
});

test("PostgreSQL migration, permissions, signup races and durable blogs", {
  skip: !adminUrl && "TEST_DATABASE_ADMIN_URL is only for an isolated disposable PostgreSQL cluster",
}, async (t) => {
  const url = new URL(adminUrl);
  assert.ok(["127.0.0.1", "[::1]"].includes(url.hostname) &&
    /^\/codomax_test_[a-z0-9_]+$/.test(url.pathname) && !url.search && !url.hash,
  "Use a disposable local PostgreSQL database named codomax_test_…");
  const admin = new Pool({ connectionString: url.href, ssl: false, connectionTimeoutMillis: 3000 });
  t.after(() => admin.end());
  const { rows: [state] } = await admin.query(`
    SELECT to_regnamespace('codomax_blog') IS NULL AS fresh_schema,
      NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('codomax_blog_app', 'anon', 'authenticated', 'service_role')) AS fresh_roles
  `);
  assert.ok(state.fresh_schema && state.fresh_roles, "Integration tests require a fresh disposable cluster");

  const roleSecret = randomBytes(24).toString("hex");
  await admin.query(`
    CREATE ROLE codomax_blog_app LOGIN NOINHERIT NOBYPASSRLS PASSWORD '${roleSecret}';
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
  `);
  await admin.query(migrations[0]);

  const runtimeUrl = new URL(url);
  runtimeUrl.username = "codomax_blog_app";
  runtimeUrl.password = roleSecret;
  const poolOptions = { DATABASE_URL: runtimeUrl.href, DATABASE_SSL: "disable" };
  const runtime = createDatabasePool(poolOptions);
  t.after(async () => {
    if (!runtime.ending) await runtime.end();
  });
  const app = createApp({ sessionSecret, store: createPostgresStore(runtime) });
  const agent = request.agent(app);
  await agent.get("/api/health").expect(503);
  await admin.query(migrations[1]);
  await admin.query(migrations[1]);
  await agent.get("/api/health").expect(200);
  await agent.get("/api/blogs").expect(200, { blogs: [] });

  const user = {
    fullName: "PostgreSQL Test Author",
    email: " Database@Example.test ",
    password: "TestPassword42",
    termsAccepted: true,
  };
  const article = {
    title: "Database-backed post",
    category: "Backend",
    content: "This post must still appear after the Express application and PostgreSQL pool restart.",
  };

  const results = await Promise.all([
    agent.post("/api/auth/register").send(user),
    agent.post("/api/auth/register").send({ ...user, email: "database@example.test" }),
  ]);
  assert.deepEqual(results.map((response) => response.status).sort(), [201, 409]);
  const { user: createdUser } = results.find((response) => response.status === 201).body;
  assert.equal(createdUser.email, "database@example.test");
  assert.equal(createdUser.passwordHash, undefined);
  assert.equal(createdUser.password, undefined);

  const { rows: storedUsers } = await admin.query("SELECT email, password_hash FROM codomax_blog.users");
  assert.equal(storedUsers.length, 1);
  assert.match(storedUsers[0].password_hash, /^\$2[aby]\$/);
  assert.notEqual(storedUsers[0].password_hash, user.password);
  await agent.post("/api/blogs").send(article).expect(401);
  await agent.post("/api/auth/login").send({ email: user.email, password: "incorrect" }).expect(401);
  await agent.post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200);
  await agent.get("/api/auth/me").expect(200, { user: createdUser });
  const { body } = await agent.post("/api/blogs").send({ ...article, author: "Client-supplied author", authorId: "irrelevant" }).expect(201);
  assert.equal(body.blog.author, user.fullName);
  assert.equal(body.blog.authorId, undefined);
  assert.equal(body.blog.email, undefined);
  const { rows: [storedBlog] } = await admin.query("SELECT author_id FROM codomax_blog.blogs WHERE id = $1", [body.blog.id]);
  assert.equal(storedBlog.author_id, createdUser.id);

  for (const role of ["anon", "authenticated", "service_role"]) {
    const { rows: [permissions] } = await admin.query(`
      SELECT has_schema_privilege($1, 'codomax_blog', 'USAGE') AS can_use,
        has_table_privilege($1, 'codomax_blog.users', 'SELECT') AS can_read_users,
        has_table_privilege($1, 'codomax_blog.blogs', 'INSERT') AS can_write_blogs,
        has_any_column_privilege($1, 'codomax_blog.blogs', 'UPDATE') AS can_update_blogs,
        has_table_privilege($1, 'codomax_blog.blogs', 'DELETE') AS can_delete_blogs
    `, [role]);
    assert.deepEqual(permissions, { can_use: false, can_read_users: false, can_write_blogs: false, can_update_blogs: false, can_delete_blogs: false });
  }
  for (const column of ["author_id", "id", "created_at"]) {
    await assert.rejects(runtime.query(`UPDATE codomax_blog.blogs SET ${column} = ${column}`), { code: "42501" });
  }
  await assert.rejects(runtime.query("UPDATE codomax_blog.users SET full_name = full_name"), { code: "42501" });
  await assert.rejects(runtime.query("DELETE FROM codomax_blog.users"), { code: "42501" });

  const postUrl = `/api/blogs/${body.blog.id}`;
  const visitor = request.agent(app);
  const otherUser = { ...user, email: "other@example.test" };
  await visitor.post("/api/auth/register").send(otherUser).expect(201);
  await visitor.post("/api/auth/login").send({ email: otherUser.email, password: otherUser.password }).expect(200);
  await visitor.get(postUrl).expect(200, { blog: { ...body.blog, canEdit: false } });
  await visitor.patch(postUrl).send({ title: "Visitor edit" }).expect(404);
  await visitor.delete(postUrl).expect(404);
  await agent.patch(postUrl).send({ author_id: createdUser.id }).expect(400);
  const updated = await agent.patch(postUrl).send({ category: "Database", excerpt: "A new persistent excerpt" }).expect(200);
  assert.equal(updated.body.blog.createdAt, body.blog.createdAt);
  assert.equal(updated.body.blog.author, user.fullName);
  assert.equal(updated.body.blog.title, body.blog.title);
  const { rows: [updatedRow] } = await admin.query("SELECT author_id FROM codomax_blog.blogs WHERE id = $1", [body.blog.id]);
  assert.equal(updatedRow.author_id, createdUser.id);

  await runtime.end();
  await agent.get("/api/health").expect(503);
  const nextPool = createDatabasePool(poolOptions);
  t.after(() => nextPool.end());
  const nextApp = request.agent(createApp({ sessionSecret, store: createPostgresStore(nextPool) }));
  await nextApp.get("/api/auth/me").expect(401);
  await nextApp.post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200, { user: createdUser });
  const owned = { ...updated.body.blog, canEdit: true };
  await nextApp.get("/api/blogs").query({ search: "PERSISTENT excerpt", category: "Database" }).expect(200, { blogs: [owned] });
  await nextApp.get("/api/blogs").query({ search: "persistent excerpt", category: "Backend" }).expect(200, { blogs: [] });
  await nextApp.get(postUrl).expect(200, { blog: owned });
  await nextApp.get("/api/blogs/5d478d12-1503-44ee-a2e5-eb65dbc8a00b").expect(404);
  await nextApp.delete(postUrl).expect(204);
  await nextApp.delete(postUrl).expect(404);
  await nextApp.get(postUrl).expect(404);
  const { rows: [remaining] } = await admin.query("SELECT count(*)::int AS count FROM codomax_blog.blogs");
  assert.equal(remaining.count, 0);
});
