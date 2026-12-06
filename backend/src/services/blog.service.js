const { createBlog } = require("../models/blog.model");
const { ApiError } = require("../middleware/error.middleware");

const CATEGORIES = new Set([
  "Frontend", "Backend", "Full Stack", "DevOps", "Database", "AI & ML", "Career", "General",
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateText(value, field, label, min, max) {
  if (typeof value === "string" && !value.includes("\0")) {
    const text = value.trim();
    if (text.length >= min && text.length <= max) return text;
  }
  throw new ApiError(400, `${label} must be ${min} to ${max} characters.`, field);
}

function validateCategory(category) {
  if (!CATEGORIES.has(category)) {
    throw new ApiError(400, "Select a valid category.", "category");
  }
  return category;
}

const fieldValidators = new Map([
  ["title", (value) => validateText(value, "title", "Post title", 5, 120)],
  ["category", validateCategory],
  ["content", (value) => validateText(value, "content", "Article content", 50, 12000)],
  ["excerpt", (value) => validateText(value, "excerpt", "Excerpt", 0, 200)],
]);

function normalizeId(id) {
  if (!UUID.test(id)) throw new ApiError(400, "Invalid blog ID.");
  return id.toLowerCase();
}

function requireBlog(blog) {
  if (!blog) throw new ApiError(404, "Blog post not found.");
  return blog;
}

function listBlogs(store, { search = "", category }, viewerId, ownerId) {
  const query = validateText(search, "search", "Search", 0, 100);
  return store.listBlogs({
    search: query,
    ownerId,
    category: category === undefined ? null : validateCategory(category),
  }, viewerId);
}

function publish(store, { title, category, content, excerpt = "" }, user) {
  const fields = { title, category, content, excerpt };
  for (const [key, validate] of fieldValidators) fields[key] = validate(fields[key]);
  return store.insertBlog(createBlog(fields, user.id));
}

async function readBlog(store, id, viewerId) {
  return requireBlog(await store.findBlogById(normalizeId(id), viewerId));
}

async function updateBlog(store, id, changes, user) {
  const blogId = normalizeId(id);
  const entries = Object.entries(changes);
  if (!entries.length) throw new ApiError(400, "Provide at least one field to update.");
  const patch = {};
  for (const [key, value] of entries) {
    const validate = fieldValidators.get(key);
    if (!validate) throw new ApiError(400, "The update contains an unsupported field.");
    patch[key] = validate(value);
  }
  return requireBlog(await store.updateBlog(blogId, user.id, patch));
}

async function deleteBlog(store, id, user) {
  if (!await store.deleteBlog(normalizeId(id), user.id)) {
    throw new ApiError(404, "Blog post not found.");
  }
}

module.exports = { listBlogs, publish, readBlog, updateBlog, deleteBlog };
