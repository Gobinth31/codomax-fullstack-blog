const { Router } = require("express");
const { rateLimit } = require("express-rate-limit");
const { createAuthController } = require("../controllers/auth.controller");
const { requireUser } = require("../middleware/auth.middleware");

function createAuthRouter(store) {
  const router = Router();
  const auth = createAuthController(store);
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { message: "Too many authentication attempts. Try again later." } },
  });

  router.post("/register", authLimiter, auth.register);
  router.post("/login", authLimiter, auth.login);
  router.get("/me", requireUser(store), auth.me);
  router.post("/logout", auth.logout);
  return router;
}

module.exports = { createAuthRouter };
