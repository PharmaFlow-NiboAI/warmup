# To-do

[![CI](https://github.com/PharmaFlow-NiboAI/warmup/actions/workflows/ci.yml/badge.svg)](https://github.com/PharmaFlow-NiboAI/warmup/actions/workflows/ci.yml)

A to-do list web app with user accounts. Built by team PharmaFlow for the ATF AI Challenge warmup.

**Live demo:** https://warmup-fawn.vercel.app

**Demo account:** `judges@pharmaflow.test` / `!password!` (sample data only: a list with both done and open items)

## Features

- **Accounts:** sign up with email and password, log in and log out. Sessions last 30 days and survive page refreshes.
- **Clear errors:** for empty fields, wrong details and an email that's already registered.
- **Private by default:** signed-out visitors are sent to the login page, and each user only ever sees their own lists and items.
- **Lists:** create, rename and delete (with a confirmation step). Each list shows how many items are still open.
- **Items:** add, edit, mark as done or not done, and delete. Done items are struck through and moved to the bottom.
- **Filtering:** view all, open or done items, and clear all completed items in one go.
- **Dark mode:** follows the device setting, with a toggle to switch.
- **Works everywhere:** data is stored on the server, so the same lists appear on any browser or device. The layout works on phones and desktops.

## Tech stack

| Part           | Choice                                                                                                                                                               |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework      | [Next.js](https://nextjs.org) 16 (App Router) with TypeScript. Pages and the JSON API live in one app                                                                 |
| Database       | PostgreSQL on [Neon](https://neon.com). Local development and tests use [PGlite](https://pglite.dev), Postgres compiled to WebAssembly                                 |
| Authentication | Built in: scrypt password hashing and database-backed sessions                                                                                                       |
| Validation     | [zod](https://zod.dev) on every API input                                                                                                                             |
| Hosting        | [Vercel](https://vercel.com), with a preview deployment for every pull request                                                                                        |
| Testing and CI | [Vitest](https://vitest.dev); GitHub Actions runs lint, type checks, tests and a production build, plus a [gitleaks](https://github.com/gitleaks/gitleaks) secret scan |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 22.13 or newer (24 LTS recommended)
- [Git](https://git-scm.com)

### Run it locally

```bash
git clone https://github.com/PharmaFlow-NiboAI/warmup.git
cd warmup
npm ci
npm run dev
```

Open http://localhost:3000 and create an account.

No database setup is needed. When `DATABASE_URL` isn't set, the app stores data in a local `.pglite` folder and creates its tables on first start. Delete that folder to start again from empty.

### Use your own Postgres (optional)

Copy `.env.example` to `.env.local`, set `DATABASE_URL`, then run:

```bash
npm run db:migrate
npm run dev
```

### Environment variables

| Variable                          | Needed for          | Description                                                       |
| --------------------------------- | ------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`                  | Production          | Postgres connection string. If unset locally, the app uses PGlite |
| `PGLITE_DIR`                    | Optional            | Folder for the local database (default `.pglite`)               |
| `SEED_EMAIL`, `SEED_PASSWORD` | `npm run db:seed` | Login details for the demo account the seed script creates        |

### Scripts

| Command                               | What it does                                                                           |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`                       | Start the development server with live reload                                          |
| `npm test`                          | Run the test suite                                                                     |
| `npm run lint`                      | Check code style                                                                       |
| `npm run typecheck`                 | Check types                                                                            |
| `npm run build`, then `npm start` | Build and run the production version                                                   |
| `npm run db:migrate`                | Apply database migrations (automatic for the local database)                           |
| `npm run db:seed`                   | Create the demo account with sample lists (needs `SEED_EMAIL` and `SEED_PASSWORD`) |

## Project structure

```
src/
  app/
    api/auth/            sign-up, login, logout, current user
    api/lists/           lists, and the items inside a list
    api/items/[itemId]   edit or delete a single item
    login/, signup/      authentication pages
    lists/               a user's lists, and a single list's items
  components/            shared UI (auth form, header, logout button)
  db/                    database connection and migrations
  lib/                   sessions, passwords, validation, API helpers, data queries
  proxy.ts               redirects visitors without a session to /login
tests/                   API tests, including data isolation between users
scripts/                 migrate and seed
```

## API

Every route takes and returns JSON. All routes except sign-up and login need a logged-in session.

| Method     | Path                                   | Body                    | Response                                                             |
| ---------- | -------------------------------------- | ----------------------- | -------------------------------------------------------------------- |
| `POST`   | `/api/auth/signup`                   | `{ email, password }` | `201 { user }` and a session cookie. `409` if the email is taken |
| `POST`   | `/api/auth/login`                    | `{ email, password }` | `200 { user }` and a session cookie. `401` for wrong details, `429` after too many failed attempts |
| `POST`   | `/api/auth/logout`                   | none                    | `204`, session ended                                               |
| `GET`    | `/api/auth/me`                       | none                    | `200 { user }`, or `401`                                         |
| `GET`    | `/api/lists`                         | none                    | `{ lists: [{ id, name, openCount, totalCount, createdAt }] }`      |
| `POST`   | `/api/lists`                         | `{ name }`            | `201 { list }`                                                     |
| `PATCH`  | `/api/lists/:listId`                 | `{ name }`            | `{ list }`                                                         |
| `DELETE` | `/api/lists/:listId`                 | none                    | `204`. The list's items are deleted too                            |
| `GET`    | `/api/lists/:listId/items`           | none                    | `{ items: [{ id, text, done }] }`, open items first                |
| `POST`   | `/api/lists/:listId/items`           | `{ text }`            | `201 { item }`                                                     |
| `PATCH`  | `/api/items/:itemId`                 | `{ text?, done? }`    | `{ item }`                                                         |
| `DELETE` | `/api/items/:itemId`                 | none                    | `204`                                                              |
| `DELETE` | `/api/lists/:listId/items/completed` | none                    | `204`. Deletes completed items in the list                         |

Errors share one shape:

```json
{ "error": { "message": "Enter your email", "fields": { "email": "Enter your email" } } }
```

A list or item that belongs to someone else returns `404`, exactly as if it didn't exist.

## Security

- **Passwords** are hashed with scrypt and a unique salt, and are never stored or logged as typed. Failed logins return the same message, and take about the same time, whether or not the email is registered.
- **Sessions** use a random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Only a SHA-256 hash of the token is stored, and logging out deletes the session.
- **Data isolation:** every query is scoped to the logged-in user, and items are checked through the list they belong to. Changing an id in a URL or API call can't reach another user's data. `tests/isolation.test.ts` covers this.
- **Cross-site request forgery:** requests that change data must be JSON with a matching `Origin` header, on top of the `SameSite` cookie.
- **Input and SQL:** all input is validated on the server, and every query uses parameters.
- **Login limit:** after 5 failed attempts for the same email from the same IP address, logins are blocked for 15 minutes (with a `Retry-After` header).
- **Safe redirects:** the page a user returns to after logging in must be on this site.
- **Headers:** HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a strict referrer policy and a partial Content Security Policy.
- **Secrets** are kept out of the repository. Environment files are git-ignored, configuration lives in the hosting provider, and gitleaks scans every pull request and every push to `main`.

## Testing

```bash
npm test
```

Each test file runs against its own in-memory Postgres (PGlite) with the real migrations, so tests need no setup and never touch a real database. The suite covers password hashing, sign-up and login errors, duplicate accounts, logout, expired and forged sessions, cross-site requests, the login limit, safe redirects, and users being unable to see each other's data.

## Deployment

The app runs on any platform that supports Next.js. To deploy your own copy on Vercel and Neon:

1. Create a project on [Neon](https://neon.com) and copy its pooled connection string.
2. Import the repository into [Vercel](https://vercel.com). On Vercel's free plan, a repository owned by a GitHub organisation must be public.
3. In the Vercel project settings:
   - Set the **Build Command** to `npm run db:migrate && npm run build`, so migrations run before each deploy.
   - Add `DATABASE_URL` as an environment variable for Production and Preview.
   - Set the **Function Region** to match the database. Ours are both in London (`lhr1`).
4. Deploy.

To create a demo account on a deployed database, run the seed script from your own machine. Pass the values for this one command only, rather than saving them in a file:

```bash
DATABASE_URL='<connection string>' SEED_EMAIL='demo@example.com' SEED_PASSWORD='<password>' npm run db:seed
```

## Known issues

- The login limit is kept in memory, so it applies per server instance and resets when the app redeploys.
- No password reset.
- The Content Security Policy doesn't restrict scripts yet.

## Team

PharmaFlow: Kieran McKend, Daniel Yu, Stephen Adu Kwarteng, Bilikis Sabitu
