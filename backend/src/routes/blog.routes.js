const { Router } = require("express");
const { createBlogController } = require("../controllers/blog.controller");
const { requireUser } = require("../middleware/auth.middleware");

function createBlogRouter(store) {
  const router = Router();
  const blog = createBlogController(store);
  router.get("/", blog.list);
  router.get("/:id", blog.detail);
  router.post("/", requireUser(store), blog.create);
  return router;
}

module.exports = { createBlogRouter };
