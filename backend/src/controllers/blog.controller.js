const blogService = require("../services/blog.service");

function createBlogController(store) {
  return {
    list(req, res) {
      res.json({ blogs: store.blogs });
    },
    create(req, res) {
      const blog = blogService.publish(store, req.body, req.user);
      res.status(201).json({ blog });
    },
  };
}

module.exports = { createBlogController };
