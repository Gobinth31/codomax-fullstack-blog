const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { createServer } = require("node:http");
const path = require("node:path");
const { test } = require("node:test");
const request = require("supertest");
const { createApp } = require("../src/app");
const { supabaseProvider } = require("../src/config/supabase");
const { makeProvider } = require("./fixtures/provider");

const origin = "https://blog.example.test";
const account = { fullName: "Test Author", email: "first@example.test", password: "TestPassword42", termsAccepted: true };
const article = { title: "A first blog post", category: "Frontend",
  content: "Long enough to publish a post and verify public content remains available in this test." };

async function registerAndLogin(agent, details = account, website = origin) {
  await agent.post("/api/auth/register").set("Origin", website).send(details).expect(202);
  return agent.post("/api/auth/login").set("Origin", website)
    .send({ email: details.email, password: details.password, rememberMe: true }).expect(200);
}

test("protects private HTML and APIs while serving public assets from the Vercel build", async () => {
  const app = request(createApp({ provider: makeProvider(), origin }));
  await app.get("/").expect(200).expect(/home\/index.html/);
  await app.get("/api/health").expect(200, { status: "ok" });
  for (const page of ["dashboard", "edit-blog", "create-blog", "profile"]) {
    await app.get(`/${page}/index.html`).expect(303).expect("Location", "/login/index.html");
    await app.get(`/${page}/script.js`).expect(200);
    await app.get(`/${page}/style.css`).expect(200);
    await app.get(`/${page}/%69ndex.html`).expect(404);
  }
  for (const page of ["login", "register", "home", "blog-details"]) {
    await app.get(`/${page}/index.html`).expect(200);
    await app.get(`/${page}/script.js`).expect(200);
    await app.get(`/${page}/style.css`).expect(200);
  }
  for (const asset of ["api.js", "auth.js", "navigation.js", "navigation.css"]) {
    await app.get(`/shared/${asset}`).expect(200);
  }
  await app.get("/.env").expect(404);
  await app.get("/api/profile").expect(401);
  await app.get("/api/profile/blogs").expect(401);
  await app.post("/api/blogs").send(article).expect(401);
});

test("the production Express entry point loads with require(esm) disabled", () => {
  execFileSync(process.execPath, ["--no-require-module", "-e", `
    const assert = require("node:assert/strict");
    assert.equal(process.features.require_module, false);
    const app = require("./app");
    assert.equal(typeof app, "function");
    assert.equal(app.get("secureCookies"), true);
  `], {
    cwd: path.resolve(__dirname, "../.."),
    env: {
      ...process.env,
      VERCEL: "1",
      APP_ORIGIN: "https://blog.example.test",
      SUPABASE_URL: "https://supabase.example.test",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_fixture",
    },
  });
});

test("preserves email confirmation UX and resumes sessions across app instances", async () => {
  const provider = makeProvider();
  const app = request.agent(createApp({ provider, origin }));
  const { headers, body } = await registerAndLogin(app);
  assert.deepEqual(body, { message: "Signed in." });
  assert.match(headers["set-cookie"][0], /HttpOnly; Secure; SameSite=Lax/);
  const cookies = headers["set-cookie"].map((cookie) => cookie.split(";")[0]);
  const fresh = await app.post("/api/auth/register").send({ ...account, email: "second@example.test" }).expect(202);
  const duplicate = await app.post("/api/auth/register").send({ ...account, email: " FIRST@EXAMPLE.TEST " }).expect(202);
  assert.deepEqual(duplicate.body, fresh.body);
  await app.post("/api/auth/login").send({ ...account, password: "WrongPass42" }).expect(401);
  await app.get("/api/auth/confirm?token_hash=valid-test-confirmation-token")
    .expect(303).expect("Location", "/login/index.html?confirmed=1");
  await app.get("/api/auth/confirm?token_hash=invalid").expect(303).expect("Location", "/login/index.html?confirmed=0");
  const second = request(createApp({ provider, origin }));
  await second.get("/api/auth/me").set("Cookie", cookies.join("; ")).expect(200)
    .expect(({ body }) => assert.equal(body.user.email, account.email));
  provider.expireAccess();
  const renewed = await second.get("/api/auth/me").set("Cookie", cookies.join("; ")).expect(200);
  const rotated = renewed.headers["set-cookie"].filter((value) => !value.includes("1970"));
  const rotatedCookies = rotated.map((value) => value.split(";")[0]).join("; ");
  await second.post("/api/auth/logout").set("Cookie", rotatedCookies).send({}).expect(200);
  await second.get("/api/auth/me").set("Cookie", rotatedCookies).expect(401);
});

test("maps Supabase auth limits and login errors without retrying signup or leaking provider details", async (t) => {
  const calls = [];
  let reply;
  const upstream = createServer((req, res) => {
    calls.push(req.url);
    req.resume();
    const { status, code, retryAfter } = reply;
    res.writeHead(status, {
      "Content-Type": "application/json",
      "x-supabase-api-version": "2024-01-01",
      ...(retryAfter && { "Retry-After": retryAfter }),
    });
    res.end(JSON.stringify({ code, message: "private provider diagnostic" }));
  });
  upstream.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => upstream.close(resolve)));
  await once(upstream, "listening");
  const provider = supabaseProvider({
    SUPABASE_URL: `http://127.0.0.1:${upstream.address().port}`,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_fixture",
  });
  const app = request(createApp({ provider, origin }));

  reply = { status: 429, code: "over_email_send_rate_limit", retryAfter: "42" };
  const limited = await app.post("/api/auth/register").send(account).expect(429).expect("Retry-After", "42");
  assert.match(limited.body.error.message, /Confirmation email sending/);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^\/auth\/v1\/signup/);

  reply = { status: 429, code: "over_request_rate_limit" };
  const requestsLimited = await app.post("/api/auth/register").send(account).expect(429).expect("Retry-After", "60");
  assert.match(requestsLimited.body.error.message, /Too many authentication requests/);
  assert.equal(calls.length, 2);

  reply = { status: 429, code: "over_email_send_rate_limit" };
  await app.post("/api/auth/register").send(account).expect(429).expect("Retry-After", "3600");

  const credentials = { email: account.email, password: account.password };
  reply = { status: 400, code: "email_not_confirmed" };
  await app.post("/api/auth/login").send(credentials).expect(403).expect(/Confirm your email/);
  reply = { status: 400, code: "invalid_credentials" };
  await app.post("/api/auth/login").send(credentials).expect(401).expect(/Invalid email or password/);
  reply = { status: 503 };
  await app.post("/api/auth/login").send(credentials).expect(503).expect(/Could not reach the authentication service/);
  assert.equal(calls.length, 6);
});

test("renders a personal dashboard and enforces ownership in all blog mutations", async () => {
  const provider = makeProvider();
  const app = createApp({ provider, origin: "http://127.0.0.1:3000" });
  const owner = request.agent(app);
  const other = request.agent(app);
  await registerAndLogin(owner, account, "http://127.0.0.1:3000");
  await registerAndLogin(other, { ...account, email: "second@example.test" }, "http://127.0.0.1:3000");
  await owner.get("/dashboard/index.html").expect(200).expect(/My Blog Posts/);
  await owner.get("/profile/index.html").expect(200);
  await owner.post("/api/blogs").set("Origin", "https://unrelated.example.test").send(article).expect(403);
  const { body: { blog } } = await owner.post("/api/blogs").send({ ...article, authorId: "ignored" }).expect(201);
  const post = "/api/blogs/" + blog.id;
  assert.equal(blog.author, account.fullName);
  assert.equal(blog.authorId, undefined);
  await request(app).get(post).expect(200, { blog });
  await request(app).get("/api/blogs").query({ search: "first", category: "Frontend" }).expect(200, { blogs: [blog] });
  await request(app).get("/api/blogs").query({ search: "first", category: "Backend" }).expect(200, { blogs: [] });
  await owner.get("/api/profile/blogs").expect(200, { blogs: [{ ...blog, canEdit: true }] });
  await other.get("/api/profile/blogs").expect(200, { blogs: [] });
  await other.patch(post).send({ title: "Cannot change this" }).expect(404);
  await other.delete(post).expect(404);
  await owner.patch(post).send({ author_id: "not allowed" }).expect(400);
  await owner.patch(post).send({ title: "Edited blog post" }).expect(200);
  await owner.patch("/api/profile").send({ biography: "Private bio", fullName: "New display name" }).expect(200)
    .expect(({ body }) => assert.equal(body.profile.biography, "Private bio"));
  await other.get("/api/profile").expect(200)
    .expect(({ body }) => assert.equal(body.profile.biography, ""));
  await owner.delete(post).expect(204);
  await request(app).get(post).expect(404);
});
