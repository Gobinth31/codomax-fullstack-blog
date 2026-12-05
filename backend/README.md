# Codomax Blog backend

Module 02 uses Node.js 22 or later and npm. When ready to try it on Arch Linux, run these commands from the repository root.

```bash
sudo pacman -S --needed nodejs npm
cd backend
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into `SESSION_SECRET` in `backend/.env`. The server defaults to port 3000 and listens on loopback. Run `npm start` and open [the local blog](http://127.0.0.1:3000/). Use `npm run dev` for automatic restart and `npm test` for the API and static-serving checks.

The frontend and API share one origin. JSON writes from a browser must come from that origin. The session cookie is HttpOnly and SameSite=Lax, with Secure enabled when Express sees HTTPS. Keep `TRUST_PROXY=0` for local HTTP. Set it to 1 only if a single trusted proxy is the sole route to the app and overwrites forwarded headers.

Users, published posts and sessions reset on server restart. The three sample posts are reseeded. Drafts stay in browser storage. Accounts and posts from Module 01's browser-only demo are not imported. Blog editing and deletion are deferred.
