// Screenshot scenes: real game states, painted by the game's own code.
// Browser: game/index.html?shot=hero|districts|winter|ledger&seed=1
// Headless: node tools/render-shots.mjs

import { SCENES, MODES } from './data.js';
import { createState, startScene, mark, useHint, rankFor } from './game.js';
import { drawPlay, drawSelect, drawProgress } from './ui.js';

function foundFirst(st, count) {
  // Mark the first `count` changes through the real rules, so rings,
  // score, streak and the counter are exactly what a player would see.
  for (let i = 0; i < count; i++) {
    const d = st.built.diffs[i];
    const spot = d.type === 'moved' ? d.spots[0] : d.spots[0];
    mark(st, 0, spot[0], spot[1], 0);
  }
}

export function renderShot(ctx, name, t = 1.2) {
  const st = createState();
  st.totalFound = 0; st.scenesDone = 0; st.byType = {}; st.rank = rankFor(0);
  if (name === 'hero') {
    startScene(st, SCENES[0], MODES[1]); // Lantern Market 1, Timed Lanterns
    st.timeLeft = 96;
    foundFirst(st, 4);
    st.message = 'Found: a lantern changed colour. Five still hide.';
    st.cursor = { p: 1, x: 402, y: 300 };
    drawPlay(ctx, st, t);
  } else if (name === 'districts') {
    st.districtSel = 0;
    st.mode = MODES[0];
    drawSelect(ctx, st);
  } else if (name === 'winter') {
    const winter = SCENES.filter((s) => s.district === 'winter');
    startScene(st, winter[winter.length - 1], MODES[1]); // hardest scene, Timed Lanterns
    st.timeLeft = 141;
    foundFirst(st, 7);
    st.hints = 2; // show a firefly hint in action
    useHint(st);
    st.message = 'Winter Market, last scene: 12 changes, snow over everything.';
    st.cursor = null;
    drawPlay(ctx, st, t);
  } else if (name === 'ledger') {
    st.totalFound = 214; st.scenesDone = 31; st.hints = 4;
    st.byType = { moved: 41, vanished: 38, appeared: 35, recoloured: 39, resized: 33, swapped: 28 };
    st.rank = rankFor(st.totalFound);
    drawProgress(ctx, st);
  } else {
    throw new Error(`unknown shot ${name}`);
  }
}
