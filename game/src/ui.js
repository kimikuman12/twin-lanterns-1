// Screens and HUD. The play screen is deliberately quiet: two pictures,
// one counter, and the rings of what the night changed.

import { DISTRICTS, MODES, RANKS, DIFF_TYPES, SCENES } from './data.js';
import { buildScene, paintPanel, PANEL_W, PANEL_H, diffTypeName } from './scene.js';

export const W = 1280;
export const H = 720;
export const PANELS = [{ x: 36, y: 118 }, { x: 674, y: 118 }];

const INK = '#f7ead0';
const DIM = '#c9b8d9';
const GOLD = '#ffd166';

export function text(ctx, str, x, y, size, color = INK, align = 'left', bold = true) {
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function pill(ctx, x, y, w, h, fill) {
  ctx.beginPath();
  const r = h / 2;
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function bg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#17102e'); g.addColorStop(0.6, '#241238'); g.addColorStop(1, '#120a24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 97) % 640;
    ctx.save(); ctx.globalAlpha = 0.25 + (i % 5) * 0.12;
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6dd'; ctx.fill(); ctx.restore();
  }
}

export function ringSpots(diff) {
  if (diff.type === 'moved') return [[0, diff.spots[0]], [1, diff.spots[1]]];
  const out = [];
  for (const spot of diff.spots) { out.push([0, spot]); out.push([1, spot]); }
  return out;
}

function drawRing(ctx, x, y, r, n, pulse) {
  ctx.save();
  ctx.globalAlpha = 0.35 + pulse * 0.2;
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 9; ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  // numbered lantern badge on the ring
  const bx = x + r * 0.72, by = y - r * 0.72;
  ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5d5d'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, String(n), bx, by + 1, 17, '#fff', 'center');
  ctx.restore();
}

export function drawPlay(ctx, st, t = 0) {
  bg(ctx);
  const { built, sceneDef } = st;
  const total = built.diffs.length;
  const found = st.found.size;
  // Header: name, the one-sentence twist, the counter.
  text(ctx, 'TWIN LANTERNS', 40, 34, 32, GOLD);
  text(ctx, 'same place, one hour later', 42, 70, 18, DIM, 'left', false);
  text(ctx, 'find what the night changed', 42, 94, 18, DIM, 'left', false);
  const counter = `${found} of ${total} found · ${total - found} still hiding`;
  pill(ctx, W / 2 - 272, 22, 544, 56, 'rgba(255,209,102,0.18)');
  text(ctx, counter, W / 2, 51, 29, '#fff3d6', 'center');
  const mins = Math.max(0, Math.floor(st.timeLeft / 60));
  const secs = Math.max(0, Math.floor(st.timeLeft % 60));
  const clock = st.mode.time ? `${mins}:${String(secs).padStart(2, '0')}` : 'no clock';
  text(ctx, `${st.mode.name}`, W - 40, 32, 21, INK, 'right');
  text(ctx, `score ${st.score} · ${clock}`, W - 40, 62, 19, DIM, 'right', false);
  text(ctx, `fireflies ${st.hints} · scene ${sceneDef.id}/100`, W - 40, 90, 17, DIM, 'right', false);

  // The twin pictures.
  for (let p = 0; p < 2; p++) {
    const { x, y } = PANELS[p];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 24;
    roundRect(ctx, x - 5, y - 5, PANEL_W + 10, PANEL_H + 10, 18, '#0d0a24');
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, PANEL_W, PANEL_H); ctx.clip();
    ctx.translate(x, y);
    paintPanel(ctx, built, p === 1, sceneDef.seed);
    ctx.restore();
    ctx.strokeStyle = p === 0 ? 'rgba(255,179,71,0.75)' : 'rgba(155,140,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.rect(x, y, PANEL_W, PANEL_H); ctx.stroke();
    const label = p === 0 ? built.district.hour : 'ONE HOUR LATER';
    pill(ctx, x + 14, y + 14, p === 0 ? 92 : 208, 38, 'rgba(13,10,36,0.78)');
    text(ctx, label, x + 14 + (p === 0 ? 46 : 104), y + 34, 20, p === 0 ? '#ffb347' : '#c9b8ff', 'center');
  }
  // Rings on both pictures for everything found so far.
  let n = 0;
  for (const di of st.foundOrder) {
    n += 1;
    const diff = built.diffs[di];
    for (const [p, [sx, sy]] of ringSpots(diff)) {
      drawRing(ctx, PANELS[p].x + sx, PANELS[p].y + sy, diff.r, n, Math.sin(t * 3 + n) * 0.5 + 0.5);
    }
  }
  // A firefly hint: a drifting glow around one unfound change.
  if (st.hintSpot) {
    const [p, sx, sy] = st.hintSpot;
    const cx = PANELS[p].x + sx, cy = PANELS[p].y + sy;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 92);
    g.addColorStop(0, 'rgba(255,240,170,0.85)'); g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 92, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 10; i++) {
      const a = t * 1.6 + (i * Math.PI * 2) / 10;
      const rr = 52 + Math.sin(t * 4 + i) * 9;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0aa'; ctx.fill();
    }
    pill(ctx, Math.max(190, Math.min(W - 190, cx)) - 176, cy + 76, 352, 36, 'rgba(13,10,36,0.85)');
    text(ctx, 'a firefly is circling something', Math.max(190, Math.min(W - 190, cx)), cy + 95, 17, '#fff0aa', 'center', false);
  }
  // Mistake mark.
  if (st.miss && t - st.miss.t < 0.8) {
    const { p, x, y } = st.miss;
    const cx = PANELS[p].x + x, cy = PANELS[p].y + y;
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 16); ctx.lineTo(cx + 16, cy + 16);
    ctx.moveTo(cx + 16, cy - 16); ctx.lineTo(cx - 16, cy + 16);
    ctx.stroke();
  }
  // Keyboard cursor / zoom lens.
  if (st.cursor) {
    const { p, x, y } = st.cursor;
    const cx = PANELS[p].x + x, cy = PANELS[p].y + y;
    if (st.zoom) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 118, 0, Math.PI * 2); ctx.clip();
      ctx.translate(cx, cy); ctx.scale(1.9, 1.9); ctx.translate(-x, -y);
      paintPanel(ctx, built, p === 1, sceneDef.seed);
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.stroke();
      text(ctx, 'lens x1.9', cx, cy + 138, 16, GOLD, 'center', false);
    }
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
  }
  // Footer: story line + controls, kept to one quiet row each.
  if (st.message) text(ctx, st.message, W / 2, 652, 22, '#ffe9b8', 'center', false);
  text(ctx, 'click either picture · H hint · Z lens · M districts · P ledger · N next',
    W / 2, 692, 17, DIM, 'center', false);
  if (st.screen === 'won') drawWon(ctx, st);
  if (st.screen === 'title') drawTitle(ctx, st);
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(10,6,26,0.72)';
  ctx.fillRect(0, 0, W, H);
}
function drawTitle(ctx, st) {
  overlay(ctx);
  text(ctx, 'TWIN LANTERNS', W / 2, 238, 76, GOLD, 'center');
  text(ctx, 'The second picture is the same night market, one hour later.', W / 2, 308, 27, INK, 'center', false);
  text(ctx, 'Find what the night changed: a lantern lit, a cat gone, a boat departed.', W / 2, 346, 23, DIM, 'center', false);
  pill(ctx, W / 2 - 190, 398, 380, 62, '#ff5d5d');
  text(ctx, 'CLICK OR PRESS ENTER TO PLAY', W / 2, 430, 22, '#fff', 'center');
  text(ctx, '7 districts · 100 scenes · 5-12 changes a scene · 4 modes · 12 ranks', W / 2, 512, 21, DIM, 'center', false);
  text(ctx, `rank: ${st.rank.name} · ${st.totalFound} changes found so far`, W / 2, 548, 19, DIM, 'center', false);
}
function drawWon(ctx, st) {
  overlay(ctx);
  text(ctx, 'THE WHOLE HOUR, ACCOUNTED FOR', W / 2, 252, 46, GOLD, 'center');
  text(ctx, `Every change found in ${st.sceneDef.name}. The night keeps no secrets from you.`, W / 2, 312, 23, INK, 'center', false);
  text(ctx, `score ${st.score} · best streak x${st.bestStreak} · mistakes ${st.mistakes} · fireflies left ${st.hints}`, W / 2, 356, 22, DIM, 'center', false);
  text(ctx, st.lastEvent ? `last change: ${st.lastEvent}` : '', W / 2, 394, 21, '#ffe9b8', 'center', false);
  pill(ctx, W / 2 - 220, 438, 440, 62, '#ff5d5d');
  text(ctx, 'ENTER: NEXT SCENE · M: DISTRICTS', W / 2, 470, 22, '#fff', 'center');
}

const miniCache = new Map();
function miniScene(districtIndex) {
  if (!miniCache.has(districtIndex)) {
    const def = SCENES.find((s) => s.districtIndex === districtIndex);
    miniCache.set(districtIndex, { def, built: buildScene(def) });
  }
  return miniCache.get(districtIndex);
}

export function drawSelect(ctx, st) {
  bg(ctx);
  text(ctx, 'SEVEN DISTRICTS, ONE HUNDRED HOURS', 48, 48, 36, GOLD);
  text(ctx, 'Each district at dusk, and one hour later. 100 scenes, 5-12 changes each.',
    50, 88, 20, DIM, 'left', false);
  DISTRICTS.forEach((d, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 48 + col * 304, y = 118 + row * 238;
    const w = 284, h = 218;
    const sel = st.districtSel === i;
    roundRect(ctx, x, y, w, h, 16, sel ? 'rgba(255,209,102,0.20)' : 'rgba(255,255,255,0.06)');
    if (sel) { ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke(); }
    const { def, built } = miniScene(i);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 10, y + 10, w - 20, 128); ctx.clip();
    ctx.translate(x + 10, y + 10); ctx.scale((w - 20) / PANEL_W, 170 / PANEL_H);
    paintPanel(ctx, built, i % 2 === 1, def.seed);
    ctx.restore();
    const count = SCENES.filter((s) => s.districtIndex === i).length;
    text(ctx, d.name, x + 16, y + 154, 22, INK);
    text(ctx, d.blurb, x + 16, y + 180, 16, DIM, 'left', false);
    text(ctx, `${count} scenes · from ${d.hour}`, x + 16, y + 202, 15, GOLD, 'left', false);
  });
  // Modes row.
  const y = 612;
  MODES.forEach((m, i) => {
    const x = 48 + i * 304, w = 284;
    const sel = st.mode.id === m.id;
    pill(ctx, x, y, w, 54, sel ? '#ff5d5d' : 'rgba(255,255,255,0.10)');
    text(ctx, `${i + 1} · ${m.name}`, x + w / 2, y + 20, 20, '#fff', 'center');
    text(ctx, m.desc, x + w / 2, y + 42, 14, sel ? '#ffe9b8' : DIM, 'center', false);
  });
  text(ctx, 'arrows choose · Enter play · 1-4 mode · P ledger', W / 2, 696, 17, DIM, 'center', false);
}

export function drawProgress(ctx, st) {
  bg(ctx);
  text(ctx, 'THE KEEPER\'S LEDGER', 48, 48, 36, GOLD);
  text(ctx, `${st.totalFound} changes found · ${st.scenesDone} scenes finished · rank ${st.rank.name}`,
    50, 88, 20, DIM, 'left', false);
  // Ranks ladder.
  roundRect(ctx, 48, 118, 560, 470, 16, 'rgba(255,255,255,0.06)');
  text(ctx, '12 RANKS OF THE SECOND HOUR', 76, 148, 21, GOLD);
  RANKS.forEach((r, i) => {
    const y = 186 + i * 33;
    const reached = st.totalFound >= r.need;
    const current = st.rank.name === r.name;
    ctx.beginPath(); ctx.arc(92, y, current ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = reached ? GOLD : 'rgba(255,255,255,0.18)'; ctx.fill();
    text(ctx, r.name, 116, y, 19, current ? '#fff3d6' : reached ? INK : DIM, 'left', current);
    text(ctx, `${r.need} found`, 580, y, 16, DIM, 'right', false);
  });
  // Change catalogue + firefly economy.
  roundRect(ctx, 640, 118, 592, 470, 16, 'rgba(255,255,255,0.06)');
  text(ctx, '6 KINDS OF CHANGE THE NIGHT MAKES', 668, 148, 21, GOLD);
  DIFF_TYPES.forEach((d, i) => {
    const y = 192 + i * 52;
    text(ctx, d.name, 668, y, 21, INK);
    text(ctx, d.desc, 668, y + 24, 16, DIM, 'left', false);
    text(ctx, `x${st.byType[d.id] ?? 0}`, 1204, y + 8, 22, GOLD, 'right');
  });
  const fy = 522;
  text(ctx, `Fireflies: ${st.hints} in your jar. Streaks earn more;`, 668, fy, 18, '#fff0aa', 'left', false);
  text(ctx, 'a hint circles a change, never names it.', 668, fy + 28, 18, '#fff0aa', 'left', false);
  // Next-rank progress bar.
  const next = RANKS.find((r) => r.need > st.totalFound);
  if (next) {
    const prev = st.rank.need;
    const frac = Math.min(1, (st.totalFound - prev) / Math.max(1, next.need - prev));
    roundRect(ctx, 48, 612, 1184, 26, 13, 'rgba(255,255,255,0.10)');
    if (frac > 0) roundRect(ctx, 48, 612, Math.max(26, 1184 * frac), 26, 13, '#ff5d5d');
    text(ctx, `${st.totalFound} / ${next.need} to ${next.name}`, W / 2, 625, 17, '#fff', 'center');
  }
  text(ctx, 'P or Esc: back to the pictures · M: districts', W / 2, 676, 17, DIM, 'center', false);
}

export { diffTypeName };
