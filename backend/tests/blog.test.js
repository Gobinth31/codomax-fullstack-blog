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
  for (const page of ["home", "login", "register", "dashboard", "create-blog", "blog-details"]) {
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
