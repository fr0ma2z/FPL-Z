# Development log

For the project owner and ChatGPT to review. Oldest entry first, newest at the end.

## 29 December 2026: first working version

### Audit of the starter

The Python starter runs and its tests pass (6 Python tests and the planner checks). Problems found and what was done:

| Finding | Effect | Now |
| --- | --- | --- |
| Uses only FPL's one-week estimate | Cannot plan ahead or explain a number | Own fixture model with a breakdown, FPL's estimate kept as a second view |
| Squad IDs and prices are typed into a terminal | Hard to use on a phone | Import by team ID, search, saved in the browser |
| Selling prices must be looked up | Easy to get wrong | Worked out from public transfers, then confirmed by the manager |
| One outgoing player at a time | Best move can be missed | All 15 are searched together |
| Ignores autosubs, vice-captain and uncertainty | A forecast looks like a promise | 4,000 seeded simulations with both |
| No forecast was ever tested | No evidence behind advice | Tested on 42 later gameweeks, shown in the app |
| `europe.py` fails on more than one page | Panel can go empty | All pages are read; domestic cups, stages and extra time added |
| `demo.py` no longer reproduces the shipped `example.html` byte for byte | Harmless | Starter kept as supplied, with `example.html` regenerated |

### The most important finding

The public archive has an `xP` column that looks like FPL's own past forecast. **It contains the answer.** It was saved after each gameweek, so it already includes that gameweek's points. In 2026-27 it matches 30-day form exactly (correlation 1.00) only when the week being "predicted" is included.

The first backtest used it and FPL's estimate appeared to win by 12 to 21 points a week. Anyone testing against that column will be misled. It was removed and replaced with a form average built only from earlier weeks.

### Evidence

The model was fitted on 2024-25 and tested on 2025-26 (GW4 to 38) and 2026-27 (GW4 to 10). One prior, the rate of defensive contributions, uses 2025-26 because 2024-25 did not record them, so that part is not fully held out in 2025-26.

| Typical error in points (RMSE, lower is better) | 2025-26 | 2026-27 |
| --- | --- | --- |
| FPL Z | 2.68 | 2.60 |
| 30-day form, rebuilt fairly | 2.98 | 2.87 |
| Last-five average | 3.10 | 2.98 |

| Points a week from 60 random squads | 2025-26 | 2026-27 |
| --- | --- | --- |
| Most-bought player | 54.7 | 54.0 |
| FPL Z | 54.0 | 52.9 |
| 30-day form | 50.8 | 50.6 |
| Never transfer | 42.9 | 49.0 |

What this does **not** show:

- FPL Z does not beat following the crowd. Buying the most-bought player was slightly better both times. The archive has no injury flags, so the model was blind to news that crowds acted on. The live app reads those flags, but that is untested.
- FPL's real estimate has not been beaten, because no honest archive of it exists. `npm run snapshot` starts one.
- Advice to hold is almost untested: the policy held in only 19 cases.
- The squads share the same seasons, so they are not 60 independent trials.

The scoring rules were checked by recomputing all 36,319 player scores in the two seasons. None differed.

### Checks run

- 48 unit tests, including the brief's worked example (+2.8 free, −1.2 when paid).
- 18 browser tests: nine journeys at desktop and phone size.
- Database migrations, snapshots and the append-only forecast log against a real PostgreSQL server.
- The whole app on real 2026-27 data up to GW10, replayed by `scripts/archive-server.ts` with dates moved forward. The replay's team import used a made-up entry.

- **The live FPL service**, on 29 December before the GW18 deadline. All 691 players' points and minutes, added up from 17 gameweeks, match FPL's season totals. Scoring, chip windows and transfer limits were read from the feed. Public import worked on one public entry, which was not kept. For 340 regular players the forecast averages 2.2 points against FPL's 2.4, with a correlation of 0.78. That is agreement, not proof of accuracy.

### Not checked

- **Forecast accuracy on live gameweeks.** This starts with GW18.
- **Live API-Football.** No key. The adapter is tested on invented responses only.
- **Data rights** for keeping, publishing or selling anything based on FPL or provider data.

## 29 December 2026, second round

The owner asked for the next 1, 3 and 5 gameweeks, every FPL figure, suggestions, and an FPL link on the first screen.

**Built**

- First screen: paste a team link or number and the squad loads with its suggestions. Links without a team number get an explanation. When a newer gameweek is public, the app offers to reload.
- Horizons are 1, 3 and 5 everywhere.
- `src/lib/stats.ts` lists every player figure once. The player table, squad table, player file and CSV download all read it: expected points, total points, xG, xA, xGA, per-90 rates, bonus, ICT, set pieces, transfers and prices.
- Today suggests transfers, captain, bench order and chip, and gives each of the 15 a keep or swap line.
- Clubs show xG, xGA and forecast goals for the next 1, 3 and 5.

**Changed on purpose:** an imported squad used to get no advice until confirmed. It now gets advice with a note that selling prices and free transfers are estimates.

**Checks:** 65 unit tests and 22 browser tests pass. On live data before GW18, all 20 clubs' xGA is within about 0.7 of the xGA FPL gives their goalkeepers over 17 matches, no player had a missing figure, and one public team loaded from its link on desktop and phone sizes.

**For ChatGPT to challenge:** single-gameweek gains are often under one point, and in simulation such a move beats holding only about half the time. Should the headline be softer than "Sell X, buy Y" in that case?

## 29 December 2026, test page

The owner asked to try the app without installing it. `scripts/preview.ts` packages the same screens and engine with a saved copy of live data. It cannot refresh or fetch a team by link, so it takes the pasted text of FPL's public picks page, or a sample team of the most-owned players. Advice is worked out as of the time the data was saved, and the page says so.

## 29 December 2026, redesign

The owner rejected the placeholder look and asked for Apple design, a 60/30/10 colour split, a phone app and a bouncy tab bar. Every screen was restyled phone first with their three colours. On the first Today screen at phone size the measured split is 58% white, 28% gray and 14% blue. Longer screens are mostly white. The app now has a manifest and icons, so it can be added to a home screen once it is hosted. It has not been tried on a real phone.

## 29 December 2026, team links

The owner's FPL link did not load on the test page, because that page cannot contact FPL and its copy step was easy to miss. The step is now a clear panel that loads on paste, and links with no team number get an explanation. `TEAMS=<numbers> npx tsx scripts/preview.ts <folder>` saves chosen public teams with the page so their links load at once. Team numbers stay out of git.

## 29 December 2026, advice that reversed a fresh transfer

The owner had just made a transfer and the headline told them to reverse it, on a 52% simulated edge. The app read past transfers only to work out selling prices. Two rules now apply: a transfer from the last two gameweeks is not undone, and a headline move must win at least 55% of simulations as well as gain half a point. When a rule changes the answer, the screen says which one. Teams saved in a browser before this change fetch their history once.

To check whether forecast gains are real, 19,584 past swaps from random squads were scored against actual results, 16,487 in 2025/26 and 3,097 in 2026/27.

- In 2025/26, forecast and actual gains were close up to 4 points. Above 4 the forecast was too high (5.9 forecast, 4.6 actual).
- In 2026/27, the 291 swaps forecast above 4 points lost 3.1 points on average. The sample is small and one or two gameweeks can drive it.
- In 2025/26, swaps that recent form disagreed with gained 1.2 points against a forecast of 2.1. In 2026/27 they gained 2.9 against 2.2, with a wide margin of error. This is not settled, so the screen warns when FPL's own estimate disagrees and does not block the move.

The test was a one-off script and the 55% line was not tuned on it.

## 29 December 2026, the team as picked

The Today screen opened on the app's own lineup for the next gameweek, with no visible label, so the owner read it as their last team and it looked wrong. The imported picks were right, but the app kept only the 15 names and threw away the eleven, bench order, captain and vice. Those are now kept. Today opens with the team exactly as FPL published it, showing opponents and then points once matches start. The suggested team for the next gameweek has its own heading, lists the changes, and shows both elevens' forecasts. A suggestion that buys back a player sold earlier in the season says so.

My team now opens with an analysis: strongest players and weak spots by rank among likely starters in the same position, easiest and hardest fixture runs, and what to do for the next one and five gameweeks. Every line is computed from FPL's figures or the forecast. The 15% and 50% rank cut-offs are judgement.

The owner then set the opening flow. With a team loaded, the app opens on the current selection only. One button opens the suggestions for the next gameweek: lineup changes paired player for player, captain, then transfers, each with its reason. Between two players in one position, a change worth under half a point is not made, so the manager's pick stays. Also, the screen says when FPL's own estimate disagrees.

## 29 December 2026, three tabs and one answer

The owner rejected the interface as chaotic and unclear. The review found the causes: seven screens of equal weight, tables before answers, up to three different transfer answers for the 1, 3 and 5 week views, a planner that could disagree with them, and figures without a stated period.

- Three tabs, and a suggestions page that opens with transfer, captain and lineup in three lines.
- One answer everywhere. An end-to-end test checks that the plan starts with the move the suggestions show.
- FPL-style fixture colours on every fixture.
- "Check your player" with a bio, form, match-by-match, past seasons and club stats, all from FPL's feed.
- A simulated review by 100 invented managers (`docs/SIMULATED_REVIEW.md`). It led to a share button, a reminder button on the suggestions page, a plain explanation of expected points and a link to the past-season tests. It is not customer evidence.

Checked: 96 unit tests, 30 browser tests on desktop and phone sizes, lint, types and build. Sharing through a phone's own share sheet was not tested on a real phone.

Open: the app is not hosted, so it cannot be sold yet. In the past-season test, buying the most-bought player did slightly better than the model in both seasons, so claims of beating the crowd are not supported.

## 30 December 2026, learning from every finished match

- The forecast used to wait for a whole gameweek. It now learns from each match once it is over, so the three Gameweek 18 matches played on 29 December already count. Bonus points there are not final. Rankings over past gameweeks still use complete gameweeks only, so every player is compared over the same stretch.
- The model was refitted on two full seasons, 2024/25 and 2025/26 (`fplz-2`), and tested on this season's Gameweeks 4 to 17, taken from FPL itself with `scripts/current.ts`. Typical error is 2.665 against 2.668 for the earlier fit, so practically the same, and 2.922 for a form average.
- In the transfer test on this season the model made 54.5 points a week, the most-bought player 53.4 and never transferring 48.1. The earlier fit scored 54.9 in the same test. The gaps between the first two and between the fits are too small to call.
- fpl-z.vercel.app runs the current main branch, and FPL answers its servers: live players, fixtures and a pasted team all load there.
- The suggested team now has the suggested transfer already made. Before this, the app could tell a manager to sell a player and still place him on the bench of the team to copy. `answer()` is the only place that decides this, and two new tests cover it.

## 30 December 2026, one action on each screen, and a forecast that checks itself

The owner called the look and the way of working "catastrophic", could not see the 60/30/10 split anywhere, and asked for "Apple, very simple" and for an app that pulls data and learns by itself. They left the choice between three prototypes to us. We took the second, where the advice comes as steps.

**Why the split could not be seen.** Gray `#404147` and blue `#054861` have the same lightness. Side by side they looked like one dark colour. They now never touch, and each has one job.

**What changed**

- Every screen was rebuilt: one gray area on top, a white list, one blue button. The suggestions are steps: transfer, captain, lineup, then the finished team.
- After copying the team into FPL, the person taps "I made these changes". The squad, bank and free transfers move with it, the decision is saved and scored after the gameweek, and it can be undone. A transfer made without the app can be added by hand.
- "Check your player" answers the question people open a player for: whether he is worth a transfer in their team, and for whom.
- Points are live, with the captain and automatic substitutions counted.
- One line on My team says how many matches the forecast has learned from and when it last looked at FPL. Behind it is a page that shows how far off the forecast was in every gameweek.
- The app opens at once from its last copy and works without a connection. The heavy sums run beside the page.
- A refresh reads 5 files from FPL. It used to read 19.

**How close the forecast comes.** Every gameweek from 4 to 17 was replayed with only the matches before it. The forecast misses by 1.81 points a player on average. A player's recent average misses by 1.99, and the same model misses by 1.98 if it stops learning after Gameweek 3. The replay does not know who was injured, because FPL does not publish old flags, so a forecast made with today's news should do a little better.

**Checked**

- 120 unit tests and 41 browser tests on desktop and phone sizes, plus lint, types and build. One of the tests found that "Undo" did nothing once the app had been closed and opened again. Fixed.
- Every screen at seven sizes, from 360 x 560 to 1440 x 900, with the owner's team. On a 390 x 664 phone the split is 55 to 66% white, 24 to 34% gray and 9 to 12% blue on every full screen. Sheets that leave the page behind them visible have more gray.
- Accessibility: no findings from axe on 18 screens.
- Speed on a phone slowed down six times with a slow connection: 4.0 seconds for the first visit, 1.1 seconds to the team after that. The slowest tap took 0.26 seconds to answer.

**Not checked:** a real phone, and Safari. Both need the owner.

**Modern Web Guidance.** Guides that shaped the code:

- `dialog`: every layer is a native modal, so the browser handles focus, and the back gesture closes one layer at a time ("DON'T add `role="dialog"`, `aria-modal`, a manual focus trap or `inert` toggling to a native modal").
- `form-factor-adaptation`: controls are at least 44 pixels on touch screens, and wide tables scroll inside their own named area ("Make that container keyboard-scrollable with `tabindex="0"`, and give it `role="region"` and an accessible name").
- `break-up-long-tasks`: the simulations blocked taps, so they moved to a worker, which goes further than the guide's advice to pause a long loop ("Heavy computations or long loops can block the main thread").

## 30 December 2026, how accurate the forecasts are and how accurate they can be

The owner asked for proof that the model learns correctly, whether the error can reach 1.5, and for a simulation of the next five gameweeks. The scripts are in `scripts/proof/`. No request was made to FPL: Gameweeks 11 to 17 come from the public FPL-Core-Insights archive, and season totals built from it match the app's FPL figures exactly for 478 players.

**Correction.** Earlier entries say no honest archive of FPL's own estimate exists. One does. FPL-Core-Insights saves the player list twice a day, so the last copy from gameweek g-1 holds the estimate, injury flags and transfers shown before the deadline of g.

**What 2.72 is.** RMSE per player and gameweek, for players with minutes in the previous four gameweeks, over GW12 to 17. Over GW4 to 17 it is 2.66.

| Known before the match | RMSE 2026/27 | MAE 2026/27 | RMSE 2025/26 |
| --- | --- | --- | --- |
| FPL's own estimate | 2.93 | 1.90 | 2.96 |
| FPL Z, no injury news | 2.66 | 1.80 | 2.68 |
| FPL Z with injury news, as in the live app | 2.63 | 1.71 | 2.64 |
| Confirmed line-ups added | 2.43 | 1.56 | 2.44 |
| Exact minutes and final score added | 1.84 | 1.03 | 1.95 |

An RMSE of 1.5 is out of reach: knowing the final score and every player's minutes still leaves 1.84. The last two rows are estimates from a separately trained learner (LightGBM), so they are close to a floor, not a proven one. Two easier measures already look better and are not used as the headline: MAE over everyone in the game, 1.08, because most of them do not play, and the five-gameweek total, 1.51 RMSE per gameweek, because luck averages out.

**Transfers.** One free transfer a week from the same random squads, all rules sharing one line-up picker. Choosing by the next five gameweeks scores 55.5 points a gameweek in 2025/26 and 54.7 in 2026/27. Buying the most-bought player scores 56.1 and 54.0, a difference within noise both times (-0.6 ± 2.6 and +0.7 ± 3.9). Choosing from the 20 most-bought by the model does not help. Against FPL's own estimate the lead is 3.4 ± 2.8 and 0.4 ± 3.9.

**Chances.** Forecast chances of 6 or more points and of clean sheets are close to what happened. Known weaknesses: draws are forecast at 23.9% and happened 28.2%, clean sheets of the strongest favourites are forecast too high, and hauls of 10 or more points too low.

**Extra data, tested with the same learner.** Injury news lowers RMSE by 0.04 in both seasons, and the live app already uses it. Detailed xG and shots, cup minutes and rest, FPL's estimate, and ownership with transfers each change it by less than 0.01. So do bookmaker odds (average prices collected before the match, from football-data.co.uk), both as an input and put straight into the model's own goal forecast. Odds predicted 2025/26 results a little better than the model (log loss 1.019 against 1.036) and 2026/27 no better (1.043 against 1.041). Only confirmed line-ups help clearly, by 0.19 to 0.20, but they are published after the deadline, so predicted line-ups could give only part of that.

The 2025/26 test uses constants fitted on 2023/24 and 2024/25, except the defensive-contribution prior, which was not recorded before 2025/26.
