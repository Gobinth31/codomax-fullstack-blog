const path = require("node:path");
const express = require("express");
const { readFileSync } = require("node:fs");
const helmet = require("helmet");
const { loadSession, requireUser } = require("./middleware/auth.middleware");
const { createProfileRouter } = require("./routes/profile.routes");
const { createStore } = require("./store/supabase.store");
const { supabaseProvider } = require("./config/supabase");
const { createAuthRouter } = require("./routes/auth.routes");
const { createBlogRouter } = require("./routes/blog.routes");
const { ApiError, handleError } = require("./middleware/error.middleware");

const FRONTEND_DIR = path.resolve(__dirname, "../../public");
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const privatePages = [
  ["dashboard", readFileSync(path.join(__dirname, "../../frontend/dashboard/index.html"), "utf8")],
  ["create-blog", readFileSync(path.join(__dirname, "../../frontend/create-blog/index.html"), "utf8")],
  ["edit-blog", readFileSync(path.join(__dirname, "../../frontend/edit-blog/index.html"), "utf8")],
  ["profile", readFileSync(path.join(__dirname, "../../frontend/profile/index.html"), "utf8")],
];

function requireSameOriginJson(appOrigin) {
  return (req, res, next) => {
    if (READ_METHODS.has(req.method)) return next();
    const origin = req.get("Origin");
    const fetchSite = req.get("Sec-Fetch-Site");
    if ((origin && origin !== appOrigin) ||
        (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) {
      return next(new ApiError(403, "Cross-origin requests are not allowed."));
    }
    if (req.method === "DELETE") {
      if (req.get("Transfer-Encoding") || Number(req.get("Content-Length") || 0) !== 0) {
        return next(new ApiError(400, "Send DELETE requests without a body."));
      }
      return next();
    }
    if (!req.is("application/json")) {
      return next(new ApiError(415, "Send an application/json request body."));
    }
    next();
  };
}

function createApp({
  app = express(),
  provider = supabaseProvider(),
  origin = process.env.APP_ORIGIN || (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://127.0.0.1:3000"),
  trustProxy = Boolean(process.env.VERCEL),
} = {}) {
  const appOrigin = new URL(origin);
  if (appOrigin.origin !== origin || !["http:", "https:"].includes(appOrigin.protocol) ||
      (process.env.VERCEL && appOrigin.protocol !== "https:")) {
    throw new Error("APP_ORIGIN must be the site's canonical origin without a trailing slash.");
  }
  app.set("secureCookies", appOrigin.protocol === "https:");
  if (trustProxy) app.set("trust proxy", 1);
  const session = loadSession(provider);

  app.use(helmet({
    // Local development uses HTTP and the existing pages use same-origin assets.
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }));

  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    res.vary("Cookie");
    next();
  });
  app.use("/api", requireSameOriginJson(origin), express.json({ limit: "96kb" }));
  app.use("/api", (req, res, next) => {
    if (!READ_METHODS.has(req.method) && req.method !== "DELETE" && (!req.body || Array.isArray(req.body))) {
      return next(new ApiError(400, "Send a JSON object."));
    }
    next();
  });

  app.get("/api/health", async (req, res) => {
    await createStore(provider.db(null)).checkHealth();
    res.json({ status: "ok" });
  });
  app.use("/api/auth", createAuthRouter(provider, origin));
  app.use("/api/blogs", session, createBlogRouter());
  app.use("/api/profile", session, requireUser, createProfileRouter());
  app.use("/api", (req, res, next) => next(new ApiError(404, "API route not found.")));

  for (const [page, html] of privatePages) {
    app.get([`/${page}`, `/${page}/index.html`], (req, res, next) => {
      res.set("Cache-Control", "private, no-store");
      res.vary("Cookie");
      next();
    }, session, (req, res) => {
      if (!req.user) return res.redirect(303, "/login/index.html");
      if (!req.path.endsWith("/index.html")) return res.redirect(303, `/${page}/index.html`);
      res.type("html").send(html);
    });
  }

  app.use(express.static(FRONTEND_DIR, { dotfiles: "ignore" }));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
