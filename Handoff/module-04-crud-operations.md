# Module 04 — CRUD Operations

## Authorization
Repository: https://github.com/Gobinth31/codomax-fullstack-blog
Account: Gobinth31
Existing branch: module-01-frontend
Commit: implement blog crud

Build and push first; user-side Arch Linux installation, hosted database migration application and manual testing remain deferred until requested. Preserve Modules 01–03. Do not create a branch, deploy, modify unrelated files, or start Module 05.

## Objectives
Implement complete Create, Read, Update and Delete for blogs. The internship also permits optional blog search and category filtering; preserve and complete these features in this module. Existing create/list/detail endpoints, PostgreSQL store, restricted codomax_blog_app role and dashboard search/category controls are present in the repository; inspect the latest implementation before changes.

## Expected file tree (changed/new files)
```text
backend/
├── database/
│   ├── 001_initial_schema.sql       # preserve existing migration
│   ├── 002_blog_crud.sql             # new, additive migration
│   └── README.md                     # update
├── src/
│   ├── controllers/blog.controller.js
│   ├── routes/blog.routes.js
│   ├── services/blog.service.js
│   ├── models/blog.model.js
│   └── store/
│       ├── postgres.store.js
│       └── memory.store.js
└── tests/
    ├── blog.test.js
    └── database.test.js
frontend/
├── home/                            # search/filter if needed
├── dashboard/                       # owner-only edit/delete actions
├── blog-details/                    # edit/delete controls for owner
├── edit-blog/
│   ├── index.html                   # new
│   ├── style.css                    # new
│   └── script.js                    # new
└── shared/api.js                    # adapt only as required
```
Update other necessary dependencies, app/server files, documentation or tests only when required. Keep existing visual design and responsiveness.

## API contract
- POST /api/blogs — create (authenticated).
- GET /api/blogs — read all public posts; optionally support search and category query parameters with validated bounded input and parameterized SQL.
- GET /api/blogs/:id — read one public post.
- PATCH /api/blogs/:id — update allowed fields, owner only.
- DELETE /api/blogs/:id — delete, owner only.
- Provide server-derived ownership information or an authenticated own-post lookup for showing owner-only controls; never trust client-supplied ownership or compare display names. Preserve existing response contracts where possible. Do not expose private credentials or emails.

## Implementation
Reuse existing validation rules for title/category/content/excerpt and UUID IDs. Reject unknown or immutable fields such as author_id, id, created_at; reject empty updates. Preserve author and creation timestamp, add updated_at if helpful with a compatible additive migration. Use parameterized SQL and atomic ownership predicates (WHERE id = ... AND author_id = ...) for all mutations. Return consistent 400/401/403 or 404/409 as appropriate, 204 for successful deletion or documented existing JSON convention. Never allow a non-owner to modify/delete via a crafted API request. Retain same-origin checks, sessions and password protections. Adapt the in-memory test adapter to match DB behavior.

Prepare 002_blog_crud.sql as a transaction, granting only required blog UPDATE columns and DELETE to the existing restricted runtime role, adding appropriate role-specific RLS policies for those operations without weakening users-table access or enabling Data API access. Existing Express sessions are not Supabase Auth identities: Express must enforce per-user ownership in atomic SQL predicates; do not pretend auth.uid() identifies these users. Update runtime readiness checks for required grants/RLS. Document migration ordering and rollback considerations. No live Supabase changes; use isolated disposable test database only if available.

## Frontend
Preserve create/read workflows. Add edit-blog page with prefilled existing fields, save/cancel, validation, loading/error states and correct navigation. Show Edit/Delete only to authenticated owners on relevant dashboard/detail views. Confirm deletion explicitly, disable duplicate submissions, handle unauthorized/forbidden/not-found/network errors, refresh lists/stats and navigate safely after success. Display user content with textContent or safe DOM APIs. Keep existing search/category filters functional; add equivalent home filters or API-backed filtering where appropriate without unnecessary redesign. Do not introduce full private dashboard routing, profiles or production session redesign (Module 05).

## Verification and delivery
Run npm ci, npm test, syntax checks and available browser smoke tests. Add tests for valid update/delete, unauthenticated and non-owner attempts, forged author fields, malformed IDs, invalid/empty updates, missing/deleted posts, persistence, unchanged creation/ownership, search and category combinations, and regression of registration/login/create/read. Verify migration and restricted role grants on an isolated PostgreSQL database if possible; report actual test results and blockers. Never claim hosted migration or live integration was verified without evidence. Push to the existing branch only. Report changed tree, endpoints, migration, tests, limitations and commit link. User local setup remains deferred.
