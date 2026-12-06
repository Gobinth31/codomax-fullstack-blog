# Codomax Blog backend

Module 04 uses Node.js 22 or later, npm, and PostgreSQL. When ready to configure your isolated Supabase project, follow the [database guide](database/README.md).

For future Arch Linux setup, run from the repository root:

```bash
sudo pacman -S --needed nodejs npm postgresql
cd backend
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value in `SESSION_SECRET` and configure the restricted database connection in `backend/.env`. Run `npm start` and open [the local blog](http://127.0.0.1:3000/). Use `npm run dev` for automatic restart. The server listens on loopback, defaults to port 3000 and requires the migrated database at startup. Keep `TRUST_PROXY=0` for local development. Set it to 1 only if a single trusted proxy is the sole route to the app and overwrites forwarded headers.

Accounts and posts persist in PostgreSQL. Sessions still reset when Express restarts, and editor drafts stay in the browser. The old demo posts and accounts are not imported. Owners can edit or delete their posts from Dashboard and Blog Details.

Run `npm test` for the standard suite. The PostgreSQL integration case also runs when `TEST_DATABASE_ADMIN_URL` points to a newly created, disposable local database with a role authorized to create test roles. Use an explicit loopback IP, a database name beginning with `codomax_test_`, and no URL query parameters. The test initializes its own schema and runtime role. It refuses databases that already have that schema or role. Use a new disposable cluster for each run.

### Blog API additions

- `GET /api/blogs?search=...&category=...` optionally matches a case-insensitive title or excerpt substring (up to 100 characters) and an exact category.
- Signed-in list and detail responses include a per-post `canEdit` flag.
- `PATCH /api/blogs/:id` accepts any non-empty subset of title, category, content, and excerpt. An explicit empty excerpt clears it.
- `DELETE /api/blogs/:id` accepts no request body and returns 204. Both mutations return 401 without a session, 400 for invalid inputs, and 404 when the post is missing or belongs to someone else.
