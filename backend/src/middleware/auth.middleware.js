const { ApiError } = require("./error.middleware");

function requireUser(store) {
  return async (req, res, next) => {
    const user = req.session.userId ? await store.findUserById(req.session.userId) : null;
    if (!user) return next(new ApiError(401, "Please log in to continue."));
    req.user = user;
    next();
  };
}

module.exports = { requireUser };
