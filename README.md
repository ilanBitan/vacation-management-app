# Vacation Management App

Employees ask for vacation. A validator approves or rejects. Everyone sees a team
calendar.

- Frontend: Vue 3, Vue Router, Pinia, Axios, shadcn-vue, Tailwind CSS.
- Backend: Node.js with Common Event Framework (CEF). No Express.
- Database: PostgreSQL with TypeORM.

## Demo accounts

The seed creates these users. The password for all of them is `Demo1234!`.

| Role | Emails |
|---|---|
| Requester | dana@example.com, yossi@example.com, maya@example.com, amit@example.com, lior@example.com, tamar@example.com |
| Validator | noa@example.com |

The login page shows four of them. Click one to fill the form.

## Requirements

- Node 22, version 22.12 or newer (it comes with npm).
- PostgreSQL 16 or newer, running on your computer. It needs the `btree_gist`
  extension. The normal installers include it. On some Linux systems it is in a
  separate package, `postgresql-contrib`.
- Git.
- Docker is not used.

## Install and run from zero

Run the commands from the project folder. They are the same in PowerShell, bash
and zsh, except where a step says otherwise.

### 1. Get the code

```
git clone <repository-url> vacation-management-app
cd vacation-management-app
```

### 2. Create both databases

You need a PostgreSQL user with a password. One database is for the app and one
is for the tests.

**Windows** (PowerShell). Use the password you chose when you installed
PostgreSQL. Change `16` to your version.

```
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -U postgres -c "CREATE DATABASE vacation_app;"
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -U postgres -c "CREATE DATABASE vacation_app_test;"
```

**Mac** (Homebrew). The database user is your Mac user name.

```
createdb vacation_app
createdb vacation_app_test
```

**Linux**. Give the `postgres` user a password, then create the databases.

```
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'choose-a-password';"
sudo -u postgres psql -c "CREATE DATABASE vacation_app;"
sudo -u postgres psql -c "CREATE DATABASE vacation_app_test;"
```

### 3. Settings

```
cd backend
npm ci
cp .env.example .env
```

Make a secret for the login tokens:

```
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Open `backend/.env` and set:

- `DB_USER` and `DB_PASSWORD`. The password must not be empty. If your server does
  not ask for one (common on Mac), write any text.
- `JWT_SECRET`: the value you just made.
- `COOKIE_SECURE=false`. The app runs on plain HTTP on your computer. Keep `true`
  everywhere else.
- `APP_TIMEZONE`: for example `Asia/Jerusalem`. It decides what "today" is.

All settings:

| Name | Required | Meaning |
|---|---|---|
| DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME | yes | PostgreSQL connection |
| TEST_DB_NAME | for tests | must end with `_test` |
| APP_TIMEZONE | yes | the timezone for "today" |
| JWT_SECRET | yes | at least 32 characters |
| JWT_EXPIRES_IN_SECONDS | yes | how long a login lasts |
| COOKIE_SECURE | no, default true | `false` only for local HTTP |
| TEAM_MAX_AWAY | no, default 2 | warn when this many teammates are already away |
| WEEKEND_DAYS | no, default FRI,SAT | days not counted in the balance |

### 4. Create the tables and the demo data

Still in `backend`:

```
npm run migrate
npm run seed
```

The demo requests have dates around today. You can run the seed again. It resets
the demo users and does not touch requests that you created.

### 5. Start the backend

Still in `backend`:

```
npm run dev
```

It builds the code and listens on http://localhost:8888. It does not reload by
itself. Stop it and start it again after a change. Always start it from
`backend`, because `.env` is read from the current folder.

### 6. Start the frontend

In a second terminal, from the project folder:

```
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The frontend sends `/api` calls to port 8888. Port
5173 must be free.

## Tests

Backend, in `backend`:

```
npm test            # all tests; needs PostgreSQL and the test database
npm run test:unit   # the tests that need no database
```

Frontend, in `frontend`:

```
npm test            # no server and no database needed
```

In both folders you can also run `npm run lint`, `npm run typecheck` and
`npm run format:check`.

**Warning:** the backend tests empty every table in the test database. They
refuse to run if `TEST_DB_NAME` does not end with `_test`. They create the tables
themselves.

What the tests cover:

- Each business rule, both the allowed case and the refused case.
- The real CEF `handler` with a real PostgreSQL database: status codes, error
  codes and the saved rows.
- Login, cookies, CSRF, wrong role, no token, and that every route has an access
  rule.
- Two overlapping requests at the same time, and two validators deciding at the
  same time.
- A vacation that crosses a month or a year.
- The five extra features.
- Frontend: router guard, session end, form checks, calendar views, and clicking
  through dialogs.

There are no tests in a real browser.

## Architecture

```
Browser
  |
Vue app (pages -> api/ -> Axios)
  |  /api  (Vite dev proxy)
CEF local server                      port 8888
  |
request pipeline   CSRF header, login, role, input parser
  |
handler            reads input, returns a response
  |
service            use case, transaction, then domain event ----> subscriber
  |         \                                                    (notifications)
rules        repository (TypeORM)
  |                 |
pure functions   PostgreSQL
```

### Layers in `backend/src`

| Folder | Job |
|---|---|
| `root.yaml` | the list of routes |
| `auth/` | the request pipeline, cookies, CSRF, JWT, password hashing |
| `handlers/` | thin: read input, call a service, return a result |
| `services/` | load data, check rules, save, publish an event |
| `rules/` | business rules as pure functions: no HTTP, no database, no clock |
| `repositories/` | database queries |
| `events/` | the publisher and its subscriber |
| `entities/`, `migrations/` | tables and database constraints |
| `config/`, `errors/` | settings, "today", error codes |

Handlers call services. Services call rules and repositories. Rules use only other
rules and the error class. Handlers never query the database.

### How one request flows: approve

1. The browser sends `POST /api/requests/:id/approve` with the session cookie and
   the header `X-Requested-With`. The body holds the start and end date the
   validator was looking at.
2. The Vite proxy removes `/api` and sends it to port 8888.
3. `index.ts` passes the event to the request pipeline.
4. The pipeline checks the CSRF header, finds the route in `root.yaml`, reads the
   user from the cookie, checks the role, and runs the input parser.
5. The handler calls the service.
6. In one transaction, the service loads the request, checks that it is PENDING,
   updates it only if it is still PENDING with those dates, and writes a history
   row.
7. After the commit it publishes `RequestApproved`.
8. A subscriber creates the notification. The service waits for it.
9. The response goes back. An `AppError` becomes its status and code. Any other
   error is logged and becomes a general 500.

### Common Event Framework and our domain events

They are two different things.

**CEF** is the npm package `commoneventframework`. It gives us:

- a local HTTP server, so there is no Express and no server code of our own;
- one event shape for AWS events (HTTP, SQS, S3) and local requests;
- route matching from `root.yaml`, and finding the handler for a route;
- the `Response` class;
- the build (`cef-build`), which bundles to `dist/index.js`.

CEF does not do login, roles, CSRF or error mapping. We wrote those in `auth/`
and `errors/`.

**Domain events** are our own small design inside the services, in `events/`.
`RequestCreated`, `RequestApproved` and `RequestRejected` are facts about things
that are already saved. They run in the same process. There is no queue and no
retry. They are not commands, and there is no command bus.

## Business rules

| Rule | Where it is enforced |
|---|---|
| End date is on or after start date. One day is allowed. | `rules/vacationRules.ts`, database CHECK, frontend form |
| Dates must be real dates. | `rules/vacationRules.ts` |
| No overlap with your own PENDING or APPROVED requests. | service (`rules`), database exclusion constraint |
| Start date is not in the past. Today is allowed. Applies to new and edited requests. | `rules/vacationRules.ts` from the service |
| Only the owner edits or cancels, and only while PENDING. | `rules/vacationRules.ts`, `UPDATE ... WHERE status = 'PENDING'` |
| A rejection needs a comment. | `rules/vacationRules.ts`, frontend dialog |
| Only validators approve or reject. | `routeAccess` in `auth/requestPipeline.ts` |
| Only PENDING requests are decided. | service, `UPDATE ... WHERE status = 'PENDING'` |
| A decision is only for the dates the validator saw. | the same `UPDATE` also matches `start_date` and `end_date` |
| Reason and comment are at most 500 characters. | input parsers in `handlers/requests.ts` |
| Other requesters do not see your reason. | `rules/calendarRules.ts` from the calendar service |
| History is seen by the owner and validators. | `rules/vacationRules.ts` |
| A vacation is at most 366 days long, and ends at most two years from today. Also applies to the dates asked about in `/capacity` and `/balance/cost`. | `rules/vacationRules.ts` |
| The calendar range is at most 62 days. | `rules/calendarRules.ts` |

The frontend checks are only for comfort. The server decides.

Status codes: 400 invalid input, 401 not logged in, 403 wrong role, not the owner
or missing CSRF header, 404 not found, 409 overlap, no longer pending, dates
changed since they were loaded, or not approved (calendar file).

## Extra features

### 1. Team capacity warning

- **What:** shows how many teammates are away on the busiest chosen day. Pending
  and approved requests count. When the number reaches `TEAM_MAX_AWAY`, it warns
  and suggests up to 3 quieter date ranges within 14 days, with the same number
  of working days.
- **Why:** people see a clash before they ask, not after a rejection.
- **Try:** after a fresh seed, log in as maya@example.com. Click "New request".
  Choose the day 16 days from today as start and end. The validator is warned too:
  log in as noa@example.com and approve Amit's request. The dialog is titled
  "Approve anyway?" for a busy period.

### 2. Vacation balance

- **What:** allowance (20), used, pending and remaining working days per year.
  Weekend days are not counted. The request form shows what the chosen dates
  cost. Going over only warns. Before approving, the validator sees for each year
  the days the request takes, what is available without it and what is left after
  it. The dialog is titled "Approve anyway?" if that goes below zero, but never
  blocks. Other requesters cannot see the balance.
- **Why:** people know what they have left before they ask, and the validator
  knows it before deciding.
- **Try:** log in as dana@example.com. The table is at the top of "My requests".
  Open "New request" and choose some dates. As noa@example.com, click "Approve" on
  a pending request.

### 3. Request history

- **What:** a timeline of who created, edited, cancelled, approved or rejected a
  request, and when. An edit shows the old and new dates.
- **Why:** to answer "who changed this?".
- **Try:** click "History" on any request.

### 4. In-app notifications

- **What:** validators are told about a new request. The requester is told about
  a decision. The bell refreshes when you change page and once a minute. It shows
  the latest 50.
- **Why:** nobody has to check the list again and again.
- **Try:** create a request as maya@example.com. Log out, log in as
  noa@example.com and click the bell. Approve it, then log in as Maya again.

### 5. Calendar export (.ics)

- **What:** download an approved vacation for Google Calendar or Outlook. The
  owner and validators can do it. In the file the end date is exclusive, so it is
  one day after the last vacation day.
- **Why:** the vacation appears in the calendar people already use.
- **Try:** log in as dana@example.com and click "Add to calendar" on the approved
  request.

## Technical decisions

| Decision | Reason | Alternative |
|---|---|---|
| Layers (handlers, services, rules, repositories) with domain events | Rules are tested without a server or database. A new reaction to a decision is a new subscriber. | All logic in the handlers. Shorter, but hard to test. |
| JWT in an HttpOnly, SameSite=Strict cookie, plus a CSRF header | A script injected into the page cannot read the token. The cost is that CSRF protection is needed. | Token in localStorage with an `Authorization` header. No CSRF risk, but a script can steal the token. |
| A database exclusion constraint against overlaps | Two requests sent at the same moment can both pass a check in code. The database refuses the second one. | A lock per user, or a serializable transaction with retries. |
| Conditional update: `WHERE status = 'PENDING'` | Two validators cannot both decide one request. The second gets 409. | A version column, or a row lock. |
| Optimistic locking on the dates: a decision sends the dates the validator saw, and the update matches them | A validator never approves or rejects dates they did not see. They get 409 and decide again. | A pessimistic lock while the validator looks. The request could stay locked if the validator leaves. |
| History written in the same transaction; notifications by event | A decision can never exist without its history row. A lost notification is less serious and must not undo a decision. | History by event too: simpler service, but history could be missing. |
| The team limit warns and does not block | The validator knows things the app does not, such as who can cover. | Refuse the request or the approval. |
| Access denied by default | A route that is not listed in `routeAccess` does not run. A test checks that every route in `root.yaml` is listed. | A check inside each handler. One forgotten check is a hole. |
| Dates are `YYYY-MM-DD` strings | A timezone can never move a vacation by a day. The screen shows DD/MM/YYYY. | JavaScript `Date` objects. |

## Known limitations

Rules and features

- Public holidays are not counted. Only weekends are skipped.
- The whole company is one team for the capacity warning.
- The balance only warns. It never blocks a request or an approval.
- A decision cannot be undone. Nobody can cancel an approved vacation.
- A validator can still approve a pending request whose dates have passed.
- There is no screen to manage users, teams or allowances. Users come from the
  seed.
- Editing and cancelling send no notification.
- If saving a notification fails, it is logged and lost. There is no retry.
- The list of my requests has no pages.

Security

- Logout clears the cookie, but the JWT stays valid until it expires (one hour
  with the example settings).
- There is no rate limit on login.
- A login with an unknown email answers faster than one with a wrong password, so
  someone could find which emails exist.
- The demo password is public and the login page always shows demo accounts.
  Remove both before real use.
- Production needs HTTPS and `COOKIE_SECURE=true`.

Running it

- Not deployed or tested on AWS. There is no deployment setup. The frontend
  expects `/api` on the same address as the page.
- The port of the backend in the frontend proxy is fixed in
  `frontend/vite.config.ts`.
- Date inputs follow the browser language, so they may not show DD/MM/YYYY.
- "Today" on the calendar page is the browser's date. "Today" for the rules is in
  `APP_TIMEZONE`. Near midnight they can differ.
- The install steps were tried on Windows. The Mac and Linux steps were not.

`npm audit` reports problems in dependencies (checked 27/12/2026):

- Backend: 9 (1 high, 7 moderate, 1 low). They come through
  `commoneventframework` (`adm-zip`, `esbuild`, `aws-sdk`, `uuid`) and `typeorm`
  (`glob`, `minimatch`). The suggested fixes are breaking version changes, and
  the CEF version is pinned on purpose.
- Frontend: 17 (10 high, 7 moderate), mostly in development tools such as
  `shadcn-vue` and `@vue/test-utils`. Without development tools: 4 high, all from
  `stylus`, an optional tool of Vite that is not part of the browser code.

## What I found by testing by hand

I have experience in development and in test automation, so I did not trust green tests alone. I used the app as two users at the same time and looked for edge cases. The automated tests were green each time:

| What I found | What changed |
|---|---|
| On a busy day, the final Approve button did nothing. | Fixed. Component tests now click the real button. |
| An employee could change the dates while the validator was approving. She approved dates she never saw. | The approval now includes the dates she saw. The server refuses if they changed. |
| The app suggested a Friday and a Saturday as better vacation days. | Suggestions now need the same number of working days. |
| The validator could not see how many days the employee has left. | The approve dialog shows the balance before and after, one value per line. |
| Dates were shown as 2027-01-15. | All dates are shown as DD/MM/YYYY. |

**Why the request is not locked:** my first idea was to lock the request while the validator decides. But if she opens the dialog and leaves, the request stays locked. So I chose optimistic locking: the employee can still edit, and the server refuses a decision on old dates. The result is the same: nobody approves something they did not see.

## How I used AI

I chose the main design: clean layers, business rules as pure functions, and domain events for side effects. I used AI chat assistants to discuss it, write the spec (CLAUDE.md), prepare the prompts and review the code. GitHub Copilot wrote most of the backend skeleton and login. Claude Code wrote the rest. I worked in small phases: a prompt, a report, a check, and then a commit.

I also decided to keep the JWT in an HttpOnly cookie and not in localStorage, because the app holds personal data and different permissions.

I did not want tests that are green for no reason. So for the main rules, the AI broke the code on purpose and showed that the right test failed.

**Where I corrected the AI:** all tests passed, but I tested the app by hand. When I approved a request on a busy day, the dialog closed and the status stayed Pending. The dialog was closing before the approval was sent, and no test clicked the button. We fixed it and added tests that really click. I also noticed that the app suggested a Friday and a Saturday as vacation days, so now it suggests only ranges with the same number of working days.

More examples are in AI_NOTES.md.
