# Lead Desk – Mini CRM

React (Vite) + Node/Express + MongoDB. Captures leads from website contact forms and lets an admin track status, notes and follow-ups.

## Features
- Lead list with name, email, source, status; search and status filter
- Status: new / contacted / converted (inline change)
- Notes and dated follow-ups per lead (mark done, overdue highlight)
- Dashboard counts, including follow-ups due
- JWT admin login (bcrypt hashed password, rate-limited login)
- Public endpoint `POST /api/leads/public` for website forms (rate-limited)

## Run locally
Requires Node 18+ and MongoDB (local, or a free MongoDB Atlas URI).

```bash
npm run install:all
cp server/.env.example server/.env     # Windows: copy server\.env.example server\.env
# edit server/.env: set MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev:server        # terminal 1 -> http://localhost:5000
npm run dev:client        # terminal 2 -> http://localhost:5173
```
The admin account is created automatically on first server start from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Test the website form
Open `website-form-example/contact.html` in a browser and submit. The lead appears in the dashboard.
Or: `curl -X POST localhost:5000/api/leads/public -H "Content-Type: application/json" -d '{"name":"Asha","email":"asha@x.com","message":"Hi"}'`

## API
| Method | Path | Auth |
|---|---|---|
| POST | /api/auth/login | no |
| POST | /api/leads/public | no |
| GET | /api/leads?status=&q= | yes |
| GET | /api/leads/stats | yes |
| POST | /api/leads | yes |
| GET/PATCH/DELETE | /api/leads/:id | yes |
| POST/DELETE | /api/leads/:id/notes[/:noteId] | yes |
| POST/PATCH/DELETE | /api/leads/:id/followups[/:fid] | yes |

## Deploy (single service, e.g. Render)
1. Push to GitHub. Create a MongoDB Atlas cluster and copy its connection string.
2. On Render: New Web Service from the repo.
   - Build command: `npm run install:all && npm run build`
   - Start command: `npm start`
   - Env vars: `MONGO_URI`, `JWT_SECRET` (long random), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PUBLIC_FORM_ORIGINS` (your website's origin, e.g. `https://yoursite.com`)
3. Express serves the built React app and the API from the same URL. Update `CRM_URL` in your website form.

## Push to GitHub
```bash
git init && git add . && git commit -m "Mini CRM"
git branch -M main && git remote add origin <your-repo-url> && git push -u origin main
```
`.env` is git-ignored, so secrets are never committed.
