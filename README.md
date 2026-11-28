# Gravitopia

A complete original browser voxel sandbox about a sky of floating isles — where gravity can
turn around. Built with three.js, no build step, no network calls, no audio or image files:
every texture is painted procedurally at load time and every sound is synthesised with WebAudio.

## Play

Open `game/index.html` in desktop Chrome. That is the whole game; three.js is vendored locally.

- **WASD** walk, **mouse** look (pointer lock), **Space** jump
- **1–5** pick a tool (pickaxe, axe, shovel, sword, bow), **left click** use it, **right click** place
  the selected block, **Q/E** or the wheel cycles the nine building blocks
- **G** flips gravity near a glowing flip gate. Walk through a gate ring to flip too.
- **H** asks Rustle the dog for a hint (5 s cooldown), **M** mutes the ambient music.
- Rope bridges and floating stepping stones link every isle into one walkable network; flowers, rabbits and a
  friendly dog live among them. Collecting a glowshard also releases a floating heart that
  restores one of your three hearts when you walk into it.
- Under every isle is a flip zone: step into it and you fall **up**, land on the underside and
  walk, mine and build there. Leave the underside and gravity settles back down.
- **Goal:** mine all **10 glowshards** — some are hidden on the underside of the isles.
- **Fail:** 3 hearts. Falling into the void in either direction costs one heart and returns you
  to the home isle; lose all three and the run ends.

## Files

- `game/index.html` — the playable game, classic scripts so it opens straight from disk.
- `game/js/` — blocks, procedural textures, tools and projectiles, world generation, mesher,
  player physics, effects, flowers/bridges/hearts, critters, first-person hand, audio, HUD and
  the game loop.
- `game/vendor/three.min.js` — three.js r187, bundled locally.
- `screenshots/` — four real renders: title, gameplay, a flipped-gravity underside and victory.
- `main.ts` — the make.fun hand-in program (Node 22): copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the kit's `buildDossier`.
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged.

## Hand in

```
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Originality

Gravitopia, its isles and its palette are original: Skygrass, Cloudstone, Deeprock, Skywood,
Leafpuff, Blossomleaf, Amberstone, Mistglass, Sunstone and Glowshard. All art is generated from
code and all sound is synthesised; no third-party game assets are used.
