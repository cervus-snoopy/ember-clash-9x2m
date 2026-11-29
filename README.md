# Ember Clash — Lantern Bridge Duel

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cervus-snoopy/ember-clash-9x2m/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cervus-snoopy/ember-clash-9x2m/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A two-player fighting game for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): **EMBER**, a crimson fire brawler, duels **HERON**, a teal crane striker, on a stone bridge over still water at dusk, under paper lanterns. Best of three rounds, 60 seconds a round. Two humans, one keyboard — or one human against the CPU brain.

## Play

Serve it and open it in a desktop browser:

```sh
node serve.ts
# → http://localhost:8080
```

| | P1 — Ember | P2 — Heron |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Jab (fast, short) | F | K |
| Heavy (slow, hard) | G | L |
| Kick (long, mid) | H | ; |
| Special (50 meter) | J — fireball | ' — dash-slash |
| Block | hold away from your opponent (or S / ↓) | |

Meter builds when you land a hit (+10), take a hit (+6), or block (+4). Counter hits — catching your opponent mid-move — deal +50% damage. P pauses, R restarts the match, M mutes, ESC returns to the title screen.

## What is in the game

- **A real fighting system, not a button masher:** jab / heavy / kick / air kick with distinct reach, startup, active and recovery frames; block with chip damage and blockstun; counter hits; knockback and hitstun; meter and two different specials (a fireball projectile vs a lunging slash that passes through hits).
- **Feel:** hitstop that freezes the action on every landed hit, screen shake, slow motion on a knockout, hit sparks and dust, and synthesised sound effects (no audio files — every sound is built from oscillators and filtered noise in `game/src/audio.js`).
- **A stage with a mood:** a dusk sky, a moon, mountains, water with moving shimmer and lantern reflections, and five swaying paper lanterns on the bridge posts.
- **A CPU opponent** for solo play, and staged screenshots (`?shot=title|fight|special|ko&seed=N`) that replay the same scene from a seed, so the dossier's screenshots are reproducible.

## Layout

```
main.ts                  the entrypoint: copies game/ + screenshots/ to /output, writes dossier.json
serve.ts                 a tiny static server for local play (node serve.ts → :8080)
game/
  index.html             the page (canvas 1280×720, no network requests)
  src/
    config.js            every number: fighters, moves, physics, match rules
    rng.js               a seeded RNG (mulberry32) for reproducible scenes
    audio.js             synthesised sound effects, no audio files
    input.js             keyboard input for two players on one keyboard
    fighter.js           one fighter: state machine, moves, hitboxes, block, KO
    combat.js            hit resolution: block, counter hits, chip, meter, hitstop
    cpu.js               the CPU brain (walk in, poke, block, spend meter)
    particles.js         hit sparks, dust, the knockout burst
    world.js             the match: rounds, clock, hitstop, shake, slow motion
    render.js            the stage, the two vector fighters, HUD, banners, screens
    shots.js             scripted scenes for the dossier screenshots
    main.js              the game loop, screens, and ?shot= staged mode
screenshots/              1-fight.jpg (cover) · 2-title.jpg · 3-special.jpg · 4-ko.jpg
vendor/makefun-game.ts    the kit's dossier library, unchanged
```

The game is plain static files — no build step, no library, no network request. Every fighter is drawn from vector shapes in code; nothing here copies an existing commercial game.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
