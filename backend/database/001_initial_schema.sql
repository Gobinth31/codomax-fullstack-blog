BEGIN;

DO $$
BEGIN
  IF current_user = 'codomax_blog_app' OR NOT EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'codomax_blog_app' AND rolcanlogin AND NOT rolsuper
      AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolreplication
      AND NOT rolinherit
  ) THEN
    RAISE EXCEPTION 'Provision the restricted codomax_blog_app login and run this migration as its administrator.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_auth_members AS membership
    JOIN pg_roles AS runtime ON runtime.oid = membership.member
    WHERE runtime.rolname = 'codomax_blog_app'
  ) THEN
    RAISE EXCEPTION 'The codomax_blog_app role must have no role memberships.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS codomax_blog;
CREATE TABLE IF NOT EXISTS codomax_blog.users (
  id uuid PRIMARY KEY,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  password_hash text NOT NULL CHECK (char_length(password_hash) = 60),
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS codomax_blog.blogs (
  id uuid PRIMARY KEY,
  author_id uuid NOT NULL REFERENCES codomax_blog.users (id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 120),
  category text NOT NULL CHECK (
    category IN ('Frontend', 'Backend', 'Full Stack', 'DevOps', 'Database', 'AI & ML', 'Career', 'General')
  ),
  content text NOT NULL CHECK (char_length(content) BETWEEN 50 AND 12000),
  excerpt text NOT NULL CHECK (char_length(excerpt) <= 200),
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS blogs_author_id_idx ON codomax_blog.blogs (author_id);
CREATE INDEX IF NOT EXISTS blogs_created_at_id_idx ON codomax_blog.blogs (created_at DESC, id DESC);

REVOKE ALL ON SCHEMA codomax_blog FROM PUBLIC, codomax_blog_app;
REVOKE ALL ON ALL TABLES IN SCHEMA codomax_blog FROM PUBLIC, codomax_blog_app;

-- These roles exist on Supabase. The same migration also runs on standalone PostgreSQL.
DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')
  LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA codomax_blog FROM %I', api_role);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA codomax_blog FROM %I', api_role);
  END LOOP;
END
$$;

GRANT USAGE ON SCHEMA codomax_blog TO codomax_blog_app;
GRANT SELECT, INSERT ON codomax_blog.users, codomax_blog.blogs TO codomax_blog_app;

ALTER TABLE codomax_blog.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE codomax_blog.blogs ENABLE ROW LEVEL SECURITY;

-- Express authorizes individual users. The database sees one restricted service login.
DROP POLICY IF EXISTS app_read_users ON codomax_blog.users;
CREATE POLICY app_read_users ON codomax_blog.users FOR SELECT TO codomax_blog_app USING (true);
DROP POLICY IF EXISTS app_insert_users ON codomax_blog.users;
CREATE POLICY app_insert_users ON codomax_blog.users FOR INSERT TO codomax_blog_app WITH CHECK (true);
DROP POLICY IF EXISTS app_read_blogs ON codomax_blog.blogs;
CREATE POLICY app_read_blogs ON codomax_blog.blogs FOR SELECT TO codomax_blog_app USING (true);
DROP POLICY IF EXISTS app_insert_blogs ON codomax_blog.blogs;
CREATE POLICY app_insert_blogs ON codomax_blog.blogs FOR INSERT TO codomax_blog_app WITH CHECK (true);

COMMIT;
