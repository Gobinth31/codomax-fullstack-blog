const blogService = require("../services/blog.service");

function createBlogController(store) {
  return {
    async list(req, res) {
      res.json({ blogs: await blogService.listBlogs(store, req.query, req.session.userId) });
    },
    async detail(req, res) {
      res.json({ blog: await blogService.readBlog(store, req.params.id, req.session.userId) });
    },
    async create(req, res) {
      const blog = await blogService.publish(store, req.body, req.user);
      res.status(201).json({ blog });
    },
    async update(req, res) {
      const blog = await blogService.updateBlog(store, req.params.id, req.body, req.user);
      res.json({ blog });
    },
    async remove(req, res) {
      await blogService.deleteBlog(store, req.params.id, req.user);
      res.status(204).end();
    },
  };
}

module.exports = { createBlogController };
