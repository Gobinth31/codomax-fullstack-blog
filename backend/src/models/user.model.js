const { randomUUID } = require("node:crypto");

function createUser({ fullName, email, passwordHash }) {
  return { id: randomUUID(), fullName, email, passwordHash, createdAt: new Date().toISOString() };
}

function publicUser({ id, fullName, email, createdAt }) {
  return { id, fullName, email, createdAt };
}

module.exports = { createUser, publicUser };
