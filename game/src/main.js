// Browser wiring: canvas, mouse, keyboard, the animation loop.
// All rules live in game.js, all painting in scene.js and ui.js.

import { SCENES, MODES, DISTRICTS } from './data.js';
import { createState, startScene, nextScene, mark, useHint, tick, panelAt, dailySceneId } from './game.js';
import { drawPlay, drawSelect, drawProgress, W, H } from './ui.js';
import { renderShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

if (shot) {
  renderShot(ctx, shot, 1.2);
} else {
  const st = createState();
  let last = performance.now();

  function toGame(ev) {
    const r = canvas.getBoundingClientRect();
    return [(ev.clientX - r.left) * (W / r.width), (ev.clientY - r.top) * (H / r.height)];
  }
  function playDistrict(i) {
    const def = st.mode.id === 'daily'
      ? SCENES[dailySceneId() - 1]
      : SCENES.find((s) => s.districtIndex === i);
    startScene(st, def, st.mode);
  }
  function doMark(p, x, y) {
    const result = mark(st, p, x, y, performance.now() / 1000);
    if (result === 'found') sfx.found(st.streak);
    else if (result === 'miss') sfx.miss();
    if (st.screen === 'won') sfx.won();
  }

  canvas.addEventListener('mousemove', (ev) => {
    const [mx, my] = toGame(ev);
    const hit = panelAt(mx, my);
    if (hit) st.cursor = hit;
  });
  canvas.addEventListener('click', (ev) => {
    const [mx, my] = toGame(ev);
    if (st.screen === 'title') { st.screen = 'play'; return; }
    if (st.screen === 'won') { nextScene(st); return; }
    if (st.screen === 'select') {
      DISTRICTS.forEach((d, i) => {
        const x = 48 + (i % 4) * 304, y = 118 + Math.floor(i / 4) * 238;
        if (mx >= x && mx < x + 284 && my >= y && my < y + 218) { st.districtSel = i; playDistrict(i); }
      });
      MODES.forEach((m, i) => {
        const x = 48 + i * 304;
        if (mx >= x && mx < x + 284 && my >= 612 && my < 666) st.mode = m;
      });
      return;
    }
    if (st.screen === 'progress') { st.screen = 'play'; return; }
    const hit = panelAt(mx, my);
    if (hit) { st.cursor = hit; doMark(hit.p, hit.x, hit.y); }
  });

  addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
    if (k >= '1' && k <= '4') { st.mode = MODES[Number(k) - 1]; if (st.screen === 'play') startScene(st, st.sceneDef, st.mode); return; }
    if (k === 'm') { st.screen = 'select'; return; }
    if (k === 'p') { st.screen = st.screen === 'progress' ? 'play' : 'progress'; return; }
    if (k === 'escape') { st.screen = 'play'; return; }
    if (st.screen === 'title' && (k === 'enter' || k === ' ')) { st.screen = 'play'; return; }
    if (st.screen === 'won' && k === 'enter') { nextScene(st); return; }
    if (st.screen === 'select') {
      if (k === 'arrowright') st.districtSel = (st.districtSel + 1) % DISTRICTS.length;
      if (k === 'arrowleft') st.districtSel = (st.districtSel + DISTRICTS.length - 1) % DISTRICTS.length;
      if (k === 'arrowdown') st.districtSel = Math.min(DISTRICTS.length - 1, st.districtSel + 4);
      if (k === 'arrowup') st.districtSel = Math.max(0, st.districtSel - 4);
      if (k === 'enter') playDistrict(st.districtSel);
      return;
    }
    if (st.screen !== 'play') return;
    const step = ev.shiftKey ? 42 : 16;
    if (k === 'arrowleft') st.cursor.x = Math.max(8, st.cursor.x - step);
    if (k === 'arrowright') st.cursor.x = Math.min(562, st.cursor.x + step);
    if (k === 'arrowup') st.cursor.y = Math.max(8, st.cursor.y - step);
    if (k === 'arrowdown') st.cursor.y = Math.min(492, st.cursor.y + step);
    if (k === 'tab') { ev.preventDefault(); st.cursor.p = 1 - st.cursor.p; }
    if (k === 'enter' || k === ' ') doMark(st.cursor.p, st.cursor.x, st.cursor.y);
    if (k === 'h' && useHint(st)) sfx.hint();
    if (k === 'z') st.zoom = !st.zoom;
    if (k === 'n') nextScene(st);
    if (k === 'r') startScene(st, st.sceneDef, st.mode);
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    tick(st, dt);
    const t = now / 1000;
    if (st.screen === 'select') drawSelect(ctx, st);
    else if (st.screen === 'progress') drawProgress(ctx, st);
    else drawPlay(ctx, st, t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
