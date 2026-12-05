const { createUser, publicUser } = require("../models/user.model");
const { ApiError } = require("../middleware/error.middleware");
const { isBcryptInput, hashPassword, comparePassword } = require("../utils/password");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

// A fresh process-local hash keeps unknown-user lookups on the same bcrypt path.
const fallbackHash = hashPassword(require("node:crypto").randomBytes(32).toString("hex"));

function normalizeEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new ApiError(400, "Enter a valid email address.", "email");
  }
  return email;
}

async function register(store, { fullName, email, password, termsAccepted }) {
  fullName = typeof fullName === "string" ? fullName.trim() : "";
  if (fullName.length < 2 || fullName.length > 100) {
    throw new ApiError(400, "Full name must be 2 to 100 characters.", "fullName");
  }
  email = normalizeEmail(email);
  if (!isBcryptInput(password) || !PASSWORD_PATTERN.test(password)) {
    throw new ApiError(400, "Use at least 8 characters with a letter and a number, up to 72 UTF-8 bytes.", "password");
  }
  if (termsAccepted !== true) {
    throw new ApiError(400, "You must agree to the Terms & Conditions.", "termsAccepted");
  }

  if (store.usersByEmail.has(email)) {
    throw new ApiError(409, "An account with this email already exists.", "email");
  }
  const passwordHash = await hashPassword(password);
  // Recheck after hashing in case a concurrent request registered this email.
  if (store.usersByEmail.has(email)) {
    throw new ApiError(409, "An account with this email already exists.", "email");
  }
  const user = createUser({ fullName, email, passwordHash });
  store.usersByEmail.set(email, user);
  store.usersById.set(user.id, user);
  return publicUser(user);
}

async function login(store, { email, password, rememberMe }) {
  email = normalizeEmail(email);
  if (!isBcryptInput(password)) {
    throw new ApiError(400, "Enter a password of up to 72 UTF-8 bytes.", "password");
  }
  if (rememberMe !== undefined && typeof rememberMe !== "boolean") {
    throw new ApiError(400, "Remember me must be a boolean.", "rememberMe");
  }

  const user = store.usersByEmail.get(email);
  const valid = await comparePassword(password, user?.passwordHash ?? await fallbackHash);
  if (!user || !valid) {
    throw new ApiError(401, "Invalid email or password.");
  }
  return publicUser(user);
}

module.exports = { register, login };
