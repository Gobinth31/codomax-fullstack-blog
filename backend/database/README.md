# Blog database setup

Use a fresh isolated Supabase project when hosted setup is authorized. Keep `codomax_blog` out of the Data API's exposed schemas. The application uses Express sessions and a direct SQL connection.

1. From the Supabase **Connect** panel, choose the direct connection or the shared **Session pooler** for an IPv4-only client. Connect with `psql` using the privileged project database login, certificate verification (`sslmode=verify-full`), and the trusted root for that endpoint. Enter passwords at the prompt. Keep privileged credentials separate from the app configuration.
2. In that administrative `psql` session, create the runtime login once. The password prompt keeps the password out of shell history, SQL files and source control.

   ```sql
   CREATE ROLE codomax_blog_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
   \password codomax_blog_app
   ```

   Use a unique generated password. The role should have no memberships in other roles and own no application objects.
3. From the `backend/` directory, apply the versioned migration as the privileged login. In `psql`, run `\set ON_ERROR_STOP on` followed by `\i database/001_initial_schema.sql` and then `\i database/002_blog_crud.sql`. For an existing Module 03 database, apply only 002. The migrations run in transactions and create no sample users or posts.
4. Set `DATABASE_URL` in the private `backend/.env`. Use the new runtime login and its password. For a direct connection use the username `codomax_blog_app`. For the shared session pooler use `codomax_blog_app.PROJECT_REF` with the host and port from the panel. Percent-encode special characters in the URL credentials. Leave TLS query options out of the URL. Set `DATABASE_SSL=verify-full` and supply `DATABASE_CA_FILE` if the endpoint's CA is outside the Node trust store. For the direct endpoint use the Supabase server root certificate as documented.
5. Start the backend and check `GET /api/health`. A healthy result confirms the adapter can connect with the configured role and sees RLS on both tables and the Module 04 grants and policies.

Migration 002 grants the same runtime role DELETE on blogs and column-level UPDATE on title, category, content, and excerpt. It adds role-scoped RLS policies for those two commands. Express enforces per-user ownership with `id` and the session user's `author_id` in each mutation statement. The users table and Data API grants are unchanged.

For rollback, stop the Module 04 backend, drop `app_update_blogs` and `app_delete_blogs` from `codomax_blog.blogs`, and revoke DELETE and the four column-specific UPDATE privileges from `codomax_blog_app` in one transaction. Then start the Module 03 backend. That restores the previous permissions. Restoring deleted posts requires a database backup.

Module 02's in-memory accounts, posts and demo cards have no persistent source to import. The new database starts empty and accepts real registrations and posts.

Official references: [Supabase connections and SSL](https://supabase.com/docs/guides/database/connecting-to-postgres) and [node-postgres TLS settings](https://node-postgres.com/features/ssl).
