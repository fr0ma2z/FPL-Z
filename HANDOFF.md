# Handoff

**State:** first working version, 29 December 2026. See DEVLOG.md for evidence and README.md to run it.

**Blockers**

- Live FPL has not been tested from the build machine, because its network blocks the site.
- European data needs an API-Football key and permission to use it.
- The visual design is a placeholder until the owner's reference images arrive. All of it sits in `src/app/tokens.css` and `src/app/globals.css`.

**For ChatGPT to challenge**

1. Is the leak in the archive's `xP` column described correctly in DEVLOG.md? `scripts/backtest.ts` shows the replacement.
2. Is 0.5 points a sensible minimum gain, and how should it be tested?
3. Should ownership momentum be tested as a news signal, given that the most-bought policy did better? The brief says popularity must never raise a forecast, so today it does not.

**Next step with the most value:** run against live FPL before a deadline and compare the start chances with the confirmed lineups.
