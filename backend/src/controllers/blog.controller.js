const blogService = require("../services/blog.service");

function createBlogController() {
  return {
    async list(req, res) {
      res.json({ blogs: await blogService.listBlogs(req.store, req.query, req.user?.id) });
    },
    async detail(req, res) {
      res.json({ blog: await blogService.readBlog(req.store, req.params.id, req.user?.id) });
    },
    async create(req, res) {
      const blog = await blogService.publish(req.store, req.body, req.user);
      res.status(201).json({ blog });
    },
    async update(req, res) {
      const blog = await blogService.updateBlog(req.store, req.params.id, req.body, req.user);
      res.json({ blog });
    },
    async remove(req, res) {
      await blogService.deleteBlog(req.store, req.params.id, req.user);
      res.status(204).end();
    },
  };
}

module.exports = { createBlogController };
