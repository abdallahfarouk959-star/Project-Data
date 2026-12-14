# CLUTCHGRID · Esports Tournament Command

A three-tier esports tournament operations and analytics application built for the Database Systems defense project. The React command center talks to a TypeScript Express API, which reads and writes to Microsoft SQL Server.

## Requirements

- Node.js 22 or newer and npm.
- Microsoft SQL Server and the `EsportsTournamentDB_Reviewed` database.
- For Windows authentication, a SQL Server ODBC driver (ODBC Driver 17 is the default) and a Windows account with database access.

The reviewed SQL seed and ER diagrams are bundled under `client/public/assets`, so the application does not need the original `reference/` directory at runtime.

## Setup and run

Install each workspace's dependencies:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

Configure `server/.env` from `server/.env.example`. Windows authentication is enabled by default for `localhost`. For SQL authentication, set `DB_AUTH=sql`, `DB_USER`, and `DB_PASSWORD`. Change `DB_SERVER`, `DB_PORT`, or `DB_ODBC_DRIVER` for your local SQL Server installation as needed.

Start the API and Vite development server together from the project root:

```powershell
npm run dev
```

Open `http://127.0.0.1:5173`. The frontend proxies `/api` to the Express server on port 5000. For separate processes, use `npm run dev --prefix server` and `npm run dev --prefix client`.

Build both tiers from the root, or build either tier independently:

```powershell
npm run build
npm run build --prefix server
npm run build --prefix client
```

## Database and reset

`GET /api/system/health` reports the SQL Server connection, database name, and live counts for the 12 tables. The reset control requires the exact confirmation phrase `RESET EsportsTournamentDB_Reviewed`; it then calls `POST /api/system/reset-db` to run the bundled seed script. Reset drops and recreates that database. Leave `ALLOW_DB_RESET=true` only while the defense reset control is needed.

Set `ADMIN_API_TOKEN` on the server to require a bearer token for write requests and live query execution. Enter the same token in the reset dialog; the client stores it locally for the active browser. Production mode requires a token with at least 32 characters. Restrict `CLIENT_ORIGIN` to the frontend origin.

## Backend API

- `GET /api`, `GET /api/system/health`, `POST /api/system/reset-db`
- `GET /api/dashboard`, `GET /api/analytics/standings`, `GET /api/analytics/quality`
- `GET /api/queries`, `GET /api/queries/:id`, `POST /api/queries/:id/run`
- CRUD collections: `/api/games`, `/teams`, `/referees`, `/sponsors`, `/players`, `/tournaments`, `/matches`, `/prizes`, `/registrations`, `/match-teams`, `/player-stats`, and `/sponsorships`.
- Tournament and match views: `GET /api/tournaments/:id/detail`, `GET /api/matches/:id/detail`.
- Atomic match results: `POST /api/matches`, `PUT /api/matches/:id/result`, `PUT /api/matches/:id/teams`.
- Player scorecards: `PUT /api/matches/:id/stats`.

Paginated collections return `{ data, pagination }`; detail and single-record routes return `{ data }`. Composite keys are passed in their declared order. The match result API takes both participating teams and scores in one request, computes the winner, and commits the result in a SQL transaction. Player score updates are checked against the participating teams.

The 17-slide defense deck supports arrow-key navigation, Escape, fullscreen, and zoom/pan for the bundled diagrams. Dashboard, finance, standings, quality checks, and query results use live API data.
