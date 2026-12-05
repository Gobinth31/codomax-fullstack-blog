const authService = require("../services/auth.service");
const { publicUser } = require("../models/user.model");

const SESSION_COOKIE = "codomax.sid";
const REMEMBER_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function createAuthController(store) {
  return {
    async register(req, res) {
      const user = await authService.register(store, req.body);
      res.status(201).json({ user });
    },

    async login(req, res) {
      const user = await authService.login(store, req.body);
      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => error ? reject(error) : resolve());
      });
      req.session.userId = user.id;
      if (req.body.rememberMe) req.session.cookie.maxAge = REMEMBER_DURATION_MS;
      await new Promise((resolve, reject) => {
        req.session.save((error) => error ? reject(error) : resolve());
      });
      res.json({ user });
    },

    me(req, res) {
      res.json({ user: publicUser(req.user) });
    },

    async logout(req, res) {
      await new Promise((resolve, reject) => {
        req.session.destroy((error) => error ? reject(error) : resolve());
      });
      res.clearCookie(SESSION_COOKIE, { path: "/", httpOnly: true, sameSite: "lax", secure: req.secure });
      res.json({ message: "Logged out." });
    },
  };
}

module.exports = { createAuthController, SESSION_COOKIE };
