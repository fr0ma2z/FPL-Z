# Handoff

**State:** 30 December 2026. The app is one football pitch: the team, the transfer, the captain, the lineup and the plan all happen on it, with one blue action on each screen. It learns by itself after every match, a player's file has a shot map, defensive contributions and his place in his position, and a club's file has a heat map of the shots it takes and faces. See DEVLOG.md for evidence and README.md to run it. `main` deploys to https://fpl-z.vercel.app.

**Blockers**

- Selling: FPL's terms do not allow commercial use of its data without written consent (28b), and club logos and data need the Premier League's consent too (29). Ask before charging or showing ads.
- Proof: this season the model is about level with buying the most-bought player, so it should not be sold on beating the crowd. It is clearly ahead of never making a transfer.
- Match details (shots, touches, duels, running) come from FPL-Core-Insights. Its owner lets anyone use the files but does not say where the detailed figures come from. Settle that before charging. `DETAIL_BASE_URL=off` removes them.
- European data needs an API-Football key and permission to use it.
- The four Instagram references could not be opened, so details of the look may differ from them.

**Not tested:** a real iPhone or Android phone. Everything was checked in Chromium at phone sizes, not in Safari.

**For ChatGPT to challenge**

1. The app checks itself by replaying past gameweeks without injury news, because FPL does not publish old flags. Is that a fair figure to show people?
2. Is 0.5 points a sensible minimum gain, and how should it be tested?
3. A shot without a player is given to one only when the match totals leave a single answer. Is that strict enough?
4. Should ownership momentum be tested as a news signal, given that the most-bought policy did about as well? The brief says popularity must never raise a forecast, so today it does not.

**Next step with the most value:** draws and hauls of 10 or more points are too rare in `simulate.ts`, and clean sheets too likely for strong favourites. Fixing these would make the "ahead in N of 100 simulations" figure more honest.
