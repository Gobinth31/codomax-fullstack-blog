function createBlog({ title, category, content, excerpt }, authorId) {
  const summary = content.replace(/\s+/g, " ");
  return {
    title, category, content, authorId,
    excerpt: excerpt || (summary.length > 140 ? summary.slice(0, 137) + "..." : summary),
  };
}

function publicBlog({ id, title, category, content, excerpt, author, createdAt, updatedAt, canEdit }) {
  return { id, title, category, content, excerpt, author, createdAt, updatedAt, date: createdAt.slice(0, 10),
    ...(typeof canEdit === "boolean" && { canEdit }) };
}

module.exports = { createBlog, publicBlog };
