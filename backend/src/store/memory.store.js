const { publicBlog } = require("../models/blog.model");

function createMemoryStore() {
  const usersByEmail = new Map();
  const usersById = new Map();
  const blogs = new Map();
  return {
    async checkHealth() {},
    async findUserByEmail(email) {
      return usersByEmail.get(email) || null;
    },
    async findUserById(id) {
      const { passwordHash, ...user } = usersById.get(id) || {};
      return user.id ? user : null;
    },
    async insertUser(user) {
      if (usersByEmail.has(user.email)) return null;
      usersByEmail.set(user.email, user);
      usersById.set(user.id, user);
      return user;
    },
    async listBlogs() {
      return [...blogs.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
        .map(publicBlog);
    },
    async findBlogById(id) {
      const blog = blogs.get(id);
      return blog ? publicBlog(blog) : null;
    },
    async insertBlog(blog) {
      const record = { ...blog, author: usersById.get(blog.authorId).fullName };
      blogs.set(record.id, record);
      return publicBlog(record);
    },
  };
}

module.exports = { createMemoryStore };
