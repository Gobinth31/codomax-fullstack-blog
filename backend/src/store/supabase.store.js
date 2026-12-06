const { ApiError } = require("../middleware/error.middleware");
const { publicBlog } = require("../models/blog.model");

const fields = "id,author_id,author_name,title,category,excerpt,content,created_at,updated_at";
const profileFields = "id,full_name,biography,created_at,updated_at";

async function result(query) {
  const { data, error } = await query;
  if (error) {
    if (error.code === "42501") throw new ApiError(403, "You do not have access to perform this action.");
    if (error.code === "23503") throw new ApiError(409, "The required profile is unavailable.");
    throw new ApiError(503, "The blog database is temporarily unavailable.");
  }
  return data;
}

function blogDto(row, viewerId) {
  return row && publicBlog({
    ...row, author: row.author_name, createdAt: row.created_at, updatedAt: row.updated_at,
    canEdit: viewerId ? row.author_id === viewerId : undefined,
  });
}

function profileDto(row) {
  if (!row) throw new ApiError(404, "Your profile is unavailable.");
  return { id: row.id, fullName: row.full_name, biography: row.biography,
    createdAt: row.created_at, updatedAt: row.updated_at };
}

function createStore(db) {
  const blogs = () => db.from("blogs");
  const profiles = () => db.from("profiles");

  return {
    async checkHealth() {
      await result(blogs().select("id").limit(1));
    },
    async listBlogs({ search, category, ownerId }, viewerId) {
      const rows = [];
      const size = 100;
      for (let offset = 0; ; offset += size) {
        let query = db.rpc("search_blog_posts", { search_text: search, category_filter: category }).select(fields);
        if (ownerId) query = query.eq("author_id", ownerId);
        const page = await result(query.order("created_at", { ascending: false })
          .order("id", { ascending: false }).range(offset, offset + size - 1));
        rows.push(...page.map((row) => blogDto(row, viewerId)));
        if (page.length < size) return rows;
      }
    },
    async findBlogById(id, viewerId) {
      return blogDto(await result(blogs().select(fields).eq("id", id).maybeSingle()), viewerId);
    },
    async insertBlog({ authorId, title, category, excerpt, content }) {
      return blogDto(await result(blogs().insert({
        author_id: authorId, title, category, excerpt, content,
      }).select(fields).single()));
    },
    async updateBlog(id, authorId, patch) {
      return blogDto(await result(blogs().update(patch).eq("id", id).eq("author_id", authorId)
        .select(fields).maybeSingle()));
    },
    async deleteBlog(id, authorId) {
      return Boolean(await result(blogs().delete().eq("id", id).eq("author_id", authorId)
        .select("id").maybeSingle()));
    },
    async readProfile(id) {
      return profileDto(await result(profiles().select(profileFields).eq("id", id).maybeSingle()));
    },
    async updateProfile(id, fields) {
      return profileDto(await result(profiles().update(fields).eq("id", id)
        .select(profileFields).maybeSingle()));
    },
  };
}

module.exports = { createStore };
