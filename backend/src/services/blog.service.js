const { createBlog } = require("../models/blog.model");
const { ApiError } = require("../middleware/error.middleware");

const CATEGORIES = new Set([
  "Frontend", "Backend", "Full Stack", "DevOps", "Database", "AI & ML", "Career", "General",
]);

function validateText(value, field, label, min, max) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
    throw new ApiError(400, `${label} must be ${min} to ${max} characters.`, field);
  }
  return value.trim();
}

function publish(store, { title, category, content, excerpt = "" }, user) {
  title = validateText(title, "title", "Post title", 5, 120);
  if (!CATEGORIES.has(category)) {
    throw new ApiError(400, "Select a valid category.", "category");
  }
  content = validateText(content, "content", "Article content", 50, 12000);
  excerpt = validateText(excerpt, "excerpt", "Excerpt", 0, 200);

  const blog = createBlog({ title, category, content, excerpt }, user);
  store.blogs.unshift(blog);
  return blog;
}

module.exports = { publish };
