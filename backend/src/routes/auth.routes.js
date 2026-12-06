const { Router } = require("express");
const { ApiError } = require("../middleware/error.middleware");
const { setCookies, clearCookies, loadSession, requireUser } = require("../middleware/auth.middleware");

function emailOf(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@\x00]+@[^\s@\x00]+\.[^\s@\x00]+$/.test(email)) {
    throw new ApiError(400, "Enter a valid email address.", "email");
  }
  return email;
}

function passwordOf(password, registering) {
  if (typeof password !== "string" || !password.length || Buffer.byteLength(password, "utf8") > 72 ||
      (registering && !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password))) {
    throw new ApiError(400, registering
      ? "Use at least eight characters including a letter and number, with a 72-byte limit."
      : "Enter a valid password.", "password");
  }
  return password;
}

function handleAuthError(error, action) {
  if (error.status === 429) throw new ApiError(429, "Too many attempts. Please try again later.");
  if (!error.status || error.status >= 500) throw new ApiError(503, "Authentication is temporarily unavailable.");
  if (error.code === "email_not_confirmed") throw new ApiError(403, "Confirm your email before signing in.");
  if (action === "login") throw new ApiError(401, "Invalid email or password.");
  if (error.code === "weak_password") throw new ApiError(400, "Choose a stronger password.", "password");
  throw new ApiError(400, "Registration could not be completed.");
}

function createAuthRouter(provider, origin) {
  const router = Router();
  const session = loadSession(provider);
  router.post("/register", async (req, res) => {
    const email = emailOf(req.body.email);
    const password = passwordOf(req.body.password, true);
    const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
    if (fullName.length < 2 || fullName.length > 100 || fullName.includes("\0")) {
      throw new ApiError(400, "Enter a name with 2 to 100 characters.", "fullName");
    }
    if (req.body.termsAccepted !== true) throw new ApiError(400, "Accept the terms to continue.", "termsAccepted");
    const { error } = await provider.auth().signUp({
      email, password, options: { data: { full_name: fullName }, emailRedirectTo: origin + "/login/index.html?confirmed=1" },
    });
    if (error && !["user_already_exists", "email_exists"].includes(error.code)) handleAuthError(error, "register");
    res.status(202).json({ message: "If this email can register, check your inbox for a confirmation link before signing in." });
  });

  router.get("/confirm", async (req, res) => {
    const tokenHash = req.query.token_hash;
    if (typeof tokenHash !== "string" || !/^[a-zA-Z0-9_-]{16,256}$/.test(tokenHash)) {
      return res.redirect(303, "/login/index.html?confirmed=0");
    }
    const { error } = await provider.auth().verifyOtp({ token_hash: tokenHash, type: "email" });
    res.redirect(303, "/login/index.html?confirmed=" + (error ? "0" : "1"));
  });

  router.post("/login", async (req, res) => {
    const email = emailOf(req.body.email);
    const password = passwordOf(req.body.password, false);
    if (req.body.rememberMe !== undefined && typeof req.body.rememberMe !== "boolean") {
      throw new ApiError(400, "Remember me must be a boolean.");
    }
    const { data, error } = await provider.auth().signInWithPassword({ email, password });
    if (error) handleAuthError(error, "login");
    if (!data?.session) throw new ApiError(503, "Authentication is temporarily unavailable.");
    setCookies(req, res, data.session, req.body.rememberMe === true);
    res.json({ message: "Signed in." });
  });

  router.get("/me", session, requireUser, async (req, res) => {
    const profile = await req.store.readProfile(req.user.id);
    res.json({ user: { ...profile, email: req.user.email } });
  });

  router.post("/logout", session, async (req, res) => {
    if (req.accessToken) {
      const { error } = await provider.auth().admin.signOut(req.accessToken, "local");
      if (error && ![401, 403, 404].includes(error.status)) {
        throw new ApiError(503, "Sign-out is temporarily unavailable. Please try again.");
      }
    }
    clearCookies(req, res);
    res.json({ message: "Logged out." });
  });
  return router;
}

module.exports = { createAuthRouter };
