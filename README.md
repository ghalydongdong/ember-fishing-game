# Embermere — a day's fishing

![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)
![rank](https://make.fun/badge/ghalydongdong/ember-fishing-game/rank.svg)
![reward](https://make.fun/badge/ghalydongdong/ember-fishing-game/reward.svg)

An original canvas fishing game: aim, charge and cast, hook on the bobber dip, reel against line tension, and sell the day's catch from the log/shop panel.

## Play

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts`, then http://localhost:8080) and play with keyboard and mouse.

## Entry

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged).
Competition: https://make.fun/competitions/best-fishing-game-20261213-1200

MIT licensed. All art is drawn in code; names and design are original.
