# Decisions and assumptions

| Decision | Why |
| --- | --- |
| Next.js, TypeScript, one service | The brief's default. The model and planner run in TypeScript too, so the app and the backtest share the same code |
| The squad stays in the browser | Privacy. The team number is saved there too. The server sees it only during an import and does not store it |
| PostgreSQL is optional | The advice needs no history. Keeping FPL data needs permission first |
| FPL Z forecast is the default | It beat rebuilt form on later seasons. FPL's estimate is one click away |
| History comes from `event/{gw}/live/` | One request per gameweek for all players, instead of one per player |
| No advice on data over an hour old, after a deadline, or while FPL switches gameweek | Stale advice is worse than none |
| An imported squad gets advice at once | The owner asked for suggestions straight after the import. Selling prices and free transfers are private on FPL, so the app estimates them and says so until the manager checks them |
| Horizons are the next 1, 3 and 5 gameweeks | The owner's choice, replacing 1, 3 and 6 from the brief |
| Club xG is the sum of its players' xG | FPL publishes no club figure. Each club's xGA is its opponents' total |
| A move needs at least 0.5 points | Judgement, not a tested threshold. Smaller gains are treated as noise |
| A headline move must also win at least 55% of simulations | Judgement. A larger forecast gain can still be close to a coin flip. Ties count against moving |
| A transfer from the last two gameweeks is not undone | The manager has just decided it. The app does not suggest selling the new player, unless FPL flags them, or buying back the old one. The planner follows the same rule, and any pair can still be compared by hand |
| Free transfers, bank and chips come from public FPL history | FPL publishes them for past deadlines. Only transfers made since the last deadline stay private |
| New transfers are added by hand | FPL hides them until the deadline and the app never asks for a login. The person picks who went out and who came in, and can undo it |
| FPL is read only when someone opens the app | Its terms forbid automated collection (28d). A refresh reads five files, and settled gameweeks are kept |
| A match teaches the forecast as soon as it is over | The owner asked for an app that learns after every round. Bonus points can still change until FPL settles the gameweek |
| The app shows its own average miss | People can judge it for themselves. It is always shown next to a player's recent average, with the gameweeks it covers |

## Model

Start chance is a logistic regression on earlier league starts and minutes. Club strength comes from expected goals, adjusted for opponent and venue, starting from squad price. Player rates are pulled towards the average for their position and price. Points are built up by fixture from FPL's scoring rules.

Assumptions a reader may disagree with:

- FPL's chance of playing is multiplied by the model's chance of starting. A 75% flag is never read as a 75% start.
- Doubtful with no percentage counts as 50%, and is labelled. Doubt halves each later gameweek.
- Injured with no return date counts as missing for the whole horizon. A date is used only when FPL's own news states one.
- In a double gameweek the archive and live feed give one total, so team expected goals are split evenly between the matches.
- A player's minutes before a mid-season move can still affect their start chance, but not their new club's strength.
- Saves, defensive contributions and bonus are approximations. Red cards, own goals and penalty saves are not modelled.
- European and cup minutes are shown but not used. They should earn their place in a test first.

## Rules

Limits, chip windows and scoring are read from FPL's feed when present. Defaults: five saved transfers, four points per extra transfer, 10 defensive contributions for a defender and 12 for a midfielder or forward. A Wildcard or Free Hit keeps saved transfers but does not add one.

## Planner

A beam search over up to two transfers a week. It is approximate, holds prices at today's level and gives leftover free transfers no value. Wildcard and Free Hit squads come from a local search. Chips are valued one at a time, and the next set counts from the gameweek it opens. The page says when some club plays twice in a gameweek, because a chip is usually worth more then.

## Match details

| Decision | Why |
| --- | --- |
| Shots, box touches, duels and running come from the open FPL-Core-Insights files | FPL publishes none of them, and this is the only free source for 2026/27. It is linked wherever its figures are shown |
| A player has a shot map, never "a heat map of touches" | The files hold the place of each shot, not of each touch. No free source has touch positions for this season |
| A club's shots are drawn as heat, with only the goals as dots | A club takes 200 to 300 shots, and as circles they cover each other. Heat shows where they come from, and a finger on the pitch counts them |
| A shot without a player is given to one only when the match totals leave a single answer | About one shot in nine has no player in the files. Shots, goals and expected goals of the match decide. Hiding known names showed no wrong answers. What stays unknown is said on the screen |
| An own goal is never on the scorer's map | The files list it as a shot of the side it counted for |
| Places are among players in the same position with 450 minutes or more | Below five full matches a figure per 90 minutes says more about luck |
| The forecast does not use these figures | Tests on two seasons did not show a gain that held in both |
| A finer chance of defensive points was tested and left out | It made that chance itself more honest, but not the points forecast or the advice |

## Design

- The app is one pitch. The owner asked for it "like a football pitch, minimalist, Apple style" after calling the step by step version good to use but bad to look at. The pitch never leaves: a screen only says who stands where, and players glide between the pitch and the dock.
- Words are a title and one line. Everything longer is on a white sheet that comes up over the pitch.
- Two looks are in `src/app/tokens.css`: a green pitch, and one in the owner's palette with `data-look="palette"` on the html element.
- The owner's palette: ghost white `#FEFFFA` for about 60% of a screen, cool gray `#404147` for about 30%, freezing blue `#054861` for about 10%. In the palette look a test holds every screen to it. In the green look the pitch takes the place of the white and gray, and blue is only the button. All colours are in `src/app/tokens.css`.
- Gray and blue are equally dark, so next to each other they read as one colour. They never touch.
- One blue button on each screen. The owner found earlier versions chaotic, so a screen that needs a second main button is two screens.
- The suggestions are steps, one decision at a time, because the owner asked for "Apple, very simple" and left the choice between three prototypes to us.
- Montserrat for headings and body, at the owner's request, served from the app itself. Large titles, segmented controls and sheets, following the `apple-design`, `mobile-native` and `emil-design-eng` guidance in github.com/emilkowalski/skills.
- Phone first. The owner asked for a mobile app, read as a web app that installs to the home screen, not a store build.
- The tab bar indicator is a real spring (`SPRING` in `src/components/tabs.tsx`), so a second tap mid-flight keeps its speed. With reduced motion it jumps.
- Three tabs, at the owner's request for a simple app: My team, Players, Plan. Everything else is in the menu.
- Fixture difficulty uses green, grey and red as FPL does (`--f1` to `--f5`). It is the one place where colour carries meaning, so it sits outside the 60/30/10 palette. The values are FPL's own ratings.
- Shirts are plain drawings in club colours (`src/lib/kits.ts`), not official kits or photographs.
- Every figure from past matches names the gameweeks it covers.
- One answer: `src/lib/answer.ts` judges a transfer over all five forecast gameweeks. The plan starts from that same move. A later planned transfer must add at least one point (`MOVE_WORTH`), which is a judgement.
- While a gameweek is still being played the advice says to wait until it ends, because waiting is free and injuries can change the answer.
- Nationality and shirt number are not in FPL's feed, so a player's file leaves them out.
