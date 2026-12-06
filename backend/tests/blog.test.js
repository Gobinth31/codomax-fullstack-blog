const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const request = require("supertest");
const { createApp } = require("../src/app");
const { createMemoryStore } = require("../src/store/memory.store");

const options = { sessionSecret: "test-only-session-secret-not-for-local-use" };
const article = {
  title: "A new integration test article",
  category: "Frontend",
  content: "A test article long enough to verify publishing and listing through the public API.",
};

test("requires a session to publish, validates the article and uses the session author", async () => {
  const app = createApp({ ...options, store: createMemoryStore() });
  const agent = request.agent(app);
  await request(app).get("/api/blogs").expect(200, { blogs: [] });
  await request(app).post("/api/blogs").send(article).expect(401);

  const user = {
    fullName: "Test Author", email: "author@example.test", password: "TestPassword42", termsAccepted: true,
  };
  await agent.post("/api/auth/register").send(user).expect(201);
  await agent.post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200);
  await agent.post("/api/blogs").set("Host", "blog.example.test").set("Origin", "https://other.example.test")
    .send(article).expect(403);
  for (const [field, value] of [["title", ""], ["category", "Invalid"], ["excerpt", "x".repeat(201)], ["content", "short"]]) {
    const { body } = await agent.post("/api/blogs").send({ ...article, [field]: value }).expect(400);
    assert.equal(body.error.field, field);
  }

  const { body } = await agent.post("/api/blogs").set("Host", "blog.example.test")
    .set("Origin", "http://blog.example.test")
    .send({ ...article, author: "Other Author", userId: "other-id", id: "client-id" }).expect(201);
  assert.equal(body.blog.author, user.fullName);
  assert.match(body.blog.id, /^[0-9a-f-]{36}$/);
  assert.equal(body.blog.excerpt, article.content);
  assert.equal(body.blog.date, body.blog.createdAt.slice(0, 10));
  assert.equal(body.blog.userId, undefined);
  assert.equal(body.blog.email, undefined);
  await request(app).get("/api/blogs").expect(200, { blogs: [body.blog] });

  await request(app).get(`/api/blogs/${body.blog.id}`).expect(200, body);
  await request(app).get("/api/blogs/5d478d12-1503-44ee-a2e5-eb65dbc8a00b").expect(404);
  await request(app).get("/api/blogs/invalid-id").expect(400);
  await request(app).get("/api/blogs/%E0").expect(400);

  const fresh = request(createApp({ ...options, store: createMemoryStore() }));
  await fresh.get("/api/blogs").expect(200, { blogs: [] });
  await agent.post("/api/auth/logout").send({}).expect(200);
  await agent.post("/api/blogs").send(article).expect(401);
});

test("serves the entry page, all frontend assets, the health API and nothing from the repository root", async () => {
  const app = request(createApp({ ...options, store: createMemoryStore() }));
  await app.get("/api/health").expect(200, { status: "ok" }).expect("Cache-Control", "no-store");
  const root = await app.get("/").expect(200).expect("Content-Security-Policy", /script-src 'self'/);
  assert.match(root.text, /http-equiv="refresh" content="0; url=\.\/home\/index\.html"/);
  assert.match(root.text, /href="\.\/home\/index\.html"/);
  for (const page of ["home", "login", "register", "dashboard", "create-blog", "blog-details", "edit-blog"]) {
    const html = await app.get(`/${page}/index.html`).expect(200).expect("Content-Type", /html/);
    assert.match(html.text, /href="style\.css"/);
    assert.match(html.text, /src="\.\.\/shared\/api\.js" defer/);
    assert.match(html.text, /src="script\.js" defer/);
    const references = [...html.text.matchAll(/(?:href|src)="([^"#]+)"/g)];
    for (const [, target] of references) {
      await app.get(path.posix.resolve(`/${page}`, target)).expect(200);
    }
  }
  await app.get("/shared/api.js").expect(200).expect("Content-Type", /javascript/);
  for (const privatePath of ["/backend/package.json", "/backend/.env", "/.env", "/.env.example", "/README.md", "/Handoff/module-02-backend.md"]) {
    await app.get(privatePath).expect(404);
  }
  await app.get("/api/unknown").expect(404, { error: { message: "API route not found." } });
});

test("only the session owner can edit or delete, and updates preserve immutable fields", async () => {
  const app = createApp({ ...options, store: createMemoryStore() });
  const owner = request.agent(app);
  const other = request.agent(app);
  const anonymous = request(app);
  for (const [agent, email] of [[owner, "owner@example.test"], [other, "other@example.test"]]) {
    const account = { fullName: "Same Display Name", email, password: "TestPassword42", termsAccepted: true };
    await agent.post("/api/auth/register").send(account).expect(201);
    await agent.post("/api/auth/login").send({ email, password: account.password }).expect(200);
  }
  const { body: { blog } } = await owner.post("/api/blogs").send({ ...article, excerpt: "First excerpt" }).expect(201);
  const url = `/api/blogs/${blog.id}`;
  await anonymous.get(url).expect(200, { blog });
  await other.get(url).expect(200, { blog: { ...blog, canEdit: false } });
  await owner.get(url).expect(200, { blog: { ...blog, canEdit: true } });
  await anonymous.patch(url).send({ title: "Guest edit" }).expect(401);
  await anonymous.delete(url).expect(401);
  await other.patch(url).send({ title: "Other edit" }).expect(404);
  await other.delete(url).expect(404);
  await owner.patch(url).set("Origin", "https://other.example.test").send({ title: "Cross-origin edit" }).expect(403);
  await owner.delete(url).set("Sec-Fetch-Site", "cross-site").expect(403);
  await owner.delete(url).send({ extra: "body" }).expect(400);

  for (const body of [{}, { authorId: blog.id }, { author_id: blog.id }, { created_at: blog.createdAt },
    { id: blog.id }, { invented: "field" }, { category: "Invalid" }, { excerpt: null }, { title: "x" }]) {
    await owner.patch(url).send(body).expect(400);
  }
  await owner.patch("/api/blogs/invalid").send({ title: "Valid title" }).expect(400);
  await owner.delete("/api/blogs/invalid").expect(400);
  await anonymous.get(url).expect(200, { blog });

  const edited = { ...blog, title: "Edited title", excerpt: "" };
  await owner.patch(url).send({ title: " Edited title ", excerpt: "" }).expect(200, { blog: edited });
  await anonymous.get(url).expect(200, { blog: edited });
  await owner.delete(url).expect(204);
  await anonymous.get(url).expect(404);
  await owner.patch(url).send({ title: "Already deleted" }).expect(404);
  await owner.delete(url).expect(404);
  await anonymous.get("/api/blogs").expect(200, { blogs: [] });
});

test("filters posts by literal title/excerpt text and exact category", async () => {
  const app = createApp({ ...options, store: createMemoryStore() });
  const owner = request.agent(app);
  const user = { fullName: "Filter Author", email: "filter@example.test", password: "TestPassword42", termsAccepted: true };
  await owner.post("/api/auth/register").send(user).expect(201);
  await owner.post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200);
  const first = await owner.post("/api/blogs")
    .send({ ...article, title: "Promises in JavaScript", excerpt: "A 100% asynchronous example." }).expect(201);
  await owner.post("/api/blogs")
    .send({ ...article, title: "Concurrency examples", category: "Backend", excerpt: "Compare promises in services." }).expect(201);
  await request(app).get("/api/blogs").query({ search: "  PrOmIsEs ", category: "Frontend" })
    .expect(200, { blogs: [first.body.blog] });
  await request(app).get("/api/blogs").query({ search: "%" }).expect(200, { blogs: [first.body.blog] });
  await request(app).get("/api/blogs").query({ search: "promises", category: "Database" }).expect(200, { blogs: [] });
  await request(app).get("/api/blogs").query({ search: "x".repeat(101) }).expect(400);
  await request(app).get("/api/blogs?search=one&search=two").expect(400);
  await request(app).get("/api/blogs").query({ category: "invalid" }).expect(400);
});
