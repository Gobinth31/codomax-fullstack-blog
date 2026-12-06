const { Router } = require("express");
const { ApiError } = require("../middleware/error.middleware");
const { listBlogs } = require("../services/blog.service");

function createProfileRouter() {
  const router = Router();
  router.get("/", async (req, res) => {
    const profile = await req.store.readProfile(req.user.id);
    res.json({ profile: { ...profile, email: req.user.email } });
  });
  router.patch("/", async (req, res) => {
    const entries = Object.entries(req.body);
    if (!entries.length) throw new ApiError(400, "Provide a profile field to update.");
    const patch = {};
    for (const [field, value] of entries) {
      const fullName = field === "fullName";
      if (!fullName && field !== "biography") throw new ApiError(400, "Unsupported profile field.");
      const text = typeof value === "string" ? value.trim() : null;
      if (text === null || text.includes("\0") || text.length > (fullName ? 100 : 500) ||
          (fullName && text.length < 2)) throw new ApiError(400, "Invalid profile value.", field);
      patch[fullName ? "full_name" : "biography"] = text;
    }
    const profile = await req.store.updateProfile(req.user.id, patch);
    res.json({ profile: { ...profile, email: req.user.email } });
  });
  router.get("/blogs", async (req, res) => {
    res.json({ blogs: await listBlogs(req.store, req.query, req.user.id, req.user.id) });
  });
  return router;
}

module.exports = { createProfileRouter };
