BEGIN;

GRANT UPDATE (title, category, content, excerpt), DELETE ON codomax_blog.blogs TO codomax_blog_app;

-- The runtime login represents Express. Express includes the session user's
-- author_id in the same SQL statement that updates or deletes a post.
DROP POLICY IF EXISTS app_update_blogs ON codomax_blog.blogs;
CREATE POLICY app_update_blogs ON codomax_blog.blogs
  FOR UPDATE TO codomax_blog_app USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS app_delete_blogs ON codomax_blog.blogs;
CREATE POLICY app_delete_blogs ON codomax_blog.blogs
  FOR DELETE TO codomax_blog_app USING (true);

COMMIT;
