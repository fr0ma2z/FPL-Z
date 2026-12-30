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

One promise: know your best move before every deadline. The app is one football pitch that never leaves the screen, and every screen has one blue button, which is always the next thing to do.

| Screen | What it does |
| --- | --- |
| First visit | Paste your FPL team link, or look around with an example team |
| My team | Your team on the pitch exactly as picked on FPL, with its points and the substitutes in the dock. From the menu you can add a transfer you already made on FPL, because FPL hides new ones until the deadline |
| Suggestions | One decision at a time on the same pitch: the transfer, the captain, the lineup, then the finished team to copy into FPL. Players walk between the pitch and the dock as it changes. Say when you have copied it and the next advice starts from there |
| Players | Check your player: search anyone for a full file, and see at once whether he is worth a transfer in your team. Attack has a map of his shots, Defence shows when he reaches the defensive contributions that earn points, and both say where he stands in his position. Rank by any main figure over a period you pick |
| Plan | Transfers week by week over the next 1, 3 or 5 gameweeks, chips and fixtures |
| What it has learned | How many matches the forecast has learned from, when it last looked at FPL, and how far off it was in every gameweek so far |
| Club | Search a club, or tap one in a player's file, the club table or the fixtures: its next matches, a heat map of the shots it takes and faces, and who to look at |
| Menu | Team analysis and settings, fixtures, club table, every FPL stat with a CSV |

## How it learns

When someone opens the app and its copy is more than a few minutes old, the server reads the player list, the fixtures and the newest gameweeks from FPL, five files in all. Finished gameweeks are kept, so they are not asked for again. A match counts as soon as it is over. The forecast is then worked out again, and every past gameweek is replayed with only the matches before it to see how close it came. Nothing runs on a timer: FPL's terms do not allow automated collection, so nothing is read when nobody is using the app.

`docs/SIMULATED_REVIEW.md` holds a simulated review by 100 invented managers. It is not customer evidence.

## Check it

    npm run check          # lint, types, unit tests, original starter tests, build
    npx playwright install chromium
    npm run test:e2e       # browser tests on desktop and phone sizes, after a build
    npm run backtest       # downloads past seasons to .data/ and repeats the forecast test

To use a Chromium that is already installed, set `CHROMIUM_PATH` to it. One browser test puts the pitch on ten screen sizes and fails when a shirt, a name or a button covers another. Another measures the colours of the palette look and fails when a screen drifts from about 60% white, 30% gray and 10% blue.

## Optional extras

Copy `.env.example` to `.env.local`. Nothing in it is required.

- **European and cup minutes**: an API-Football v3 key in `API_FOOTBALL_KEY`.
- **Price and transfer history**: a PostgreSQL address in `DATABASE_URL`, then `npm run db:migrate`, then `npm run snapshot` every hour while the app runs. Read FPL's terms first; the script refuses to save until you set `SNAPSHOT_RETENTION_PERMITTED=true`. These two scripts read ordinary environment variables, not `.env.local`.
- **Match details**: shots, box touches, duels and running come from the open [FPL-Core-Insights](https://github.com/olbauday/FPL-Core-Insights) files, read when somebody opens Attack or Defence. Set `DETAIL_BASE_URL` to another copy, or to `off` to show FPL's own figures only.
- **Health check**: `/api/health`.

## Where things are

- `src/lib`: rules, forecast model, lineups, transfer search, planner, simulator. No network or clock, so all of it is unit tested. `answer.ts` makes the one answer every screen shows, and `replay.ts` is the forecast checking itself. `brain.ts` runs the heavy sums beside the page, so a phone stays quick. `detail.ts` places every shot, ranks a player in his position and a club among all clubs, and `heat.ts` turns shots into heat.
- `src/server`: FPL, match details, European and database access. Keys stay here.
- `src/components`, `src/app/tokens.css`: the screens, and every colour, font and timing. `pitch.tsx` is the pitch: each screen only says who stands where.
- `scripts`: training, backtest, migrations, snapshots, and a rehearsal server that replays real archived data.
- `starter`: the original Python and JavaScript prototype, still working. See its own README. `Claude_FPL_Prompt.md` moved to `docs/SPEC.md`.

[DEVLOG.md](DEVLOG.md) has the audit and progress, [DECISIONS.md](DECISIONS.md) the choices and assumptions, [ROADMAP.md](ROADMAP.md) what is next, [HANDOFF.md](HANDOFF.md) the current state.
