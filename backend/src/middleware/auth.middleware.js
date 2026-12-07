const { parse: parseCookie } = require("cookie");
const { ApiError } = require("./error.middleware");
const { createStore } = require("../store/supabase.store");

const ACCESS = "codomax_access";
const REFRESH = "codomax_refresh";
const REMEMBER = "codomax_remember";
const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;

function cookieOptions(req) {
  return { httpOnly: true, sameSite: "lax", secure: req.secure || req.app.get("secureCookies"), path: "/" };
}

function setCookies(req, res, session, remember) {
  const options = cookieOptions(req);
  res.cookie(ACCESS, session.access_token, { ...options, maxAge: session.expires_in * 1000 });
  res.cookie(REFRESH, session.refresh_token, { ...options, ...(remember && { maxAge: ONE_WEEK }) });
  if (remember) res.cookie(REMEMBER, "1", { ...options, maxAge: ONE_WEEK });
  else res.clearCookie(REMEMBER, options);
}

function clearCookies(req, res) {
  for (const name of [ACCESS, REFRESH, REMEMBER]) res.clearCookie(name, cookieOptions(req));
}

function unavailable(error) {
  return !error?.status || error.status >= 500 || error.status === 429;
}

function loadSession(provider) {
  return async (req, res, next) => {
    const cookies = parseCookie(req.headers.cookie || "");
    let access = cookies[ACCESS];
    let user;
    if (access || cookies[REFRESH]) {
      const auth = provider.auth();
      if (access) {
        const { data, error } = await auth.getUser(access);
        if (error && unavailable(error)) throw new ApiError(503, "Authentication is temporarily unavailable.");
        user = data?.user;
      }
      if (!user && cookies[REFRESH]) {
        const { data, error } = await auth.refreshSession({ refresh_token: cookies[REFRESH] });
        if (error && unavailable(error)) throw new ApiError(503, "Authentication is temporarily unavailable.");
        if (data?.session && data.user) {
          ({ user } = data);
          access = data.session.access_token;
          setCookies(req, res, data.session, cookies[REMEMBER] === "1");
        }
      }
      if (!user) clearCookies(req, res);
    }
    req.user = user || null;
    req.accessToken = user ? access : null;
    req.store = createStore(provider.db(req.accessToken));
    next();
  };
}

function requireUser(req, res, next) {
  if (!req.user) return next(new ApiError(401, "Please log in to continue."));
  next();
}

module.exports = { loadSession, requireUser, setCookies, clearCookies };
