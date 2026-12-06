const { ApiError } = require("../middleware/error.middleware");
const { publicBlog } = require("../models/blog.model");

const USER_FIELDS = 'id, full_name AS "fullName", email, created_at AS "createdAt"';
const BLOG_FIELDS = 'b.id, b.title, b.category, b.content, b.excerpt, b.created_at AS "createdAt"';
const BLOG_AUTHOR_JOIN = "JOIN codomax_blog.users AS u ON u.id = b.author_id";
const ROLE = "codomax_blog_app";
const REQUIRED_TABLES = ["codomax_blog.users", "codomax_blog.blogs"];

function createPostgresStore(pool) {
  async function query(sql, values) {
    try {
      return (await pool.query(sql, values)).rows;
    } catch {
      throw new ApiError(503, "The blog database is temporarily unavailable.");
    }
  }

  return {
    async checkHealth() {
      const [status] = await query(`
        SELECT current_user AS role,
          bool_and(
            row_security_active(table_name::regclass)
            AND has_table_privilege(table_name, 'SELECT')
            AND has_table_privilege(table_name, 'INSERT')
          )
          AND has_table_privilege('codomax_blog.blogs', 'DELETE')
          AND (
            SELECT bool_and(has_column_privilege('codomax_blog.blogs', column_name, 'UPDATE'))
            FROM unnest(ARRAY['title', 'category', 'content', 'excerpt']) AS columns(column_name)
          )
          AND (
            SELECT count(*) = 2 FROM pg_policies
            WHERE schemaname = 'codomax_blog' AND tablename = 'blogs'
              AND roles = ARRAY[current_user]
              AND ((policyname = 'app_update_blogs' AND cmd = 'UPDATE')
                OR (policyname = 'app_delete_blogs' AND cmd = 'DELETE'))
          ) AS ready
        FROM unnest($1::text[]) AS tables(table_name)
      `, [REQUIRED_TABLES]);
      if (status.role !== ROLE || !status.ready) {
        throw new ApiError(503, "The blog database must use the codomax_blog_app runtime role with the required grants and row-level security.");
      }
    },

    async findUserByEmail(email) {
      const [user] = await query(
        `SELECT ${USER_FIELDS}, password_hash AS "passwordHash" FROM codomax_blog.users WHERE email = $1`,
        [email],
      );
      return user || null;
    },

    async findUserById(id) {
      const [user] = await query(`SELECT ${USER_FIELDS} FROM codomax_blog.users WHERE id = $1`, [id]);
      return user || null;
    },

    async insertUser({ id, fullName, email, passwordHash, createdAt }) {
      const [user] = await query(`
        INSERT INTO codomax_blog.users (id, full_name, email, password_hash, created_at)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (email) DO NOTHING
        RETURNING ${USER_FIELDS}
      `, [id, fullName, email, passwordHash, createdAt]);
      return user || null;
    },

    async listBlogs({ search, category }, viewerId) {
      const blogs = await query(`
        SELECT ${BLOG_FIELDS}, u.full_name AS author, b.author_id = $3::uuid AS "canEdit"
        FROM codomax_blog.blogs AS b ${BLOG_AUTHOR_JOIN}
        WHERE ($1 = '' OR strpos(lower(b.title), lower($1)) > 0 OR strpos(lower(b.excerpt), lower($1)) > 0)
          AND ($2::text IS NULL OR b.category = $2)
        ORDER BY b.created_at DESC, b.id DESC
      `, [search, category, viewerId ?? null]);
      return blogs.map(publicBlog);
    },

    async findBlogById(id, viewerId) {
      const [blog] = await query(`
        SELECT ${BLOG_FIELDS}, u.full_name AS author, b.author_id = $2::uuid AS "canEdit"
        FROM codomax_blog.blogs AS b ${BLOG_AUTHOR_JOIN}
        WHERE b.id = $1
      `, [id, viewerId ?? null]);
      return blog ? publicBlog(blog) : null;
    },

    async insertBlog({ id, authorId, title, category, content, excerpt, createdAt }) {
      const [blog] = await query(`
        WITH inserted AS (
          INSERT INTO codomax_blog.blogs (id, author_id, title, category, content, excerpt, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id, author_id, title, category, content, excerpt, created_at
        )
        SELECT ${BLOG_FIELDS}, u.full_name AS author
        FROM inserted AS b ${BLOG_AUTHOR_JOIN}
      `, [id, authorId, title, category, content, excerpt, createdAt]);
      return publicBlog(blog);
    },

    async updateBlog(id, authorId, { title, category, content, excerpt }) {
      const [blog] = await query(`
        WITH updated AS (
          UPDATE codomax_blog.blogs
          SET title = COALESCE($3, title), category = COALESCE($4, category),
            content = COALESCE($5, content), excerpt = COALESCE($6, excerpt)
          WHERE id = $1 AND author_id = $2
          RETURNING id, author_id, title, category, content, excerpt, created_at
        )
        SELECT ${BLOG_FIELDS}, u.full_name AS author
        FROM updated AS b ${BLOG_AUTHOR_JOIN}
      `, [id, authorId, title, category, content, excerpt]);
      return blog ? publicBlog(blog) : null;
    },

    async deleteBlog(id, authorId) {
      const [deleted] = await query(`
        DELETE FROM codomax_blog.blogs WHERE id = $1 AND author_id = $2 RETURNING id
      `, [id, authorId]);
      return Boolean(deleted);
    },
  };
}

module.exports = { createPostgresStore };
