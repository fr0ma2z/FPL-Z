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

## 30 December 2026, the app is one football pitch

The owner tried the step by step version: "it works, but the look is bad. I want it like a football pitch, minimalist, Apple style." They were shown two pictures first, a green pitch and one in their palette, and a trial page with a switch between them. The choice is theirs, so both are built.

**What changed**

- One pitch stays on the screen the whole time. My team, the transfer, the captain, the lineup, the finished team and the plan are all played on it. A screen only says who stands where, and the players glide there: a substitute walks from the dock onto the pitch when the lineup changes.
- Words are a title and one line. The rest is on white sheets that come up over the pitch, which steps back a little behind the tall ones.
- The four substitutes stand in a dock, as apps do on an iPhone. The same dock shows the gain of a transfer, the three captains to choose from and the weeks of the plan.
- A new icon: a white shirt on the pitch.

**A player's file.** The owner asked for everything there is about a player: attack, defence, defensive contributions and where he shoots from.

- Attack: every shot on the end of a pitch, goals filled in, bigger for better chances. Touch one to read it. Below it xG, xA, shots, touches in the box and chances created per 90 minutes, with his place in his position, then how he shoots and how he runs.
- Defence: defensive contributions in every match against the line that earns points, what they are made of, duels, and xGA for defenders. Goalkeepers have saves instead, with goals prevented.
- The figures FPL does not publish come from the open FPL-Core-Insights files. A touch heat map is not possible: nobody publishes touch positions for this season for free, so none is claimed.

**A club's file.** The owner asked for club figures next to the players' ones, and for how clubs attack.

- It opens from a player, the club table, the fixtures and the search. Profile has the next matches with the goals the forecast expects and the chance of a clean sheet, the last five results and the eight players with the most points expected.
- Attack and Defence are a heat map of the shots a club takes and faces, with the goals on top. A finger on the pitch counts what lies within four metres of it: "31 shots from here, 9 goals". Below it xG, shots, big chances, touches in the box, set pieces and possession per match, with the club's place among the twenty.
- Checked against FPL for all twenty clubs: the goals on the maps plus own goals equal the goals in FPL's results, for and against. The 18 own goals of the season account for every difference. Left and right were checked with wingers: all of Saka's open play shots are on the right, all of Doku's on the left.

**Smaller things found while looking at every screen again.** The chips of the second half are planned before they open in Gameweek 20. While matches are on, the team line says how many players are playing now and how many have yet to play; seen on 30 December with five matches running. A gameweek whose match file did not load is named on the page. A phone that has the team saved from the version before opens the new one without pasting the link again.

**How far the shot map can be trusted.** The files hold 4,773 shots from Gameweeks 1 to 18, up to the matches of 29 December. 18 are own goals and are left out. 550 name no player, and the match totals of shots, goals and expected goals give 340 of them back. 210 stay without a player, so 48 players miss some of their shots, B.Fernandes most of all with 47 of 59. The screen says how many are missing. For every player whose shots are all known, his goals on the map equal his FPL goals. As a test, 85 known names were hidden: 42 came back and none went to the wrong player.

**Tested and left out.** A player's own record makes the chance of defensive points more honest: the log loss falls from 0.408 to 0.399 this season, fitted on last season, and from 0.413 to 0.407 the other way round. The points forecast did not improve (RMSE 2.665 against 2.666 this season, 2.672 both ways last season), and neither did the advice, so the forecast stays as it was. Lowering goals and assists for players who defend more did not help either.

**Checked**

- 155 unit tests and 52 browser tests on desktop and phone sizes, plus lint, types and build. One test places the pitch on ten screen sizes, from 320 x 568 to 820 x 1180, and fails if anything covers anything else.
- Accessibility: no findings from axe in either look, and text on the pitch has a contrast of at least 4.5 to 1, measured on the pixels behind it.
- Movement on a phone slowed down six times: a new frame every 17 milliseconds in the middle of a step.

**Not checked:** a real phone, and Safari.

## 31 December 2026: the morning after Gameweek 18

**Scores come before the details.** The open match files list a final score some hours before the shots and touches. The club files counted such a match, so this morning 14 of the 20 clubs had their figures divided by 18 matches instead of 17, and a player's map said Gameweeks 1 to 18 without the last one. A match now counts once its details are in. The file of a player or a club says up to which gameweek its map goes, and names the gameweek that is not on it yet. Checked with the real files for all twenty clubs.

**A weak spot of the forecast, seen in the Gameweek 19 advice.** It learns from minutes played, so a player who comes back from an injury looks like a substitute for a while. João Pedro is fit and was bought by 237,000 managers this week, but he came on for only 10 minutes in Gameweek 18, and the forecast gives him a 25% chance to start. As a regular starter he would be worth about 24 points over five gameweeks, the same as N.Jackson. Until predicted line-ups are in the data, such players need a look at the news.

**Checked:** 157 unit tests, and the browser tests of the player and club files. The full browser run comes with the version that goes live.
