# FPL Z

An independent Fantasy Premier League companion that answers one question: should you make the transfer, wait for team news, or save it? It compares every legal transfer with keeping your own 15, after points costs, and shows the arithmetic.

It never logs in to FPL, never asks for a password and never makes a transfer.

## Run it

You need Node.js 20 or newer.

    npm install
    npm run build
    npm start

Open http://localhost:3000. If live FPL data cannot be reached, the app says so and offers a demo with invented players (`/?mode=demo`).

## Screens

One promise: know your best move before every deadline. Three tabs, with everything else one tap deeper.

| Screen | What it does |
| --- | --- |
| First visit | Paste your FPL team link |
| My team | Your team exactly as picked, with coloured fixtures. One button opens the suggestions: transfer, captain and lineup, each with a reason. Team analysis and settings sit below |
| Players | Check your player: search anyone for a full file built from FPL data. Rank by any main figure over a period you pick. Compare up to three. Every FPL stat, with a CSV, is one tap away |
| Plan | Transfers and chips over the next 1, 3 or 5 gameweeks, and every club's fixtures from easiest to hardest. The club table is one tap away |
| Menu | Team settings, every FPL stat, club table, track record |

`docs/SIMULATED_REVIEW.md` holds a simulated review by 100 invented managers. It is not customer evidence.

## Check it

    npm run check          # lint, types, unit tests, original starter tests, build
    npx playwright install chromium
    npm run test:e2e       # browser tests on desktop and phone sizes, after a build
    npm run backtest       # downloads past seasons to .data/ and repeats the forecast test

## Test page

`npx tsx scripts/preview.ts <folder>` packages the running app as a static page with a saved copy of FPL data, for trying it without a server. That page cannot reach FPL, so a team is loaded by pasting the text of FPL's public picks page.

## Optional extras

Copy `.env.example` to `.env.local`. Nothing in it is required.

- **European and cup minutes**: an API-Football v3 key in `API_FOOTBALL_KEY`.
- **Price and transfer history**: a PostgreSQL address in `DATABASE_URL`, then `npm run db:migrate`, then `npm run snapshot` every hour while the app runs. Read FPL's terms first; the script refuses to save until you set `SNAPSHOT_RETENTION_PERMITTED=true`. These two scripts read ordinary environment variables, not `.env.local`.
- **Health check**: `/api/health`.

## Where things are

- `src/lib`: rules, forecast model, lineups, transfer search, planner, simulator. No network or clock, so all of it is unit tested.
- `src/server`: FPL, European and database access. Keys stay here.
- `src/components`, `src/app/tokens.css`: the screens, and every colour, font and timing.
- `scripts`: training, backtest, migrations, snapshots, and a rehearsal server that replays real archived data.
- `starter`: the original Python and JavaScript prototype, still working. See its own README. `Claude_FPL_Prompt.md` moved to `docs/SPEC.md`.

[DEVLOG.md](DEVLOG.md) has the audit and progress, [DECISIONS.md](DECISIONS.md) the choices and assumptions, [ROADMAP.md](ROADMAP.md) what is next, [HANDOFF.md](HANDOFF.md) the current state.
