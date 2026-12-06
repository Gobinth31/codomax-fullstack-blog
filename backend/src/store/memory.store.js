const { publicBlog } = require("../models/blog.model");

function visibleBlog(blog, viewerId) {
  return publicBlog({ ...blog, canEdit: viewerId ? blog.authorId === viewerId : undefined });
}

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
    async listBlogs({ search, category }, viewerId) {
      const query = search.toLowerCase();
      return [...blogs.values()]
        .filter((blog) => (!category || blog.category === category) &&
          (blog.title.toLowerCase().includes(query) || blog.excerpt.toLowerCase().includes(query)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
        .map((blog) => visibleBlog(blog, viewerId));
    },
    async findBlogById(id, viewerId) {
      const blog = blogs.get(id);
      return blog ? visibleBlog(blog, viewerId) : null;
    },
    async insertBlog(blog) {
      const record = { ...blog, author: usersById.get(blog.authorId).fullName };
      blogs.set(record.id, record);
      return publicBlog(record);
    },
    async updateBlog(id, authorId, changes) {
      const blog = blogs.get(id);
      if (blog?.authorId !== authorId) return null;
      const updated = { ...blog, ...changes };
      blogs.set(id, updated);
      return publicBlog(updated);
    },
    async deleteBlog(id, authorId) {
      return blogs.get(id)?.authorId === authorId && blogs.delete(id);
    },
  };
}

module.exports = { createMemoryStore };
