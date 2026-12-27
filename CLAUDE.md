# Vacation Management App

Home assignment for a Full Stack Engineer role. The author must be able to explain every file and make a live change in a 45-minute interview, so prefer simple, readable code over clever code.

## How to work with me
- Work on ONE phase at a time (see Phases). Stop at the end of each phase and wait.
- Before coding a phase, list the files you will create or change and why.
- After each phase: run the tests, tell me what passed or failed, explain the main decisions in simple English, and suggest a commit message. I commit myself.
- Do not add libraries or features that are not in this file without asking.
- If you are unsure how `commoneventframework` behaves, read its source in `node_modules/commoneventframework/src`. Do not guess.
- When I correct you or reject your approach, add a line to `AI_NOTES.md` (what you proposed, what was wrong, what we did). Only record things that really happened.

## Hard constraints from the assignment
- Frontend: Vue 3, Vue Router, Pinia, Axios, shadcn-vue, Tailwind CSS.
- Backend: Node.js with the npm package `commoneventframework` (CEF). NO Express.
- Database: PostgreSQL with TypeORM.
- NO Docker. NO Command pattern: no Command classes, command handlers, command bus or CQRS.
- `/backend` and `/frontend` each have their own package.json and start on their own.

## Architecture
Browser -> Vue app -> Axios -> Vite dev proxy (`/api`) -> CEF local server -> request pipeline -> handler -> service -> repository (TypeORM) -> PostgreSQL

The service calls pure rule functions before saving, and publishes a domain event after the transaction commits.

```
backend/src/
  index.ts        entry point: load .env, run the request pipeline, map errors, start the local server
  root.yaml       routes (OpenAPI + x-handler + x-inputParser)
  generated/      created by cef-gen-handlers, never edited by hand
  handlers/       thin: read input, call a service, return a result
  services/       use cases: load data, check rules, save in a transaction, publish an event
  rules/          business rules as pure functions: no HTTP, no database, no reading the clock
  repositories/   thin wrappers for real queries only (overlap, calendar range, filtered list)
  events/         small typed publisher and its subscribers
  entities/       TypeORM entities
  migrations/     schema and constraints
  auth/           request pipeline (CSRF, login, role, run the handler), cookies, JWT, password hashing
  config/         settings from the environment, and "today"
  errors/         AppError with status and code
  seeds/          demo users and requests
backend/test/     unit and integration tests
frontend/src/
  api/            one Axios instance and typed API functions
  stores/         Pinia stores
  router/         routes and guards
  pages/          Login, MyRequests, Review, Calendar
  components/     shared components; ui/ holds shadcn-vue
  composables/    state shared between pages
  lib/            small pure helpers (dates, calendar, form checks)
```

## Domain events
- Do not confuse these with CEF. CEF turns AWS events (HTTP, SQS, S3) into one CommonEvent and routes it to a handler. Domain events are our own design choice inside the services.
- Do not write our own HTTP server or router. CEF does that job.
- Events describe something that already happened: `RequestCreated`, `RequestApproved`, `RequestRejected`. They are facts, not commands.
- Publish only after the transaction commits. Await the subscribers, because Lambda can freeze the process once the response is returned. A failed subscriber is logged and does not fail the request.
- Notifications are created by a subscriber.
- History is NOT created by a subscriber. The service writes it in the same transaction as the change, so an approval can never exist without its history row.

## CEF facts (checked against version 1.0.21)
- Pin the exact version: `"commoneventframework": "1.0.21"`.
- Routes live in `src/root.yaml`. Path params use `:id`, not `{id}`.
- After changing routes run `cef-gen-handlers`; `cef-build` also does it.
- `cef-build` bundles to `dist/index.js`. Start locally with `node dist/index.js --local` (port 8888).
- An input parser that returns a `Response` stops the request. Use this for 400 errors.
- Allowed CORS methods are OPTIONS, GET, POST, PUT, DELETE. Do not use PATCH.
- The framework adds built-in routes that need no login: `/doc`, `/doc/spec`, `/context`, `/dependencies`, `/info`, `/parameter-store/flush`, `/parameter-store/reload`. Our request pipeline authenticates BEFORE running any handler. `/doc` and `/doc/spec` need a login; the other built-ins answer 404. The public routes are `POST /auth/login` and `POST /auth/logout`.
- Access is denied by default: every route in `root.yaml` must be listed in `routeAccess` (`auth/requestPipeline.ts`).
- The generated entry point returns raw errors with status 500. Replace this: map AppError to its status, log unknown errors, and return a generic message.
- The bundler does not emit decorator metadata. Every TypeORM column needs an explicit type, for example `@Column({ type: "varchar" })`. `@Column()` alone crashes at startup.
- Create one TypeORM DataSource and reuse it between calls, as a warm Lambda would.

## Authentication
The JWT is stored in an HttpOnly cookie, not in localStorage, so a script injected into the page cannot read it. The cost is that we need CSRF protection.
- Cookie: HttpOnly; Secure; SameSite=Strict; Path=/, same lifetime as the JWT. Secure is controlled by COOKIE_SECURE: true by default, false only for local HTTP.
- Never return the token in a response body or store it in the frontend.
- CSRF: every POST, PUT and DELETE, including login, needs the header X-Requested-With: XMLHttpRequest. Otherwise 403. Axios does NOT send it by default; `frontend/src/api/client.ts` sets it.
- On the CEF local server event.cookies is empty. Read cookies in one helper: event.cookies if it has values, otherwise parse event.headers.cookie.
- The CEF local server does not URL-decode query values. Decode them in the input parser.
- The app calls GET /auth/me on page load. On 401 it goes to login.
- Logout clears the cookie. The JWT stays valid until it expires, so keep it short (known limitation).

## Data model
- `users`: id, name, email (unique), password_hash, role (REQUESTER | VALIDATOR), annual_allowance, created_at, updated_at
- `vacation_requests`: id, user_id, start_date (date), end_date (date), reason (nullable), status (PENDING | APPROVED | REJECTED | CANCELLED), decision_comment, decided_by, decided_at, created_at, updated_at
- `request_history`: id, request_id, actor_id, action, details (jsonb), created_at
- `notifications`: id, user_id, request_id, message, read_at, created_at

Dates are plain `YYYY-MM-DD` strings everywhere. Do not convert them to JavaScript Date with a timezone. "Today" is calculated in one helper, using the `APP_TIMEZONE` setting.

Use migrations, never `synchronize: true`. Database constraints back up the service:
- CHECK `end_date >= start_date`
- An exclusion constraint on `user_id` and `daterange(start_date, end_date, '[]')` for PENDING and APPROVED rows (needs the `btree_gist` extension). It stops two simultaneous requests from creating an overlap.

## Settings
Read from `backend/.env` (the backend must start from `/backend`). See `backend/.env.example`.

| Name | Required | Meaning |
|---|---|---|
| DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME | yes | PostgreSQL connection; the password cannot be empty |
| TEST_DB_NAME | tests | must end with `_test` |
| APP_TIMEZONE | yes | decides what "today" is |
| JWT_SECRET | yes | at least 32 characters |
| JWT_EXPIRES_IN_SECONDS | yes | lifetime of the JWT and the cookie |
| COOKIE_SECURE | no, default true | false only for local HTTP |
| TEAM_MAX_AWAY | no, default 2 | warn when this many teammates are already away |
| WEEKEND_DAYS | no, default FRI,SAT | days not counted in the balance |

## Business rules
1. End date is on or after start date. A one-day vacation is allowed.
2. No overlapping requests for the same user. PENDING and APPROVED block; REJECTED and CANCELLED do not.
3. Start date cannot be in the past. Today is allowed.
4. Only the owner can edit or cancel, and only while PENDING.
5. A rejection needs a non-empty comment.
6. Only validators approve or reject, and only PENDING requests.
7. A vacation is at most 366 days long, and its end date is at most two years after today. Check this before any day-by-day loop: create, edit, `/capacity` and `/balance/cost`. The calendar keeps its own 62-day limit.

Approve and reject must update with `WHERE status = 'PENDING'`, so two validators cannot both decide the same request. They also send the `startDate` and `endDate` the validator saw, and the same update matches them (409 `REQUEST_CHANGED` if the owner edited the dates).

Status codes: 400 invalid input, 401 not logged in, 403 wrong role or not the owner, 404 not found, 409 overlap, no longer pending, or dates changed.

## API
| Method | Path | Who |
|---|---|---|
| POST | /auth/login | public |
| POST | /auth/logout | public |
| GET | /auth/me | any user |
| GET | /requests/mine | requester |
| POST | /requests | requester |
| PUT | /requests/:id | owner |
| POST | /requests/:id/cancel | owner |
| GET | /requests?status=&userId=&page=&pageSize= | validator |
| POST | /requests/:id/approve | validator |
| POST | /requests/:id/reject | validator |
| GET | /requests/:id/history | owner or validator |
| GET | /requests/:id/ics | owner or validator |
| GET | /requests/:id/capacity | validator |
| GET | /requests/:id/balance | validator |
| GET | /capacity?from=&to=&requestId= | requester |
| GET | /balance | requester |
| GET | /balance/cost?from=&to=&requestId= | requester |
| GET | /users | validator |
| GET | /calendar?from=&to= | any user |
| GET | /notifications | any user (own only) |
| POST | /notifications/:id/read | any user (own only) |
| POST | /notifications/read-all | any user (own only) |
| GET | /doc, /doc/spec | any user |

The calendar endpoint returns every PENDING or APPROVED request that touches the range, including ones that start before it or end after it. It does not return the private reason to other requesters. The range can be at most 62 days.

## Our five extra features
1. **Team capacity warning**: shows how many teammates are away on the chosen dates, warns when the limit is reached, and suggests nearby dates with fewer people away.
2. **Vacation balance**: allowance, used, pending and remaining working days per year. Working days follow a `WEEKEND_DAYS` setting. Public holidays are not counted (known limitation).
3. **Request history**: a timeline of who did what and when. Written in the same transaction as the change.
4. **In-app notifications**: the requester is told about a decision, validators about a new request. Created by domain event subscribers.
5. **Calendar export (.ics)**: download an approved vacation for Google Calendar or Outlook. The end date is exclusive in the file format, so add one day.

## UI
Status colors: green for approved, orange for pending, red for rejected. Always show the status as text or an icon too, not color alone. Rejected requests never appear in the calendar.

## Tests
- Vitest. Every business rule has tests for the allowed case and the refused case. Rules in `rules/` are tested without a server or database; "today" is passed in as a parameter.
- Integration tests call the exported CEF `handler` with a real PostgreSQL test database.
- Also cover: no token, wrong role, two overlapping requests at the same time, two validators deciding at the same time, a vacation that crosses a month boundary.

## Phases
1. Backend skeleton: CEF, config, TypeORM connection, migrations, seed (3 requesters, 1 validator).
2. Login, JWT, roles, error handling, and their tests.
3. Requests and business rules, and their tests.
4. Validator list with filters and pagination, approve and reject, calendar endpoint, and tests.
5. Frontend skeleton: Vite proxy, login, router guards, Axios, layout.
6. Requester and validator pages.
7. Calendar: month view, navigation, today, details, approve and reject. Week view last.
8. The five extra features, one commit each.
9. README and a full run from a clean clone.

## Quality bar
Code
- TypeScript strict in both projects. No `any` unless a comment explains why.
- Dependencies go one way: handlers -> services -> rules and repositories. Rules import nothing from the other layers. Handlers never touch TypeORM.
- One clear responsibility per file. Names explain the code; comments explain why, not what.
- No dead code, no copy-paste, no abstraction that is used only once without a reason.
- ESLint, Prettier and `tsc --noEmit` pass before a step is done.

Tests must be able to fail
- Write the test from the rule in this file, not from the code.
- Check exact results: status code, error code and the row in the database. "It did not throw" is not enough.
- Test the edges: same day, today, yesterday, adjacent vacations, one shared day, month boundary.
- Do not mock the thing being tested. Integration tests use the real test database.
- Never weaken, skip or delete a test to make it pass. Fix the code, or tell me the test is wrong.
- After writing tests for a rule, break the rule on purpose, confirm the right test fails, then restore it. Show both outputs in the report.
- Tests refuse to run if the database name does not end with `_test`.
