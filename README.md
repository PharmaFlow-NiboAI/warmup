# To-do

A simple to-do list web app with user accounts, built by team PharmaFlow for the ATF AI Challenge warmup.

- **Live app:** https://REPLACE-ME.vercel.app
- **Test account:** email `REPLACE-ME`, password `REPLACE-ME` (demo data only: one list with done and open items)

## What we built

| Area     | Features                                                                                                                                 | Status      |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Accounts | Sign up, log in, log out, session kept across refreshes for 30 days, clear errors for empty fields, wrong details and duplicate accounts | Done        |
| Access   | Signed-out visitors are sent to the login page and can't reach any list data                                                             | Done        |
| Lists    | See your lists with open-item counts                                                                                                     | Done        |
| Lists    | Create, rename, delete with a confirmation step                                                                                          | In progress |
| Items    | Add, edit, mark done and not done, delete; done items struck through and moved to the bottom                                             | In progress |

Everything is stored in Postgres on the server, so the same lists show up in any browser or device.

## Stack and hosting

- **App:** [Next.js](https://nextjs.org) 16 (App Router, TypeScript). Pages and the JSON API live in one app.
- **Database:** Postgres on [Neon](https://neon.com) (free plan). Locally and in tests we use [PGlite](https://pglite.dev), Postgres compiled to WebAssembly, so there's nothing to install.
- **Login:** our own email and password login. Passwords are hashed with scrypt; sessions are stored in the database.
- **Hosting:** [Vercel](https://vercel.com). HTTPS everywhere, a production deploy on every merge to `main` and a preview link for every pull request.
- **Checks:** GitHub Actions runs lint, type checks, tests and a production build on every push and pull request, plus a gitleaks secret scan.

## Run it locally

You need [Node.js](https://nodejs.org) 20.9 or newer (22 recommended) and git.

```bash
git clone https://github.com/PharmaFlow-NiboAI/REPLACE-ME.git
cd REPLACE-ME
npm ci
npm run dev
```

Open http://localhost:3000 and sign up. With no `DATABASE_URL` set, the app creates a local database in the `.pglite` folder and sets up its tables on first start. Delete that folder to start again from empty.

To use a real Postgres database instead, copy `.env.example` to `.env.local`, set `DATABASE_URL`, then run `npm run db:migrate` before `npm run dev`.

| Command                                              | What it does                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`                                      | Start the app with live reload                                                        |
| `npm test`                                         | Run the tests (each test file gets its own in-memory database)                        |
| `npm run lint` / `npm run typecheck`             | Check code style and types                                                            |
| `npm run build` then `npm start`                 | Production build, as on Vercel                                                        |
| `npm run db:migrate`                               | Apply database changes (needed for a real Postgres; automatic for the local database) |
| `SEED_EMAIL=... SEED_PASSWORD=... npm run db:seed` | Create the test account with demo lists                                               |

## Structure

```
src/
  app/                   pages and API routes (Next.js App Router)
    api/auth/...         sign-up, login, logout, current user
    api/lists/...        lists, and the items inside a list
    api/items/[itemId]   edit or delete one item
    login, signup        auth pages
    lists                the user's lists, and one list's items
  components/            UI pieces (auth form, header, ...)
  db/                    database connection and migrations
  lib/                   sessions, passwords, input checks, API helpers, data queries
  proxy.ts               sends visitors without a session to /login
tests/                   API tests, including the "users can't see each other's data" tests
scripts/                 migrate and seed
```

### API

All routes take and return JSON and need a logged-in session except sign-up and login. Errors always look like `{ "error": { "message": "...", "fields": { "email": "..." } } }`.

| Method and path                   | Body                    | Result                                                             |
| --------------------------------- | ----------------------- | ------------------------------------------------------------------ |
| `POST /api/auth/signup`         | `{ email, password }` | `201 { user }` and session cookie; `409` if the email is taken |
| `POST /api/auth/login`          | `{ email, password }` | `200 { user }` and session cookie; `401` for wrong details     |
| `POST /api/auth/logout`         | none                    | `204`, session deleted                                           |
| `GET /api/auth/me`              | none                    | `200 { user }` or `401`                                        |
| `GET /api/lists`                | none                    | `{ lists: [{ id, name, openCount, totalCount, createdAt }] }`    |
| `POST /api/lists`               | `{ name }`            | `201 { list }`                                                   |
| `PATCH /api/lists/:listId`      | `{ name }`            | `{ list }`                                                       |
| `DELETE /api/lists/:listId`     | none                    | `204` (its items go too)                                         |
| `GET /api/lists/:listId/items`  | none                    | `{ items: [{ id, text, done }] }`, open items first              |
| `POST /api/lists/:listId/items` | `{ text }`            | `201 { item }`                                                   |
| `PATCH /api/items/:itemId`      | `{ text?, done? }`    | `{ item }`                                                       |
| `DELETE /api/items/:itemId`     | none                    | `204`                                                            |

Asking for a list or item that isn't yours gets `404`, exactly as if it didn't exist.

## Security

- **Passwords** are never stored as typed: each is hashed with scrypt and its own random salt. Failed logins give the same message and take about the same time whether or not the email exists.
- **Sessions** use a random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. The database stores only a SHA-256 hash of the token, and logging out deletes it.
- **Each user only sees their own data.** Every query includes the logged-in user's id, and items are checked through the list they belong to. Ids typed into URLs or API calls can't reach anyone else's lists. Tests in `tests/isolation.test.ts` check this.
- **Forged requests** from other websites are rejected: changes need JSON and a matching `Origin` header, on top of the `SameSite` cookie.
- **Input** is checked on the server with zod, and all SQL uses parameters.
- **Headers:** HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy.
- **Secrets** stay out of git: `.env*` files are ignored, the database URL lives in Vercel's environment variables, and gitleaks scans every push.

## Deploying (Vercel and Neon)

Done once by the account owner; after that, merging to `main` deploys.

1. **Neon:** create a project in the region closest to our users. Copy the pooled connection string for the `main` branch, then create a second branch called `preview` and copy its pooled connection string too.
2. **Vercel:** Add New -> Project -> import this repo (allow Vercel's GitHub app on the `PharmaFlow-NiboAI` organisation for this repository only). The repo must be public: Vercel's free plan can't deploy private repositories owned by an organisation.
3. In the project settings:
   - **Build Command:** `npm run db:migrate && npm run build`, so database changes apply before each deploy.
   - **Environment variables:** `DATABASE_URL` = the `main` branch string for **Production**, and the `preview` branch string for **Preview**.
   - **Functions region:** the one closest to the Neon region.
4. Deploy, then create the test account against production from your own machine (don't save the values in a file):
   ```bash
   DATABASE_URL='<production string>' SEED_EMAIL='...' SEED_PASSWORD='...' npm run db:seed
   ```

## Working on it

- Branch from `main`, open a pull request, and get one review from someone else before merging. CI and the secret scan must pass.
- Check your change on the pull request's Vercel preview link, on a phone-sized screen too.
- Run `pre-commit install` once after cloning to scan for secrets before each commit (needs [pre-commit](https://pre-commit.com)).
- Never commit `.env.local`, passwords, connection strings or API keys.

## Known issues

- No limit on repeated login attempts yet.
- No password reset.
- No Content Security Policy header yet.

## Team

PharmaFlow: Kieran McKend, Daniel Yu, Stephen Adu Kwarteng, Bilikis Sabitu.
