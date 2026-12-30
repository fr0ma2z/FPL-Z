# Handoff

**State:** 29 December 2026. Three tabs (My team, Players, Plan), one transfer answer used everywhere, FPL-style fixture colours and full player files. See DEVLOG.md for evidence and README.md to run it.

**Blockers**

- Design: the owner rejected the three-tab look too and is choosing between three prototypes.
- Proof: this season the model is only just ahead of buying the most-bought player, within noise, so it should not be sold on that claim.
- European data needs an API-Football key and permission to use it.
- The design uses the owner's palette and a spring tab bar built from their description. The four Instagram references could not be opened, so details may differ.

**For ChatGPT to challenge**

1. Is the leak in the archive's `xP` column described correctly in DEVLOG.md? `scripts/backtest.ts` shows the replacement.
2. Is 0.5 points a sensible minimum gain, and how should it be tested?
3. Should ownership momentum be tested as a news signal, given that the most-bought policy did better? The brief says popularity must never raise a forecast, so today it does not.

**Next step with the most value:** save forecasts before each deadline and compare the start chances with the confirmed lineups.
