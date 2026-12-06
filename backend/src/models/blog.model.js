const { randomUUID } = require("node:crypto");

function createBlog({ title, category, content, excerpt }, authorId) {
  const createdAt = new Date().toISOString();
  const summary = content.replace(/\s+/g, " ");
  return {
    id: randomUUID(),
    title,
    category,
    content,
    excerpt: excerpt || (summary.length > 140 ? summary.slice(0, 137) + "..." : summary),
    authorId,
    createdAt,
  };
}

function publicBlog({ id, title, category, content, excerpt, author, createdAt, canEdit }) {
  const timestamp = new Date(createdAt).toISOString();
  return {
    id, title, category, content, excerpt, author, createdAt: timestamp, date: timestamp.slice(0, 10),
    ...(typeof canEdit === "boolean" && { canEdit }),
  };
}

module.exports = { createBlog, publicBlog };
