const path = require("node:path");
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const { SESSION_COOKIE } = require("./controllers/auth.controller");
const { createAuthRouter } = require("./routes/auth.routes");
const { createBlogRouter } = require("./routes/blog.routes");
const { ApiError, handleError } = require("./middleware/error.middleware");

const FRONTEND_DIR = path.resolve(__dirname, "../../frontend");
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function requireSameOriginJson(req, res, next) {
  if (READ_METHODS.has(req.method)) return next();
  const origin = req.get("Origin");
  const fetchSite = req.get("Sec-Fetch-Site");
  let expectedOrigin;
  try {
    expectedOrigin = new URL(req.protocol + "://" + req.get("Host")).origin;
  } catch {
    return next(new ApiError(400, "Invalid request host."));
  }
  if ((origin && origin !== expectedOrigin) ||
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
}

function createApp({ sessionSecret, store, trustProxy = false } = {}) {
  if (typeof sessionSecret !== "string" || Buffer.byteLength(sessionSecret) < 32) {
    throw new Error("Set SESSION_SECRET to a unique value of at least 32 bytes.");
  }

  if (!store) throw new Error("An application store is required.");

  const app = express();
  if (trustProxy) app.set("trust proxy", 1);

  app.use(helmet({
    // Local development uses HTTP and the existing pages use same-origin assets.
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }));

  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use("/api", requireSameOriginJson, express.json({ limit: "96kb" }));
  app.use("/api", (req, res, next) => {
    if (!READ_METHODS.has(req.method) && req.method !== "DELETE" && (!req.body || Array.isArray(req.body))) {
      return next(new ApiError(400, "Send a JSON object."));
    }
    next();
  });

  app.get("/api/health", async (req, res) => {
    await store.checkHealth();
    res.json({ status: "ok" });
  });
  app.use("/api", session({
    name: SESSION_COOKIE,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure: "auto" },
  }));
  app.use("/api/auth", createAuthRouter(store));
  app.use("/api/blogs", createBlogRouter(store));
  app.use("/api", (req, res, next) => next(new ApiError(404, "API route not found.")));

  app.use(express.static(FRONTEND_DIR, { dotfiles: "ignore" }));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
