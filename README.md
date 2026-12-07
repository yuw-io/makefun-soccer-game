# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yuw-io/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yuw-io/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

绿茵快攻 (Pitch Blitz) — a fast 5v5 arcade soccer game that runs in any desktop browser from static files. Two fictional teams, 滨城闪电 (Bingcheng Lightning) vs 北门雄狮 (Beimen Lions), play two 90-second halves on a striped pitch with mowing lines, nets and a live scoreboard: dribble, shoot, pass, tackle, beat the keeper, celebrate the goal, and hear the full-time whistle. The other side is played by a simple AI that chases, defends, passes and shoots, and the keeper reads the shot and dives. No network requests, no libraries, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or just open `game/index.html` straight from the folder — the game uses plain scripts, so it plays from `file://` too.

## How to play

| Key / mouse | Action |
| --- | --- |
| WASD / arrow keys | Move your player (white ring) |
| Space | Shoot at the goal |
| X | Pass to a teammate |
| Click the pitch | Pass toward that spot |
| Tab | Switch to another player |
| P / Esc | Pause |
| Space on the title screen | Kick off; Space at full time plays again |

The controlled player switches automatically: you steer the carrier when your team has the ball, and the nearest defender when it does not. A match is two halves of 90 seconds; the team with more goals at full time wins.

## Files

- `game/index.html` — the page; loads the scripts below in order.
- `game/src/config.js` — every tuning number, team and colour.
- `game/src/random.js` — the seeded random generator behind repeatable scenes.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/world.js` — the rules: players, ball physics, goals, clock, halves and the AI.
- `game/src/render.js` — the pitch, players, ball, scoreboard and screens.
- `game/src/audio.js` — synthesised kicks, whistles and goal cheers (Web Audio, no files).
- `game/src/shots.js` — the staged screenshot scenes (`?shot=cover|play|goal|fulltime&seed=N`): each plays a real AI match forward and keeps the best-composed frame it produces.
- `game/src/main.js` — boot and the fixed-step loop.
- `screenshots/` — four real renders of the game running (cover, play, goal, full time).
- `main.ts` — hands `game/` and `screenshots/` in with a `dossier.json` (see `vendor/makefun-game.ts`).

---

Entered on [make.fun](https://make.fun/?ref=p4ty9hp2&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards
