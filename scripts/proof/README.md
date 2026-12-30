# Accuracy tests

Needs `.data/` filled by `scripts/archive.ts`, a clone of github.com/olbauday/FPL-Core-Insights, a saved `/api/snapshot`, and Python with pandas, scipy and lightgbm.

1. `build.py` builds the test data and checks it against FPL totals and for leaks.
2. `export.ts` writes forecasts made only from earlier gameweeks.
3. `accuracy.py` and `calibration.py` measure the error and whether stated chances come true.
4. `policies.ts` plays past seasons with simple transfer rules.
5. `sources.py` tests which extra data lowers the error. `odds.py` prepares bookmaker prices for it.
6. `next5.ts` simulates the next five gameweeks.
