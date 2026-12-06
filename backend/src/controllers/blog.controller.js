const blogService = require("../services/blog.service");

function createBlogController(store) {
  return {
    async list(req, res) {
      res.json({ blogs: await store.listBlogs() });
    },
    async detail(req, res) {
      res.json({ blog: await blogService.readBlog(store, req.params.id) });
    },
    async create(req, res) {
      const blog = await blogService.publish(store, req.body, req.user);
      res.status(201).json({ blog });
    },
  };
}

module.exports = { createBlogController };
