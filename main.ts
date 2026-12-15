// TWIN LANTERNS — the second picture is the same night market, one hour
// later: find what the night changed.
// A complete spot-the-difference game: 7 districts, 100 scenes with
// 5-12 story-event differences each (a lantern lit, a cat gone, a boat
// departed), 4 modes (Story Hour, Timed Lanterns, No-Hint Master, the
// seeded Daily Twin), 12 ranks, firefly hints, streak scoring, mistake
// penalties and a zoom lens. The game is static files under game/
// (game/index.html plays offline in a desktop browser, keyboard and
// mouse, no network request); this program hands it in. It copies game/
// and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Screenshots are real renders of the game's own painting code: in a
// browser at game/index.html?shot=hero|districts|winter|ledger&seed=1,
// or headlessly with `node tools/render-shots.mjs`, which runs the same
// scene code on a standard-library rasterizer. Play it with any static
// server, e.g. `python3 -m http.server -d game 8080`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
// @ts-ignore: plain JS game data, shared with the browser game.
import { CATALOGUE, SCENES } from './game/src/data.js';
// @ts-ignore: plain JS scene builder, shared with the browser game.
import { buildScene } from './game/src/scene.js';

// The catalogue the title claims, verified from the game's own data
// before anything is handed in: 7 districts, 100 scenes, 4 modes,
// 12 ranks, 6 kinds of change, 36 story events, 5-12 differences a
// scene, and every one of the 100 scenes really builds that many.
const expected = {
  districts: 7, scenes: 100, modes: 4, ranks: 12,
  diffTypes: 6, events: 36, minDiffs: 5, maxDiffs: 12,
};
for (const [key, want] of Object.entries(expected)) {
  if (CATALOGUE[key] !== want) {
    console.error(`main.ts: catalogue check failed: ${key} is ${CATALOGUE[key]}, expected ${want}`);
    process.exit(1);
  }
}
// The cover scene is the showcase "long hour": exactly 9 changes, so
// screenshot 1 can honestly read "4 of 9 found, 5 still hiding".
if (SCENES[0].diffs !== 9) {
  console.error(`main.ts: hero scene has ${SCENES[0].diffs} differences, expected 9`);
  process.exit(1);
}
let totalDiffs = 0;
for (const scene of SCENES) {
  const built = buildScene(scene);
  if (built.diffs.length !== scene.diffs) {
    console.error(`main.ts: scene ${scene.id} built ${built.diffs.length} differences, expected ${scene.diffs}`);
    process.exit(1);
  }
  totalDiffs += built.diffs.length;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: dossier text, screenshot count and
// size (256 KiB each), and the game tree's file/byte/path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Write /output first: the grader's repo mount is read-only, so nothing
// may be written beside this file before the hand-in is safely out.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`TWIN LANTERNS handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes, ${totalDiffs} differences across 100 scenes) written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
