const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { Pool } = require("pg");

const adminUrl = process.env.TEST_DATABASE_ADMIN_URL;
const migration = readFileSync(path.join(__dirname, "../../supabase/migrations/20261206000000_initial_schema.sql"), "utf8");

test("migration guards existing data and enforces the blog and profile RLS policies", {
  skip: !adminUrl && "Set TEST_DATABASE_ADMIN_URL for a disposable local PostgreSQL cluster",
}, async (t) => {
  const url = new URL(adminUrl);
  assert.ok(["127.0.0.1", "[::1]"].includes(url.hostname) &&
    /^\/codomax_test_[a-z0-9_]+$/.test(url.pathname) && !url.search && !url.hash,
  "Use a new disposable loopback PostgreSQL database named codomax_test_…");
  const pool = new Pool({ connectionString: url.href, ssl: false });
  t.after(() => pool.end());
  const { rows: [state] } = await pool.query(`
    SELECT to_regnamespace('auth') IS NULL AND to_regnamespace('codomax_blog') IS NULL
      AND to_regclass('public.profiles') IS NULL
      AND NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon', 'authenticated')) AS fresh
  `);
  assert.equal(state.fresh, true);

  // Standalone PostgreSQL fixture supplies only the Supabase identity primitives.
  await pool.query(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    CREATE SCHEMA codomax_blog;
    CREATE TABLE codomax_blog.users (id int);
    INSERT INTO codomax_blog.users VALUES (1);
  `);

  const client = await pool.connect();
  try {
    await assert.rejects(client.query(migration), /explicit migration plan/);
    await client.query("ROLLBACK");
    assert.equal((await client.query("SELECT count(*)::int AS count FROM codomax_blog.users")).rows[0].count, 1);
    await client.query("DELETE FROM codomax_blog.users");
    await client.query(migration);

    const owner = randomUUID();
    const visitor = randomUUID();
    await client.query("INSERT INTO auth.users VALUES ($1, $3), ($2, $3)",
      [owner, visitor, { full_name: "Identical Display Name" }]);
    const as = async (role, identity = "") => {
      await client.query("RESET ROLE");
      await client.query(role === "anon" ? "SET ROLE anon" : "SET ROLE authenticated");
      await client.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [identity]);
    };

    await as("authenticated", owner);
    assert.equal((await client.query("SELECT * FROM public.profiles")).rowCount, 1);
    const content = "This article is long enough to verify the deployed schema's actual PostgreSQL constraints.";
    const inserted = await client.query(`
      INSERT INTO public.blogs (author_id, title, category, content, excerpt)
      VALUES ($1, 'First persisted article', 'Frontend', $2, 'Unique searchable excerpt') RETURNING *
    `, [owner, content]);
    const post = inserted.rows[0];
    assert.equal(post.author_name, "Identical Display Name");
    assert.equal(post.author_id, owner);

    await as("authenticated", visitor);
    assert.equal((await client.query("UPDATE public.blogs SET title = 'Unauthorized' WHERE id = $1", [post.id])).rowCount, 0);
    assert.equal((await client.query("DELETE FROM public.blogs WHERE id = $1", [post.id])).rowCount, 0);
    assert.equal((await client.query("SELECT * FROM public.profiles WHERE id = $1", [owner])).rowCount, 0);
    await assert.rejects(client.query("UPDATE public.blogs SET author_id = $1 WHERE id = $2", [visitor, post.id]),
      { code: "42501" });
    await assert.rejects(client.query(`
      INSERT INTO public.blogs (author_id, title, category, content) VALUES ($1, 'Forged author', 'Frontend', $2)
    `, [owner, content]));

    await as("anon");
    assert.equal((await client.query("SELECT * FROM public.search_blog_posts('SEARCHABLE', 'Frontend')")).rowCount, 1);
    assert.equal((await client.query("SELECT * FROM public.search_blog_posts('SEARCHABLE', 'Backend')")).rowCount, 0);
    await assert.rejects(client.query("SELECT * FROM public.profiles"), { code: "42501" });

    await as("authenticated", owner);
    assert.equal((await client.query("UPDATE public.profiles SET biography = 'Private' WHERE id = $1", [owner])).rowCount, 1);
    const { rows: [edited] } = await client.query(
      "UPDATE public.blogs SET title = 'Edited owner article' WHERE id = $1 RETURNING *", [post.id],
    );
    assert.equal(edited.author_id, owner);
    assert.deepEqual(edited.created_at, post.created_at);
    assert.equal((await pool.query("SELECT title FROM public.blogs WHERE id = $1", [post.id])).rows[0].title, edited.title);
    assert.equal((await client.query("DELETE FROM public.blogs WHERE id = $1", [post.id])).rowCount, 1);
  } finally {
    client.release(true);
  }
});
