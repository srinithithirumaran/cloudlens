# CloudLens

**A multi-cloud cost and reliability tracker.** CloudLens shows how much of your monthly cloud bill across AWS, Azure and GCP is going to waste, and which resources are close to failing.

Built with the MERN stack for the Frigga Cloud Labs Software Developer Intern assessment.

[CI workflow](.github/workflows/ci.yml)

## The problem

Teams run servers, databases and disks on several clouds. Idle machines, oversized instances and forgotten disks quietly inflate the bill, while overloaded machines threaten uptime. Finding both usually means opening three separate consoles. CloudLens puts them in one place and turns raw numbers into a short "what to fix first" list.

## Features

- **Accounts**: register and log in with JWT. Every record belongs to one user, and users can never see each other's data.
- **Resource inventory**: add, edit, delete, search and filter resources (compute, database, storage, volume, network) across AWS, Azure and GCP.
- **Recommendation engine**: rule-based checks, each with an estimated monthly saving:
  | Rule | Trigger | Suggestion |
  |---|---|---|
  | Idle | running compute/database with CPU below 10% | Stop or terminate (saves 100% of cost) |
  | Oversized | CPU below 30% and memory below 40% | Downsize (assumes about 50% saving) |
  | Overloaded | CPU above 85% | Scale up (reliability risk, no saving) |
  | Unattached volume | volume not attached | Snapshot, then delete (saves 100%) |
  | Over budget | total spend above the monthly budget | Critical alert |
- **Dashboard**: total spend, recoverable spend, spend by provider, ranked fixes, budget status.
- **Incident and deployment log**: record outages and releases, link them to a resource, resolve or delete them.
- **CSV import**: bulk-load a billing export; bad rows are reported by line number instead of failing the whole file.
- **DevOps touches**: Docker Compose for the whole stack, a `/health` endpoint, and GitHub Actions CI that runs the tests and builds the client.

## Main user workflows

1. **Create an account or log in**: authenticate with an email and password; the API issues a JWT.
2. **Manage cloud resources**: add or import resources, then search, filter, edit or delete them.
3. **Review spend and recommendations**: set a monthly budget and use the dashboard to review provider totals, potential savings and reliability warnings.
4. **Track reliability work**: log incidents or deployments, optionally link a resource, then resolve or delete the entry.

## Screenshots and demo

Screenshots are not included yet. Before submission, add genuine screenshots or a short demo link showing:

- The login or registration screen.
- A populated dashboard with cost totals and recommendations.
- Resource search/filter and add/edit functionality.
- The incident and deployment log.

Do not include credentials or personal data in screenshots.

## Tech stack

MongoDB and Mongoose, Express.js, React 18 with Vite and React Router, Node.js 20. Also: JWT, bcryptjs, express-validator, helmet, express-rate-limit, Jest, Supertest, Docker, GitHub Actions.

## Architecture

```
React (Vite)  ──/api──▶  Express API  ──▶  MongoDB
   pages                  routes (auth, resources, incidents, dashboard)
   api.js (fetch)         middleware (auth, validate, error handler)
   auth context           services (recommendations, csv)  ◀── pure logic, unit tested
                          models (User, Resource, Incident)
```

```
server/src
  config/       constants, database connection
  models/       Mongoose schemas
  middleware/   JWT auth, request validation, central error handler
  routes/       thin HTTP handlers
  services/     recommendation engine and CSV parsing (no database access)
  utils/        ApiError, asyncHandler
  seed.js       demo data
client/src
  pages/        Login, Dashboard, Resources, Incidents
  api.js        fetch wrapper with token handling and error normalising
  auth.jsx      auth context
```

Design decisions worth knowing:

- The recommendation engine is a **pure function** (`analyze(resources, budget)`), so the business rules are tested without a database.
- Routes only handle HTTP. Validation, auth and errors are middleware, so every endpoint fails in the same JSON shape: `{ "error": { "message" } }`.
- Every query includes `owner: req.user._id`, and request bodies are whitelisted, so clients cannot read others' data or set their own `owner`.

## Assessment guide

| What Frigga evaluates | Where CloudLens demonstrates it |
|---|---|
| Technical implementation (25%) | React pages, Express API routes, Mongoose models and MongoDB persistence. |
| Code quality (20%) | Separated routes, middleware, models and services; shared validation and error handling. |
| Problem solving (15%) | Cost/reliability recommendation rules and CSV import with per-row validation errors. |
| AI tool use (15%) | See [AI development experience](#ai-development-experience). Code0 activities are still required and are not claimed unless actually completed. |
| Functionality and testing (10%) | Main workflows and Jest/Supertest API tests; the CI workflow runs the backend suite and client build. |
| Repository and documentation (10%) | This README, API reference, setup steps and CI configuration. Add the genuine screenshots/demo above before submission. |
| Independent understanding (5%) | Be ready to explain the recommendation rules, user-data ownership checks, validation and error handling. |

## API

All routes except `/health`, register and login need `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness and database status |
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in |
| GET / PUT | `/api/auth/me` | Current user / set `monthlyBudget` |
| GET / POST | `/api/resources` | List (`?q=&provider=&type=`) / create |
| POST | `/api/resources/import` | Import `{ csv }` text |
| GET / PUT / DELETE | `/api/resources/:id` | Read / update / delete |
| GET / POST | `/api/incidents` | List / create |
| PATCH | `/api/incidents/:id/resolve` | Mark resolved |
| DELETE | `/api/incidents/:id` | Delete |
| GET | `/api/dashboard/summary` | Totals, savings, recommendations |

## Setup and run

Requirements: Node.js 20+, and either Docker or a local MongoDB.

### Option A: Docker

Set a fresh JWT signing secret in PowerShell, then start the services:

```powershell
$env:JWT_SECRET = node -p "require('crypto').randomBytes(32).toString('hex')"
docker compose up --build
```

Compose intentionally refuses to start the API without `JWT_SECRET`; do not use a shared or committed secret. To restart in a new terminal, set the variable again. The Docker frontend uses a same-origin proxy. If you host the frontend on a separate origin, also set `CLIENT_ORIGIN` to that exact origin before starting Compose.

Open http://localhost:8080. To load demo data:

```bash
docker compose exec server npm run seed
```

### Option B: local development

```powershell
# 1. Database only
$env:JWT_SECRET = node -p "require('crypto').randomBytes(32).toString('hex')"
docker compose up -d mongo        # or use a local mongod

# 2. API (PowerShell)
Set-Location .\server
Copy-Item .env.example .env        # edit .env and set a long random JWT_SECRET
npm ci
npm run seed                      # optional demo data
npm run dev                       # http://localhost:5000

# 3. Frontend (new PowerShell terminal, from the project root)
Set-Location .\client
npm ci
npm run dev                       # http://localhost:5173
```

### Environment configuration

The API reads its runtime variables from `server/.env`; tests read `MONGO_URI_TEST` from the test process environment:

- `PORT`: API port (defaults to `5000`).
- `MONGO_URI`: MongoDB connection string; required to start the API.
- `MONGO_DNS_SERVERS`: optional comma-separated DNS resolver IPs for `mongodb+srv` connections if the system resolver refuses SRV lookups. Leave unset normally; only configure a resolver permitted on your network.
- `JWT_SECRET`: private signing key; required to start the API and should be a long, random value.
- `CLIENT_ORIGIN`: optional exact browser origin allowed to call the API. If omitted, cross-origin browser requests are denied.
- `MONGO_URI_TEST`: optional test-only database URI. Tests default to `cloudlens_test` and erase that database before running, so never point it at production or data you need.

The React client uses a relative `/api` URL and does not require a separate environment file.

Demo login after seeding: `demo@cloudlens.dev` / `Demo@1234`.

## Testing

```powershell
$env:JWT_SECRET = node -p "require('crypto').randomBytes(32).toString('hex')"
docker compose up -d mongo
Set-Location .\server
npm ci
npm test
```

Tests use a separate `cloudlens_test` database (override with `MONGO_URI_TEST`) and cover:

- the recommendation rules and summary maths (unit tests)
- registration, login, duplicate emails, bad tokens
- resource CRUD, validation failures, malformed ids, CSV import with partial errors
- data isolation between two users
- dashboard totals, savings and budget alerts
- incident create, resolve, delete

## Known limitations

- Resource data is entered by hand or by CSV. There is no live connection to AWS, Azure or GCP billing APIs.
- Recommendation thresholds (10% idle, 85% overloaded, and so on) are fixed constants in `services/recommendations.js`, and the 50% oversized saving is an estimate.
- The CSV reader does not support quoted fields containing commas, and is limited to 500 rows.
- Resource lists are not paginated.
- Tokens are stored in `localStorage` and last 7 days. There is no refresh token or password reset.
- The React frontend has no automated tests. Its production build is checked, but browser workflows still need manual verification.

## AI development experience

### GitHub Copilot

This update was developed with GitHub Copilot, not Code0:

- **Security configuration:** Reviewed JWT and CORS settings, then removed Compose's predictable JWT secret fallback and disabled open CORS by default. Verified Compose rejects a missing `JWT_SECRET`, accepts a configured one, and the CORS regression test passes.
- **Session restoration:** Updated the login flow to preserve a token after temporary API errors and provide a retry. Independently verified the production frontend build; a browser workflow test remains to be done.
- **CSV validation:** Added rejection for invalid `attached` values and an API regression test. The test could not be run locally because MongoDB was unavailable; verify it in CI or with a local MongoDB before submission.
- **Atlas DNS diagnosis:** Confirmed the system resolver refuses SRV lookups, while an explicitly configured resolver returns all three Atlas records and TCP is reachable. Added optional DNS resolver configuration; the TLS handshake still fails while this machine's IP is not allowlisted, so MongoDB connectivity is not claimed.
- **Offline API feedback:** Replaced a generic error for non-JSON proxy failures with an actionable backend/MongoDB message. Verified it in the browser while the API was unavailable.

### Code0

Code0 was not used for the work listed above, so these GitHub Copilot activities must not be presented as Code0 activities. Before submitting, record 3–5 tasks you actually completed with Code0, including what it helped with, what you independently verified and the outcome.
