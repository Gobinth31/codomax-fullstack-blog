const bcrypt = require("bcryptjs");

const SALT_ROUNDS = 12;

function isBcryptInput(password) {
  return typeof password === "string" && password.length > 0 &&
    Buffer.byteLength(password, "utf8") <= 72;
}

module.exports = {
  isBcryptInput,
  hashPassword: (password) => bcrypt.hash(password, SALT_ROUNDS),
  comparePassword: (password, hash) => bcrypt.compare(password, hash),
};
