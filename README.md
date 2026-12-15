# twin-lanterns

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/kimikuman12/twin-lanterns-1/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/kimikuman12/twin-lanterns-1/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**TWIN LANTERNS — the second picture is the same night market, one hour
later: find what the night changed.** Every pair is a place at dusk and
the same place an hour on, and every difference is a story event: a
lantern was lit, the cat slipped away, a stall closed, a boat departed.
Click either picture to ring a change on both. 7 districts (Lantern
Market, Old Harbour, Temple Fair, Tea Street, River Boats, Rooftop
Festival, Winter Market), 100 scenes with 5–12 differences each, 6
kinds of change (moved, vanished, appeared, recoloured, resized,
swapped) and 36 story events. 4 modes: Story Hour, Timed Lanterns,
No-Hint Master and the seeded Daily Twin. Streaks earn firefly hints
that circle one unfound change, mistakes cost time, a zoom lens
magnifies either picture, and 12 ranks run from Spark Watcher to
The Second Hour.

## Run it

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Click either picture to mark a difference. Arrows + Enter mark with the
keyboard (Tab switches picture), H spends a firefly hint, Z toggles the
lens, M opens the districts, P the keeper's ledger, N the next scene,
keys 1–4 choose a mode. No build step, no network: the game is plain
static files under `game/`.

Handing in (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own painting code
(`game/index.html?shot=hero|districts|winter|ledger&seed=1` in a
browser, or `node tools/render-shots.mjs` headlessly).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
