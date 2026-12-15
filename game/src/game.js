// Game state and rules: marking changes, streaks, firefly hints,
// mistake penalties, modes, ranks and the daily seeded twin.

import { SCENES, MODES, RANKS } from './data.js';
import { buildScene, PANEL_W, PANEL_H } from './scene.js';
import { PANELS } from './ui.js';

export function rankFor(totalFound) {
  let rank = RANKS[0];
  for (const r of RANKS) if (totalFound >= r.need) rank = r;
  return rank;
}

export function dailySceneId(date = new Date()) {
  const key = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  return (key % SCENES.length) + 1;
}

export function createState() {
  const st = {
    screen: 'title', mode: MODES[0], districtSel: 0,
    sceneDef: SCENES[0], built: null, found: new Set(), foundOrder: [],
    score: 0, streak: 0, bestStreak: 0, mistakes: 0, hints: 3,
    timeLeft: 0, message: '', hintSpot: null, miss: null,
    cursor: { p: 0, x: PANEL_W / 2, y: PANEL_H / 2 }, zoom: false,
    totalFound: 0, scenesDone: 0, byType: {}, lastEvent: '', rank: RANKS[0],
    startedAt: 0,
  };
  loadProgress(st);
  startScene(st, SCENES[0], MODES[0]);
  st.screen = 'title';
  return st;
}

function loadProgress(st) {
  try {
    const raw = globalThis.localStorage?.getItem('twin-lanterns');
    if (!raw) return;
    const saved = JSON.parse(raw);
    st.totalFound = saved.totalFound ?? 0;
    st.scenesDone = saved.scenesDone ?? 0;
    st.byType = saved.byType ?? {};
    st.rank = rankFor(st.totalFound);
  } catch { /* offline private mode: progress just does not persist */ }
}
export function saveProgress(st) {
  try {
    globalThis.localStorage?.setItem('twin-lanterns', JSON.stringify({
      totalFound: st.totalFound, scenesDone: st.scenesDone, byType: st.byType,
    }));
  } catch { /* see loadProgress */ }
}

export function startScene(st, sceneDef, mode = st.mode) {
  st.sceneDef = sceneDef;
  st.mode = mode;
  st.built = buildScene(sceneDef);
  st.found = new Set();
  st.foundOrder = [];
  st.streak = 0; st.bestStreak = 0; st.mistakes = 0;
  st.hints = mode.hints;
  st.timeLeft = mode.time;
  st.hintSpot = null; st.miss = null; st.lastEvent = '';
  st.message = `${sceneDef.name}: ${st.built.diffs.length} things changed in one hour.`;
  st.screen = 'play';
  st.startedAt = performance.now?.() ?? Date.now();
  return st;
}

export function nextScene(st) {
  const next = SCENES[st.sceneDef.id % SCENES.length];
  return startScene(st, next, st.mode);
}

export function panelAt(px, py) {
  for (let p = 0; p < 2; p++) {
    const x = px - PANELS[p].x, y = py - PANELS[p].y;
    if (x >= 0 && x < PANEL_W && y >= 0 && y < PANEL_H) return { p, x, y };
  }
  return null;
}

// Mark a point in either picture. Returns 'found' | 'miss' | 'again'.
export function mark(st, p, x, y, t = 0) {
  if (st.screen !== 'play') return 'again';
  const diffs = st.built.diffs;
  // Prefer an unfound change: rings may overlap in the hardest scenes,
  // and an already-found neighbour must never swallow the click.
  const order = diffs.map((_, i) => i).sort((a, b) => Number(st.found.has(a)) - Number(st.found.has(b)));
  for (const i of order) {
    const d = diffs[i];
    const spots = d.type === 'moved'
      ? [d.spots[p]]
      : d.spots;
    if (spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) <= d.r + 10)) {
      if (st.found.has(i)) return 'again';
      st.found.add(i);
      st.foundOrder.push(i);
      st.streak += 1;
      st.bestStreak = Math.max(st.bestStreak, st.streak);
      st.score += 100 + (st.streak - 1) * 25;
      if (st.streak % 3 === 0 && st.mode.id !== 'master') {
        st.hints += 1;
        st.message = `Streak x${st.streak}: a firefly joins your jar.`;
      } else {
        st.message = `Found: ${d.event}.`;
      }
      st.lastEvent = d.event;
      st.totalFound += 1;
      st.byType[d.type] = (st.byType[d.type] ?? 0) + 1;
      st.rank = rankFor(st.totalFound);
      if (st.hintSpot && Math.hypot(st.hintSpot[1] - x, st.hintSpot[2] - y) < 90) st.hintSpot = null;
      if (st.found.size === diffs.length) {
        st.screen = 'won';
        st.scenesDone += 1;
        st.score += st.hints * 50 + Math.max(0, Math.floor(st.timeLeft)) * 2;
      }
      saveProgress(st);
      return 'found';
    }
  }
  st.mistakes += 1;
  st.streak = 0;
  st.miss = { p, x, y, t };
  if (st.mode.penalty) {
    st.timeLeft = Math.max(0, st.timeLeft - st.mode.penalty);
    st.message = `That hour changed nothing there. -${st.mode.penalty}s.`;
  } else {
    st.message = 'That hour changed nothing there. Keep looking.';
  }
  st.score = Math.max(0, st.score - 20);
  return 'miss';
}

export function useHint(st) {
  if (st.screen !== 'play' || st.hints <= 0) {
    if (st.mode.id === 'master') st.message = 'No-Hint Master: the fireflies stay home.';
    else if (st.hints <= 0) st.message = 'Your jar is empty. A streak of 3 earns a firefly.';
    return false;
  }
  const unfound = st.built.diffs.map((d, i) => i).filter((i) => !st.found.has(i));
  if (!unfound.length) return false;
  const i = unfound[Math.floor(Math.random() * unfound.length)];
  const d = st.built.diffs[i];
  const spot = d.type === 'moved' ? d.spots[1] : d.spots[0];
  st.hintSpot = [d.type === 'moved' ? 1 : 0, spot[0], spot[1]];
  st.hints -= 1;
  st.score = Math.max(0, st.score - 30);
  st.message = 'A firefly circles something the night changed.';
  return true;
}

export function tick(st, dt) {
  if (st.screen !== 'play' || !st.mode.time) return;
  st.timeLeft -= dt;
  if (st.timeLeft <= 0) {
    st.timeLeft = 0;
    st.message = 'The last lantern died. Press N to try the hour again.';
    st.screen = 'won'; // reveal screen doubles as the hour's end card
    st.lastEvent = `${st.built.diffs.length - st.found.size} changes stayed hidden`;
  }
}
