# Derby Kampung — Soccer Game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ibrahimalghifari2325-wq/soccer-game-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ibrahimalghifari2325-wq/soccer-game-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Derby Kampung** is a complete 5-a-side soccer match on a floodlit village
pitch at dusk: Kampung FC (red) against Pantai FC (blue), three minutes on
the clock, and a crowd that erupts every time the ball crosses the line.
Everything is drawn in code and every sound is synthesised — no images, no
audio files, no libraries, no network requests. Open `game/index.html` and
it just plays.

## How to play

You control the teammate nearest the ball; the ring marks who that is.
Passing beats pressing, sprinting drains stamina, and shots from distance
are weaker — shape the move, then finish it.

| Control | What it does |
| --- | --- |
| WASD / Arrow keys | Move |
| Shift | Sprint (drains stamina, shown under your player) |
| Space / Z | Shoot toward the other goal |
| X / K | Pass to the teammate in front of you |
| Mouse click | Pass toward the clicked point |
| P | Pause |
| Enter | Kick off / play again after full time |

A match lasts 3 minutes. Goals, throw-ins and goal kicks all work; at
0:00 the full-time screen shows the result and Enter starts a rematch.

## How to run

Open `game/index.html` in desktop Chrome, or serve the `game/` folder:

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=match|goal|shot|fulltime&seed=1`
(see `shots.json`).
