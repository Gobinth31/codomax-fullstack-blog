# Codomax Full Stack Blog

A responsive publishing application built for the Codomax Digital Solutions Full Stack Development internship. Readers can browse, search, filter, and open public posts. Authors can sign up, manage a private profile, and publish, edit, or delete their own posts.

**Live website:** Pending connection to the authorized Supabase and Vercel accounts.

## Stack and architecture

- **Frontend** — Semantic HTML, CSS, and vanilla JavaScript with the original Codomax visual design.
- **Backend** — Node.js 24 and Express, deployed as a single Vercel function. The static build contains public pages and browser assets. Express serves private HTML only after checking the session.
- **Identity and database** — Supabase Auth manages credentials. Express exchanges and verifies tokens with Supabase and stores them in HttpOnly cookies. The browser calls the same-origin API. The backend uses a publishable key and each user's access token, so PostgreSQL Row Level Security still applies. Supabase Auth supplies authentication rate limits.

The PostgreSQL migration links `profiles.id` to `auth.users.id` and `blogs.author_id` to the author's profile. Profiles are private. Published posts include the author's display name as it appeared at publication. A profile name change applies to future posts. No passwords or emails are written to the application tables.

```text
app.js                  Vercel Express entry point
vercel.json             Build and security headers
frontend/               Eight pages and shared API/auth scripts
backend/src/            HTTP routes, validation, auth, and the Supabase store
backend/tests/          API integration and PostgreSQL policy tests
supabase/migrations/    Versioned schema and authorization policies
```

## Local development

Use Node.js 24 and npm. A dedicated Supabase project or an isolated Supabase CLI development stack is required for actual sign-in and storage. The hosted project publishes data only after applying the schema migration.

```bash
npm ci
cp .env.example .env
npm start
```

Open `http://127.0.0.1:3000`. Use `npm run dev` for Node watch mode. Rebuild with `npm run build` after editing assets in a running development server. Run `npm test` for the HTTP contract suite. To include the SQL policy test, set `TEST_DATABASE_ADMIN_URL` to a **fresh disposable** loopback PostgreSQL database named `codomax_test_…`. That test creates its own minimal Supabase identity fixture and roles.

| Environment variable | Purpose |
|---|---|
| `APP_ORIGIN` | Canonical site origin with no trailing slash. Use HTTPS on Vercel. |
| `SUPABASE_URL` | Dedicated Supabase project API URL |
| `SUPABASE_PUBLISHABLE_KEY` | The dedicated project's publishable key |
| `PORT` | Optional local port. Match it in `APP_ORIGIN`. |

Keep local environment files out of Git. A service-role key and an application database password are unnecessary at runtime.

## Deployment

1. Verify the target project belongs to the authorized owner. Inspect any existing data before applying [the migration](supabase/migrations/20261206000000_initial_schema.sql). It stops if it finds populated legacy Codomax tables in the target database. Legacy accounts require a separate verified identity mapping and posts must retain their owners. The original branch retains the Module 04 implementation.
2. In Supabase Auth, enable email/password registration and email confirmation. Set **Site URL** to the canonical deployment origin. Add the app's `/login/index.html?confirmed=1` URL to the allowed redirects. Set the confirmation email link to the following. The callback verifies the link and sends the user to login. Confirm that the project email sender can deliver to intended users before opening public registrations.

   ```html
   <a href="{{ .SiteURL }}/api/auth/confirm?token_hash={{ .TokenHash }}">Confirm your email</a>
   ```

3. Import `Gobinth31/codomax-fullstack-blog` into the dedicated Vercel project, with `feature/fullstack-blog` as the production branch. Set the three required environment variables. Use the repository root and its Express preset. `npm run build` prepares CDN files and keeps the private HTML out of the static output.
4. Verify `GET /api/health`, complete registration with a dedicated inbox, and exercise profile and blog CRUD before publishing the live URL.

### Signup and email delivery

- Open **Logs → Auth** in the dedicated Supabase project and check the signup error code at the time of the failed request. `over_email_send_rate_limit` points to an email limit. `over_request_rate_limit` points to a request limit. The registration form honors the provider's `Retry-After` header when available and waits for a manual retry.
- Supabase's built-in sender is limited to project-team addresses and two emails per hour per project. Signup confirmation also has a default 60-second per-user interval. For public registration, configure a verified sender under **Authentication → Emails → SMTP Settings** and review **Authentication → Rate Limits**. Keep confirmation and abuse protection enabled. [Supabase Auth limits](https://supabase.com/docs/guides/auth/rate-limits) · [Custom SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
- Accounts are identified by unique email addresses. Different accounts can use the same display name. Existing users can use the Login link on the registration page. Signup returns the same acknowledgement for a new request and a duplicate email.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Verify a database read |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Start registration, sign in, or sign out |
| GET | `/api/auth/me`, `/api/auth/confirm` | Read the current user or verify a confirmation link |
| GET | `/api/blogs`, `/api/blogs/:id` | Public list and details. List accepts `search` and `category`. |
| POST | `/api/blogs` | Publish as the signed-in user |
| PATCH, DELETE | `/api/blogs/:id` | Edit or delete a post as its owner |
| GET, PATCH | `/api/profile` | Read or edit your private profile |
| GET | `/api/profile/blogs` | List only your own posts |

See [Supabase email template documentation](https://supabase.com/docs/guides/auth/auth-email-templates) and [Express on Vercel](https://vercel.com/docs/frameworks/backend/express).
