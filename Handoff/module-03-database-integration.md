# Module 03 — Database Integration

## Authorization
- Repository: https://github.com/Gobinth31/codomax-fullstack-blog
- Account: Gobinth31
- Existing branch: module-01-frontend
- Commit: integrate blog database
- Build and push first. User-side Arch Linux setup and manual testing are deferred until requested.
- Proposed database: Supabase PostgreSQL, retaining Express as the sole application API and existing bcrypt-based registration/login and server-side sessions. Do not migrate to Supabase Auth in this module.
- Do not provision a hosted project, modify a live database, deploy, create another branch, or begin Module 04/05.

## Internship objectives
1. Connect the application to MongoDB or Supabase (choose Supabase PostgreSQL for this implementation).
2. Store user credentials and blog posts securely.
3. Retrieve and display all blogs from the database.
4. Create a dedicated page to view individual blog details.

## Baseline and proposed additions
Inspect latest branch before editing. Module 02 currently includes Express, memory.store.js, auth/blog services and controllers, session middleware, shared frontend API client, and a home Read More modal. Keep its visual design and API contracts. Add the following files (adapt names only when necessary and explain changes):

```text
codomax-fullstack-blog/
├── .gitignore                         # verify secrets excluded
├── Handoff/
├── backend/
│   ├── package.json                   # update
│   ├── package-lock.json              # regenerate using npm
│   ├── .env.example                   # DATABASE_URL, existing settings
│   ├── README.md                      # setup and migration instructions
│   ├── database/
│   │   ├── 001_initial_schema.sql
│   │   └── README.md                  # restricted DB role setup and migration
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js            # PostgreSQL pool
│   │   ├── store/
│   │   │   ├── memory.store.js        # isolated tests only; refactor as needed
│   │   │   └── postgres.store.js
│   │   ├── controllers/              # update auth/blog
│   │   ├── services/                 # update async persistence
│   │   ├── models/                   # preserve public response shapes
│   │   ├── routes/                   # add blog details route
│   │   ├── middleware/               # update async user lookup
│   │   ├── app.js
│   │   └── server.js
│   └── tests/
│       ├── auth.test.js
│       ├── blog.test.js
│       └── database.test.js
└── frontend/
    ├── home/                         # update Read More links and listing
    ├── blog-details/
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── shared/
    │   └── api.js                     # update only if required
    └── ...                            # preserve other existing pages
```

## Database design and security
Use the pg Node.js driver with parameterized SQL, a connection pool, server-only DATABASE_URL and TLS with certificate verification for hosted connections. Verify current Supabase connection/pooler documentation before implementation. Use a dedicated non-exposed application schema, restricted runtime database role with only necessary SELECT/INSERT permissions (and sequence privileges if required), separate privileged migration credentials, no public/anon/authenticated Data API grants, and defense-in-depth RLS with policies appropriate to the actual DB roles. Do not assume auth.uid() works with existing Express sessions. Do not use a superuser or bypass-RLS runtime role, or put secrets in frontend code. Document how the user securely provisions the restricted role and connection later; never hardcode passwords. Use a repeatable, versioned initial schema SQL migration and safe instructions for applying it to a fresh isolated database. Do not run destructive SQL against existing projects.

- users: server-generated ID compatible with existing model, full_name, normalized unique email, password_hash, created_at; preserve existing validated fields as appropriate.
- blogs: server-generated ID, author_id referencing users, title, category, content, excerpt, created_at; preserve existing API display fields such as author/date via joins or mapping. Index author and creation time as appropriate.
- Enforce uniqueness at database level and handle concurrent registrations with a conflict response; never expose password hashes or private user emails in public blog responses.
- Store all new users and posts durably. Preserve existing bcrypt validation, session security, request validation, CSRF controls and rate limiting. Sessions may remain memory-backed until Module 05; credentials and posts must survive restarts.
- Refactor direct Map/array access into an async store interface (find user by email/id, insert user, list blogs, find blog by ID, insert blog). Adapt both PostgreSQL and test memory adapters, services, controllers and middleware consistently. Server runtime must require DB configuration and fail clearly if unavailable; never silently fall back to in-memory data.
- Existing three demo blogs are not real user records. Do not silently insert fake users or silently discard live data; document the demo data transition. If retaining sample posts, provide an explicit optional seed using clearly identified demo authors and valid foreign keys. Do not show static sample cards as database results on API failure.
- Use safe SQL error mapping, avoid logging credentials, handle pool failures and graceful shutdown.

## API and frontend
Maintain existing registration/login/me/logout, health and blog create/list endpoints. Add GET /api/blogs/:id, returning a safe blog response or 404. Use persistent data for all existing views; ensure authenticated create derives author from session and not request body. Return appropriate status for database unavailability. Display all database blogs on home with loading, empty and error states. Add dedicated responsive blog-details page reachable by Read More (e.g. /blog-details/index.html?id=encoded-id), support direct links, invalid/missing IDs and not-found states, safe text rendering, back navigation, correct relative CSS/JS paths and existing design. Update dashboard links if necessary, preserve current behavior; defer new update/delete/search and expanded auth/dashboard functionality to subsequent modules.

## Verification
Run existing tests after adapting the store interface. Add coverage for persistent registration/login, unique email races, hashed credentials, authorized blog creation, ownership, database list/detail, unknown ID, malformed input, database failures and safe response fields. Use an isolated disposable PostgreSQL database for real integration tests when available; verify migration, runtime role permissions, no public credential access, and persistence across a new pool/app instance. Never run tests against production. Run npm ci, npm test, JS syntax checks and browser smoke tests if possible. Clearly report if database or browser tests cannot run. A mock-only test is not evidence of live database connectivity. Generate the actual lockfile using npm; never fabricate it.

## Delivery
Push all in-scope implementation changes to module-01-frontend using short commit message integrate blog database. No new branch. Do not modify unrelated files or handoffs. Report tree, endpoints, schema, dependencies, test results, commit link, remaining setup steps and limitations. Keep actual hosted DB provisioning, secrets configuration, migration application and manual local testing deferred until the user requests them. Do not claim full hosted integration has been verified before it has actually been tested.
