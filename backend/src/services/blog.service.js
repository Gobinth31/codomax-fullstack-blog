const { createBlog } = require("../models/blog.model");
const { ApiError } = require("../middleware/error.middleware");

const CATEGORIES = new Set([
  "Frontend", "Backend", "Full Stack", "DevOps", "Database", "AI & ML", "Career", "General",
]);

function validateText(value, field, label, min, max) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max || value.includes("\0")) {
    throw new ApiError(400, `${label} must be ${min} to ${max} characters.`, field);
  }
  return value.trim();
}

async function publish(store, { title, category, content, excerpt = "" }, user) {
  title = validateText(title, "title", "Post title", 5, 120);
  if (!CATEGORIES.has(category)) {
    throw new ApiError(400, "Select a valid category.", "category");
  }
  content = validateText(content, "content", "Article content", 50, 12000);
  excerpt = validateText(excerpt, "excerpt", "Excerpt", 0, 200);

  return store.insertBlog(createBlog({ title, category, content, excerpt }, user.id));
}

async function readBlog(store, id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, "Invalid blog ID.");
  }
  const blog = await store.findBlogById(id.toLowerCase());
  if (!blog) throw new ApiError(404, "Blog post not found.");
  return blog;
}

module.exports = { publish, readBlog };
