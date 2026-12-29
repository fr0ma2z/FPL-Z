# Touchline · private FPL research starter

This is a small, local Python and JavaScript prototype. It makes read-only web requests when you run it. Each successful run replaces dashboard.html with a self-contained private snapshot. No web server, npm install, hosted account or FPL login is needed. The Claude prompt in this folder describes the production build.

## Start

For a no-install tour, double-click example.html. This standalone walkthrough uses fictional data and never connects to an account. Compare selling Reed at £5.5m with a zero bank and zero free transfers, then try one free transfer. Run python3 demo.py to regenerate it.

### Load real FPL data

Unzip to a writable folder. With Python 3.10 or newer on macOS or Linux, open Terminal in that folder and run the following. On Windows, replace python3 with py -3 and open the generated file in your browser.

    python3 run.py
    open dashboard.html

The second command is for macOS. On any operating system you can double-click dashboard.html instead. Rerun the first command and reload the tab to refresh. No automatic polling. Market and Clubs use FPL. The generated file contains data, so do not post, commit or send it to Claude. Use the source code and synthetic tests for collaboration. The program runs from the folder with the template and planner files.

### Compare your own team

Use your own public numeric entry ID from the Points page. Replace 123456 below. The ID is not your email or a player ID.

    python3 run.py --entry 123456

The program requests released picks for the current gameweek. If it sees a Free Hit it tries the preceding permanent selection. No request is made for private pending transfers. It does not store the entry ID in the dashboard. Your picks still appear in the local file. The command can remain in terminal history. Delete the generated file to remove that snapshot.

For a different current team pass 15 comma-separated player IDs. Find each ID on the player file. The example below is a demonstration squad from the December 2026 research run. IDs change between seasons. Never treat the example as today's team or advice.

    python3 run.py --squad 109,661,115,504,175,60,334,212,453,40,366,15,165,411,346

Select Transfer check. Confirm the 15, then enter the outgoing player's actual FPL sale price in millions, current bank and free transfers remaining. Only compare during a normal week without a chip. The comparison uses the current FPL ep_next estimate and one incremental move. It enumerates valid formations, selects the top projected players in each position and doubles the highest starting projection. It checks duplicates, club limit, position, price and availability. An extra move with zero free transfers costs four points in this version. The baseline omits autosubs, vice fallback, remaining transfer cap, chip play, future flexibility, recent lineup changes and workload adjustments. Recheck on the official game. An hour after generation or at deadline, comparison requires refreshing. A new fetch can still contain upstream cached data.

Without a squad you get a player shortlist. This view assumes the outgoing player starts and cannot check club limits, existing ownership or changes in formation. A positive projection is not a guaranteed return. Market transfer counters are transactions, not verified unique managers. Status codes come from FPL. Read the news field before making a decision.

### Optional European feed

API-Football v3 needs a suitable subscription, coverage and permission for your use. Set API_FOOTBALL_KEY through a local secret manager or a temporary environment variable. On macOS with zsh the first two commands below accept the key with input hidden. Do not put the key into a prompt, source file or browser. In bash use read -rs API_FOOTBALL_KEY instead of the first command.

    read -rs "API_FOOTBALL_KEY?API-Football key: "
    export API_FOOTBALL_KEY
    python3 run.py --europe --minutes
    unset API_FOOTBALL_KEY

The optional Europe panel discovers competition IDs by season and intersects participant IDs with Premier League clubs from that provider. It requests the league directory, PL teams, three fixture lists, and with --minutes one additional player-stat request per distinct latest completed match when covered. It reports all returned rounds, including qualifiers, and keeps provider identities separate from FPL. The research report uses league phase only. The panel does not yet join individual European players to FPL projections. Missing coverage, an unexpected name or a paginated response can leave the panel incomplete or unavailable. The adapter has synthetic contract tests. No authenticated live provider test was performed. It never reads UEFA pages.

### Checks

    python3 -m unittest -v
    node test_planner.js

Node.js 18+ is only needed for the JavaScript tests. Tests use synthetic responses and require no network. A live FPL read requires internet access and permission. If a required feed is missing the script can exit with an error. A previous file can remain on disk, so inspect its timestamp. Respect upstream access and caching policies. Do not try to bypass a block.

### Source map

- run.py reads bootstrap-static, fixtures and optional released picks. It validates a minimal schema and builds the local document.
- dashboard.template.html provides the market, player detail, comparison, fixture grid and European panel.
- planner.js calculates legal lineups and a one-transfer comparison. Costs and point calculations use integers in tenths.
- europe.py contains the optional read-only provider integration.
- Claude_FPL_Prompt.md contains the implementation brief and acceptance criteria.

The starter is for personal evaluation. Read the FPL terms and verify data permissions before retaining, training on, publishing or commercialising any feed. No distribution rights come with this package. Use your own branding.

- https://fantasy.premierleague.com/help/terms
- https://www.premierleague.com/en/terms-and-conditions
- https://www.premierleague.com/en/news/102426
- https://www.api-football.com/documentation-v3
- https://www.api-football.com/terms
- https://www.uefa.com/termsconditions/
