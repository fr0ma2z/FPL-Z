# Full player data, and tests of which combinations help

Source: a clone of github.com/olbauday/FPL-Core-Insights in `~/data/core` (path set in `load.py`). No request goes to FPL. Needs Python with pandas and scikit-learn.

1. `python3 feat.py 2025-2026` and `python3 feat.py 2026-2027`: one row per player and match with only what was known before kick-off.
2. `python3 combos.py` and `python3 both_ways.py`: the tests.
3. `python3 page_data.py`: writes `players.json`, read by `page.html`.

`recover.py` gives an unlinked shot to a player only when the match totals leave one answer.

## Traps in the source
- 2025/26 GW2 to GW10: `defensive_contribution` for defenders wrongly includes recoveries. Rebuild it from its parts, as `feat.py` does. The vaastav archive, which the app's model uses, is correct.
- 2026/27: 548 of 4,753 shots have no player. 334 are recovered, 214 stay unassigned (47 are B.Fernandes).
- 2026/27 has shot locations but no average positions and no touch locations.
- The upstream provider of the detailed figures is not stated. Match links and ids point to FotMob, whose terms forbid commercial reuse. Settle this before charging money.
