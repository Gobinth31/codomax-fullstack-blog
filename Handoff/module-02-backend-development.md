# Module 02 — Backend Development

## Work authorization
- Repository: https://github.com/Gobinth31/codomax-fullstack-blog
- Account: Gobinth31
- Working branch: module-01-frontend (existing branch only)
- Implementation commit: `build backend APIs`
- Module 01 frontend is completed and approved. Preserve its design and functionality.
- Build and push the implementation now. The user will request local Arch Linux setup and manual testing separately. Do not require the user to install anything or run commands before completing the implementation.

## Required repository structure

```text
codomax-fullstack-blog/
├── .gitignore
├── README.md
├── Handoff/
├── frontend/
│   ├── index.html
│   ├── home/
│   │   ├── index.html
│   │   ├── style.css
│   │   └── script.js
│   ├── login/
│   │   ├── index.html
│   │   ├── style.css
│   │   └── script.js
│   ├── register/
│   │   ├── index.html
│   │   ├── style.css
│   │   └── script.js
│   ├── dashboard/
│   │   ├── index.html
│   │   ├── style.css
│   │   └── script.js
│   └── create-blog/
│       ├── index.html
│       ├── style.css
│       └── script.js
└── backend/
    ├── package.json
    ├── package-lock.json
    ├── .env.example
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── routes/
    │   │   ├── auth.routes.js
    │   │   └── blog.routes.js
    │   ├── controllers/
    │   │   ├── auth.controller.js
    │   │   └── blog.controller.js
    │   ├── services/
    │   │   ├── auth.service.js
    │   │   └── blog.service.js
    │   ├── models/
    │   │   ├── user.model.js
    │   │   └── blog.model.js
    │   ├── middleware/
    │   │   ├── auth.middleware.js
    │   │   └── error.middleware.js
    │   ├── store/
    │   │   └── memory.store.js
    │   └── utils/
    │       └── password.js
    └── tests/
        ├── auth.test.js
        └── blog.test.js
```

The tree lists required tracked files; the real backend/.env and node_modules must remain untracked. Preserve additional existing files.

## Phase 1 — Setup and audit
- Fetch the latest branch and inspect existing frontend pages, scripts, form fields, navigation and data handling before writing integration code.
- Build a Node.js/Express application with separate app and server entry points; make app independently importable for testing.
- Runtime dependencies: express, dotenv, bcryptjs, express-session, helmet, express-rate-limit. Development dependencies: nodemon, supertest. Use Node's built-in test runner.
- Use compatible supported package versions and generate a real npm lockfile, not a fabricated one. Provide npm start, npm run dev and npm test.
- Add or extend root .gitignore for node_modules, private .env files, logs and test coverage, while allowing .env.example. Provide a documented PORT (default 3000) and SESSION_SECRET template; never commit a real secret. Require a strong secret for actual server startup, with isolated test configuration.
- Serve the existing frontend from Express using a path relative to the backend source, with the root page redirect to home preserved. Use relative same-origin API URLs; no unnecessary CORS.

## Phase 2 — REST APIs
| Method | Path | Behavior |
| --- | --- | --- |
| GET | /api/health | Health status |
| POST | /api/auth/register | Validate and register a unique user |
| POST | /api/auth/login | Validate credentials and establish session |
| GET | /api/blogs | List public blogs |
| POST | /api/blogs | Create blog as authenticated user |
| GET | /api/auth/me | Minimal session status for frontend integration |
| POST | /api/auth/logout | Destroy session and clear session cookie |

- Inspect and align API fields with existing forms; validate and normalize input, reject duplicate normalized email, hash passwords (bcryptjs; enforce its input length limitations), and never return hashes or credentials.
- Use temporary in-memory storage with unique IDs and timestamps. Assign blog authorship on the server from the authenticated session, not a client-provided user ID.
- Use proper HTTP status codes, consistent JSON error responses, request size limits, auth rate limiting, session ID rotation on login, HttpOnly/SameSite cookies, and secure-cookie configuration appropriate for HTTPS versus local HTTP. Prevent cross-origin state-changing requests and avoid permissive CORS. Configure Helmet compatibly with existing UI assets without disabling security wholesale.
- Do not implement live database integration, full update/delete CRUD, or production authentication infrastructure in this module. The minimal session endpoints and creation guard are required for working login and blog creation. In-memory data and sessions reset on restart; this is a development-only system.

## Phase 3 — Frontend integration
- Connect existing register, login, home, dashboard and create-blog scripts to the APIs wherever required.
- Replace simulated local authentication and blog writes with server-backed behavior. Preserve existing page layout, CSS and navigation; change HTML only as required for working integration.
- Handle loading, success, validation, network failures and unauthorized responses. Prevent duplicate submissions. Render blog data safely (no unsanitized HTML injection).
- Use minimal session checks/logout as needed for existing navigation. Public blog list must not expose private credentials or password hashes.
- Do not introduce a new UI framework or rewrite unrelated files.

## Phase 4 — Verification
- In the Work Chat's available execution environment, install dependencies, run npm test and applicable syntax checks, and test the server and frontend flow if possible. The user does not need to perform local setup now.
- Automated tests must cover registration, duplicate/invalid inputs, login success and failure, unauthorized blog creation, authenticated creation, blog retrieval, server-assigned ownership, session status and logout. Use independent test stores/sessions, not production data.
- Verify root redirect, same-origin frontend paths, and all five pages' essential flows. Report browser checks separately from API tests.
- If execution or network access is unavailable, report exactly what could not be tested or generated. Do not fabricate a lockfile or claim a passing test that was not run.

## Phase 5 — Commit and report
- Commit and push all necessary implementation files directly to module-01-frontend with the short message `build backend APIs`.
- Use only Gobinth31. Do not create other branches, merge, deploy, modify live services, recreate .github, or start Module 03.
- Final report: implemented tree, API endpoints, frontend integration, dependency lockfile status, actual test results, remaining limitations, changed paths, commit SHA/link and push status.
- Leave local Arch Linux installation and user-side manual testing for a separate request. Do not claim user-side verification.
