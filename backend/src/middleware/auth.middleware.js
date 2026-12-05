const { ApiError } = require("./error.middleware");

function requireUser(store) {
  return (req, res, next) => {
    const user = store.usersById.get(req.session.userId);
    if (!user) return next(new ApiError(401, "Please log in to continue."));
    req.user = user;
    next();
  };
}

module.exports = { requireUser };
