const assert = require("node:assert/strict");
const { test } = require("node:test");
const request = require("supertest");
const { createApp } = require("../src/app");
const { createMemoryStore } = require("../src/store/memory.store");

const credentials = {
  fullName: "Test Author",
  email: "  Author@Example.test ",
  password: "TestPassword42",
  termsAccepted: true,
};
const options = { sessionSecret: "test-only-session-secret-not-for-local-use" };

test("registration normalizes email, hashes passwords and rejects duplicates", async () => {
  const store = createMemoryStore();
  const app = request(createApp({ ...options, store }));
  const { body } = await app.post("/api/auth/register").send(credentials).expect(201);
  assert.equal(body.user.fullName, credentials.fullName);
  assert.equal(body.user.email, "author@example.test");
  assert.match(body.user.id, /^[0-9a-f-]{36}$/);
  assert.ok(Number.isFinite(Date.parse(body.user.createdAt)));
  assert.deepEqual(Object.keys(body.user).sort(), ["createdAt", "email", "fullName", "id"]);
  const saved = store.usersById.get(body.user.id);
  assert.match(saved.passwordHash, /^\$2[aby]\$/);
  assert.equal(saved.password, undefined);

  const duplicate = await app.post("/api/auth/register")
    .send({ ...credentials, email: "AUTHOR@EXAMPLE.TEST" }).expect(409);
  assert.equal(duplicate.body.error.field, "email");
  assert.equal(store.usersById.size, 1);
});

test("concurrent registrations for one email create exactly one user", async () => {
  const store = createMemoryStore();
  const app = request(createApp({ ...options, store }));
  const responses = await Promise.all([
    app.post("/api/auth/register").send(credentials),
    app.post("/api/auth/register").send(credentials),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(store.usersById.size, 1);
});

test("validates registration and login payloads, including bcrypt's byte limit", async () => {
  const app = request(createApp(options));
  async function rejectRegistration(fields, field) {
    const { body } = await app.post("/api/auth/register")
      .send({ ...credentials, ...fields }).expect(400);
    assert.equal(body.error.field, field);
  }

  await rejectRegistration({ fullName: " " }, "fullName");
  await rejectRegistration({ email: "invalid" }, "email");
  await rejectRegistration({ password: "Test1234" + "é".repeat(33) }, "password");
  await rejectRegistration({ termsAccepted: false }, "termsAccepted");
  await app.post("/api/auth/login").send([]).expect(400);
  await app.post("/api/auth/login").set("Content-Type", "application/json").send("{").expect(400);
  await app.post("/api/auth/login").send({ email: "author@example.test", password: "", rememberMe: true }).expect(400);
});

test("login renews the session, serves the signed-in user and invalidates the session on logout", async () => {
  const app = createApp(options);
  const agent = request.agent(app);
  const login = { email: credentials.email, password: credentials.password };
  await agent.get("/api/auth/me").expect(401);
  await agent.post("/api/auth/register").send(credentials).expect(201);

  const invalid = await agent.post("/api/auth/login").send({ ...login, password: "incorrect" }).expect(401);
  const unknown = await agent.post("/api/auth/login").send({ ...login, email: "unknown@example.test" }).expect(401);
  assert.deepEqual(invalid.body, unknown.body);

  const first = await agent.post("/api/auth/login").send(login).expect(200);
  const firstCookie = first.headers["set-cookie"][0];
  assert.match(firstCookie, /HttpOnly/);
  assert.match(firstCookie, /SameSite=Lax/);
  assert.doesNotMatch(firstCookie, /Expires=/);
  await agent.get("/api/auth/me").expect(200, first.body);

  const second = await agent.post("/api/auth/login").send({ ...login, rememberMe: true }).expect(200);
  const secondCookie = second.headers["set-cookie"][0];
  assert.match(secondCookie, /Expires=/);
  assert.notEqual(secondCookie.split(";")[0], firstCookie.split(";")[0]);
  await request(app).get("/api/auth/me").set("Cookie", firstCookie.split(";")[0]).expect(401);

  await agent.post("/api/auth/logout").send({}).expect(200);
  await agent.get("/api/auth/me").expect(401);
  await request(app).get("/api/auth/me").set("Cookie", secondCookie.split(";")[0]).expect(401);
});

test("uses a Secure cookie when a configured trusted proxy reports HTTPS", async () => {
  const app = request(createApp({ ...options, trustProxy: true }));
  await app.post("/api/auth/register").send(credentials).expect(201);
  const login = await app.post("/api/auth/login")
    .set("Host", "blog.example.test")
    .set("X-Forwarded-Proto", "https")
    .set("Origin", "https://blog.example.test")
    .send({ email: credentials.email, password: credentials.password }).expect(200);
  assert.match(login.headers["set-cookie"][0], /; Secure(?:;|$)/);
});

test("blocks cross-origin writes, requires JSON and limits the request size and auth attempts", async () => {
  const app = request(createApp(options));
  await app.post("/api/auth/login").set("Origin", "https://other.example.test")
    .send({ email: credentials.email, password: credentials.password }).expect(403);
  await app.post("/api/auth/logout").set("Origin", "null").send({}).expect(403);
  await app.post("/api/auth/logout").set("Sec-Fetch-Site", "cross-site").send({}).expect(403);
  await app.post("/api/auth/logout").type("form").send({ action: "logout" }).expect(415);
  await app.post("/api/auth/register").send({ ...credentials, fullName: "x".repeat(100000) }).expect(413);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await app.post("/api/auth/login").send({}).expect(400);
  }
  await app.post("/api/auth/login").send({}).expect(429).expect("Retry-After", /\d+/);
});
