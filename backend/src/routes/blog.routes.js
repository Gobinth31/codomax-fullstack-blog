const { Router } = require("express");
const { createBlogController } = require("../controllers/blog.controller");
const { requireUser } = require("../middleware/auth.middleware");

function createBlogRouter() {
  const router = Router();
  const blog = createBlogController();
  router.get("/", blog.list);
  router.get("/:id", blog.detail);
  const authenticate = requireUser;
  router.post("/", authenticate, blog.create);
  router.patch("/:id", authenticate, blog.update);
  router.delete("/:id", authenticate, blog.remove);
  return router;
}

module.exports = { createBlogRouter };
