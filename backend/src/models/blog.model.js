const { randomUUID } = require("node:crypto");

function createBlog({ title, category, content, excerpt }, user) {
  const createdAt = new Date().toISOString();
  const summary = content.replace(/\s+/g, " ");
  return {
    id: randomUUID(),
    title,
    category,
    content,
    excerpt: excerpt || (summary.length > 140 ? summary.slice(0, 137) + "..." : summary),
    author: user.fullName,
    createdAt,
    date: createdAt.slice(0, 10),
  };
}

module.exports = { createBlog };
