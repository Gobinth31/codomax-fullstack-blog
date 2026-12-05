# Module 02 — Backend Development

## Scope and authorization
- Repository: https://github.com/Gobinth31/codomax-fullstack-blog
- Account: Gobinth31
- Existing working branch: module-01-frontend only.
- Commit message: build blog backend
- Module 01 is completed and approved. Preserve the frontend design and working features.
- Build and push the complete Module 02 implementation first. The user will install dependencies and perform manual testing on their Arch Linux system later, only when requested. Automated checks in the implementation environment are permitted; do not claim they ran if unavailable.

## Required objectives
1. Set up Node.js and Express.js.
2. Implement REST APIs for registration, login, and creating blogs, plus reading the blog list and checking server health.
3. Connect the existing frontend to the backend APIs.
4. Use temporary in-memory storage for Module 02; defer persistent database integration, full CRUD, production authentication/dashboard enhancements, and deployment to their respective later modules.

## Backend structure
```text
backend/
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
Add a root .gitignore excluding node_modules/, .env files (except .env.example), and relevant local artifacts. Do not commit secrets or an actual .env file.

## Implementation
- Inspect the latest branch and existing frontend forms, scripts, navigation, and data fields before editing. Match API payloads and UI behavior to existing pages.
- Use express, dotenv, bcryptjs, express-session, helmet, and express-rate-limit; development dependencies nodemon and supertest. Use Node's built-in test runner. Generate a real package-lock.json with npm, if available; never fabricate it. Provide start, dev and test scripts. Document the supported Node version.
- Separate app creation from server startup, and allow isolated app/store instances for testing. Make the port configurable (default 3000). Serve only the frontend directory and API routes from Express on the same origin; keep the existing root redirect and relative asset paths intact. Never expose the repository root, backend files, or secrets. Set development security headers compatible with the existing UI without unnecessarily weakening them.
- APIs: GET /api/health, POST /api/auth/register, POST /api/auth/login, GET /api/blogs, POST /api/blogs. Include GET /api/auth/me and POST /api/auth/logout to support the session-based frontend flow.
- Validate inputs, normalize email, reject duplicate accounts and incorrect credentials, hash passwords within bcrypt's supported input limits (never return hashes or store raw passwords), generate server-side IDs and timestamps, and use consistent HTTP status codes and JSON responses. Limit request sizes and rate-limit auth endpoints.
- Use server-side temporary sessions with a secret from the environment, regenerate the session after successful login, destroy it on logout, set HttpOnly and SameSite cookies, and use Secure cookies for HTTPS deployments. Protect blog creation; derive author identity from the authenticated session, never from a client-supplied user ID. Prevent cross-origin state-changing requests using same-origin validation or CSRF protection, including login/logout. Keep this a development-only memory-backed system; do not claim production readiness.
- Wire registration, login, home/blog listing, dashboard and create-blog frontend behavior to the APIs as appropriate. Use relative /api URLs. Replace any conflicting mock/localStorage authentication or blog persistence flows; preserve existing UI styles, responsive behavior and navigation. Handle loading, invalid inputs, unauthorized responses, empty states, and API failures. Render user-generated content safely (textContent or equivalent, not unsanitized innerHTML).
- Add meaningful automated tests covering registration, duplicates, invalid credentials, session login, unauthorized blog creation, authorized creation, blog listing, author identity, validation and logout if implemented. Check frontend JS syntax, asset connectivity, root redirect and static serving. Run npm ci and npm test in the implementation environment if possible. Record any limitations honestly.
- Add concise module-specific setup instructions in backend/README.md if needed, including future Arch Linux commands, environment configuration, and the temporary storage limitation. Keep the root README unchanged unless a necessary integration change requires it. The user is not required to run anything now. Complete all code, dependency configuration, tests and the GitHub push before requesting any user-side setup; do not pause for local installation. All required files must contain functional implementation, not placeholders.

## Boundaries
Do not create a new branch, touch unrelated files, deploy, provision a database, or start Module 03. Do not change GitHub account or add workflows. Commit and push to module-01-frontend only. If implementation cannot be verified, report the specific blocker and do not invent successful results.

## Final report
Report implemented API endpoints, frontend integration, changed files, test results, limitations, and commit SHA/link. Clearly distinguish implementation-environment verification from deferred manual local testing. Explain that users, blogs and sessions reset on server restart.
