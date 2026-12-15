// Scene generation and painting. One seeded layout per scene; the second
// picture is the same place one hour later, changed by story events.
// The same painting code draws in the browser and in headless screenshots.

import { DISTRICTS, EVENTS, DIFF_TYPES } from './data.js';

export const PANEL_W = 570;
export const PANEL_H = 500;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTE = ['#ff5d5d', '#ffb347', '#ffd166', '#7bd88a', '#4ecdc4', '#5b8def', '#c77dff', '#ff8fab'];
const KINDS_BY_DISTRICT = {
  market: ['lantern', 'stall', 'cat', 'jar', 'sign', 'umbrella', 'banner', 'teapot', 'balloon', 'lantern', 'stall', 'jar'],
  harbour: ['lantern', 'boat', 'cat', 'jar', 'sign', 'banner', 'fish', 'lantern', 'boat', 'drum', 'balloon', 'window'],
  temple: ['lantern', 'banner', 'drum', 'cat', 'sign', 'kite', 'jar', 'lantern', 'umbrella', 'window', 'balloon', 'stall'],
  tea: ['window', 'teapot', 'cat', 'lantern', 'sign', 'jar', 'umbrella', 'window', 'banner', 'stall', 'balloon', 'lantern'],
  river: ['boat', 'lantern', 'fish', 'cat', 'banner', 'jar', 'kite', 'boat', 'lantern', 'sign', 'balloon', 'drum'],
  rooftop: ['kite', 'cat', 'lantern', 'window', 'banner', 'balloon', 'sign', 'umbrella', 'lantern', 'jar', 'drum', 'kite'],
  winter: ['lantern', 'stall', 'tree', 'cat', 'sign', 'jar', 'umbrella', 'banner', 'tree', 'teapot', 'balloon', 'window'],
};
const SKY_KINDS = new Set(['kite', 'balloon', 'banner', 'lantern']);
const GROUND_KINDS = new Set(['stall', 'cat', 'boat', 'tree', 'drum']);

export function buildScene(sceneDef) {
  const district = DISTRICTS[sceneDef.districtIndex];
  const rand = rng(sceneDef.seed);
  const kinds = KINDS_BY_DISTRICT[district.id];
  const els = [];
  // The hero: a big cat owns the middle of the first market scene.
  if (sceneDef.id === 1) {
    els.push({ kind: 'cat', x: 285, y: 378, s: 1.35, color: '#f2a65a', flip: 1, hero: true });
    els.push({ kind: 'lantern', x: 96, y: 128, s: 1.15, color: '#ff5d5d', flip: 1 });
    els.push({ kind: 'lantern', x: 474, y: 120, s: 1.15, color: '#ffd166', flip: -1 });
    els.push({ kind: 'stall', x: 112, y: 404, s: 0.95, color: '#4ecdc4', flip: 1 });
    els.push({ kind: 'stall', x: 458, y: 404, s: 0.95, color: '#ff8fab', flip: -1 });
  }
  let guard = 0;
  while (els.length < sceneDef.props && guard++ < 900) {
    let kind = kinds[Math.floor(rand() * kinds.length)];
    if (sceneDef.id === 1 && kind === 'cat') kind = 'lantern'; // one hero cat only
    const x = 52 + rand() * (PANEL_W - 104);
    let y;
    if (SKY_KINDS.has(kind)) y = 62 + rand() * 150;
    else if (GROUND_KINDS.has(kind)) y = 404 + rand() * 40;
    else y = 205 + rand() * 190;
    if (els.some((e) => Math.hypot(e.x - x, e.y - y) < 86)) continue;
    els.push({
      kind, x, y, s: 0.58 + rand() * 0.34,
      color: PALETTE[Math.floor(rand() * PALETTE.length)],
      flip: rand() < 0.5 ? -1 : 1, seed: Math.floor(rand() * 1e9),
    });
  }
  // Choose the changes the night works. Spread them across the picture.
  const right = els.map((e) => ({ ...e }));
  const diffs = [];
  const order = els.map((_, i) => i).sort(() => rand() - 0.5);
  if (sceneDef.id === 1) { // cat, big lantern, stall, lantern first: legible story
    const heroOrder = [0, 1, 3, 2, 4];
    order.sort((a, b) => {
      const ia = heroOrder.indexOf(a), ib = heroOrder.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }
  const typeCycle = ['moved', 'recoloured', 'vanished', 'appeared', 'resized', 'swapped'];
  const used = new Set();
  // Spread changes widely first; relax spacing on later passes so every
  // scene really carries its promised 5-12 differences.
  for (const spacing of [88, 66, 46, 0]) {
   for (const idx of order) {
    if (diffs.length >= sceneDef.diffs) break;
    if (used.has(idx) || !els[idx]) continue;
    const el = els[idx];
    if (diffs.some((d) => d.spots.some(([sx, sy]) => Math.hypot(sx - el.x, sy - el.y) < spacing))) continue;
    used.add(idx);
    let type = typeCycle[diffs.length % typeCycle.length];
    if (sceneDef.id === 1 && diffs.length === 0) type = 'moved';       // the cat
    if (sceneDef.id === 1 && diffs.length === 1) type = 'recoloured';  // big lantern
    if (sceneDef.id === 1 && diffs.length === 2) type = 'vanished';    // stall closed
    if (sceneDef.id === 1 && diffs.length === 3) type = 'resized';     // lantern grew
    const event = EVENTS[(sceneDef.seed + diffs.length * 7) % EVENTS.length];
    const r = el.hero ? 62 : 40;
    if (type === 'moved') {
      const dx = (el.x < PANEL_W / 2 ? 1 : -1) * (64 + rand() * 40);
      const dy = (rand() - 0.5) * 46;
      right[idx] = { ...el, x: el.x + dx, y: el.y + dy };
      diffs.push({ type, event, r, spots: [[el.x, el.y], [el.x + dx, el.y + dy]] });
    } else if (type === 'vanished') {
      right[idx] = null;
      diffs.push({ type, event, r, spots: [[el.x, el.y]] });
    } else if (type === 'appeared') {
      const fresh = { ...el, x: 60 + rand() * (PANEL_W - 120), y: el.y, color: PALETTE[Math.floor(rand() * PALETTE.length)] };
      els[idx] = null; right[idx] = fresh;
      diffs.push({ type, event, r, spots: [[fresh.x, fresh.y]] });
    } else if (type === 'recoloured') {
      const others = PALETTE.filter((c) => c !== el.color);
      right[idx] = { ...el, color: others[Math.floor(rand() * others.length)] };
      diffs.push({ type, event, r, spots: [[el.x, el.y]] });
    } else if (type === 'resized') {
      right[idx] = { ...el, s: el.s * (rand() < 0.5 ? 1.5 : 0.62) };
      diffs.push({ type, event, r: r + 8, spots: [[el.x, el.y]] });
    } else { // swapped with a distant partner
      const partner = els.findIndex((e, j) => j !== idx && !used.has(j) && e && right[j] && Math.hypot(e.x - el.x, e.y - el.y) > 210
        && !diffs.some((d) => d.spots.some(([sx, sy]) => Math.hypot(sx - e.x, sy - e.y) < spacing)));
      if (partner < 0) { // no partner: the night recolours it instead
        const others = PALETTE.filter((c) => c !== el.color);
        right[idx] = { ...el, color: others[Math.floor(rand() * others.length)] };
        diffs.push({ type: 'recoloured', event, r, spots: [[el.x, el.y]] });
        continue;
      }
      used.add(partner);
      const p = els[partner];
      right[idx] = { ...el, x: p.x, y: p.y };
      right[partner] = { ...p, x: el.x, y: el.y };
      diffs.push({ type, event, r, spots: [[el.x, el.y], [p.x, p.y]] });
    }
   }
  }
  return { district, left: els, right, diffs };
}

export function diffTypeName(id) {
  return DIFF_TYPES.find((d) => d.id === id)?.name ?? id;
}

// ---------- painting helpers ----------
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function line(ctx, x0, y0, x1, y1, color, w) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}
function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

// ---------- props (drawn at origin, scaled by s) ----------
function drawCat(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  ellipse(ctx, 0, 34, 46, 10, 'rgba(0,0,0,0.35)');
  // tail curling up
  ctx.beginPath(); ctx.moveTo(-34, 22);
  ctx.quadraticCurveTo(-62, 6, -52, -34);
  ctx.strokeStyle = e.color; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.stroke();
  circle(ctx, -52, -38, 8, '#ffd166');
  ellipse(ctx, 0, 8, 40, 34, e.color);                    // body
  ellipse(ctx, 6, 16, 24, 22, '#f4e9d8');                 // belly
  circle(ctx, 14, -30, 27, e.color);                      // head
  poly(ctx, [[-8, -48], [-2, -72], [10, -52]], e.color); // ears
  poly(ctx, [[24, -52], [38, -70], [40, -44]], e.color);
  poly(ctx, [[-3, -52], [0, -64], [6, -53]], '#ff8fab');
  poly(ctx, [[29, -52], [36, -62], [37, -48]], '#ff8fab');
  ellipse(ctx, 6, -32, 6, 8, '#ffd166');                  // eyes
  ellipse(ctx, 26, -32, 6, 8, '#ffd166');
  circle(ctx, 7, -31, 2.6, '#14102a'); circle(ctx, 27, -31, 2.6, '#14102a');
  poly(ctx, [[14, -22], [20, -22], [17, -17]], '#ff8fab'); // nose
  line(ctx, -16, -20, 2, -18, 'rgba(255,255,255,0.75)', 2);
  line(ctx, 30, -18, 48, -21, 'rgba(255,255,255,0.75)', 2);
  ellipse(ctx, -18, 38, 15, 8, e.color); ellipse(ctx, 24, 38, 15, 8, e.color); // paws
  circle(ctx, 17, -6, 7, '#ff5d5d');                      // collar bell
  circle(ctx, 17, -4, 2.5, '#ffd166');
  ctx.restore();
}
function drawLantern(ctx, e, later) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  glow(ctx, 0, 0, 74, e.color, later ? 0.5 : 0.38);
  line(ctx, 0, -86, 0, -30, 'rgba(20,16,42,0.8)', 3);
  ellipse(ctx, 0, 0, 30, 36, e.color);
  ellipse(ctx, 0, 0, 19, 36, 'rgba(255,255,255,0.20)');
  ellipse(ctx, 0, 0, 8, 36, 'rgba(255,255,255,0.28)');
  for (const dy of [-22, -8, 8, 22]) {
    ctx.beginPath(); ctx.ellipse(0, dy, 29 - Math.abs(dy) * 0.35, 7, 0, 0, Math.PI);
    ctx.strokeStyle = 'rgba(90,20,20,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-13, -42, 26, 9); ctx.fillRect(-13, 33, 26, 9);
  line(ctx, 0, 42, 0, 62, '#ffd166', 4);
  poly(ctx, [[-6, 62], [6, 62], [0, 82]], '#ff5d5d');
  circle(ctx, 0, 0, 9, 'rgba(255,244,200,0.9)');
  ctx.restore();
}
function drawStall(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  ellipse(ctx, 0, 52, 58, 9, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = '#5a3a2b'; ctx.fillRect(-52, -6, 8, 58); ctx.fillRect(44, -6, 8, 58);
  ctx.fillStyle = '#7a4a33'; ctx.fillRect(-56, 18, 112, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(-56, 18, 112, 7);
  for (let i = 0; i < 6; i++) { // striped awning
    ctx.fillStyle = i % 2 ? '#f4e9d8' : e.color;
    poly(ctx, [[-62 + i * 21, -34], [-41 + i * 21, -34], [-36 + i * 21, -8], [-58 + i * 21, -8]], ctx.fillStyle);
  }
  poly(ctx, [[-62, -34], [64, -34], [50, -52], [-48, -52]], e.color);
  const goods = ['#ff5d5d', '#ffd166', '#7bd88a', '#ff8fab', '#ffb347'];
  for (let i = 0; i < 5; i++) {
    circle(ctx, -38 + i * 19, 8, 9, goods[i]);
    circle(ctx, -35 + i * 19, 4, 3, 'rgba(255,255,255,0.55)');
  }
  ctx.restore();
}
function drawBoat(ctx, e, later) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  poly(ctx, [[-58, 18], [58, 18], [38, 44], [-38, 44]], '#6b3a2b');
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-58, 10, 116, 10);
  line(ctx, 0, 12, 0, -72, '#4a2e20', 6);
  poly(ctx, [[4, -70], [4, 6], [46, 6]], '#f4e9d8');
  poly(ctx, [[-4, -58], [-4, 6], [-36, 6]], e.color);
  drawLantern(ctx, { x: 0, y: -82, s: 0.42, color: e.color }, later);
  ctx.restore();
}
function drawJar(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  ellipse(ctx, 0, 36, 26, 6, 'rgba(0,0,0,0.3)');
  ctx.beginPath();
  ctx.moveTo(-12, -30); ctx.quadraticCurveTo(-34, -6, -28, 22);
  ctx.quadraticCurveTo(-22, 38, 0, 38); ctx.quadraticCurveTo(22, 38, 28, 22);
  ctx.quadraticCurveTo(34, -6, 12, -30); ctx.closePath();
  ctx.fillStyle = e.color; ctx.fill();
  ctx.fillStyle = '#5a3a2b'; ctx.fillRect(-14, -38, 28, 10);
  ellipse(ctx, -10, 2, 7, 18, 'rgba(255,255,255,0.30)', 0.3);
  ctx.beginPath(); ctx.ellipse(0, 12, 27, 8, 0, 0, Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
function drawSign(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  ctx.fillStyle = '#4a2e20'; ctx.fillRect(-4, -6, 8, 52);
  ctx.fillStyle = e.color; ctx.fillRect(-34, -44, 68, 42);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-24, -34, 48, 7); ctx.fillRect(-24, -20, 34, 7);
  circle(ctx, 20, -16, 6, '#ffd166');
  ctx.restore();
}
function drawUmbrella(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  line(ctx, 0, -6, 0, 44, '#4a2e20', 5);
  ctx.beginPath(); ctx.arc(0, -4, 46, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = e.color; ctx.fill();
  for (const dx of [-30, -10, 10, 30]) line(ctx, 0, -48, dx, -6, 'rgba(255,255,255,0.45)', 3);
  circle(ctx, 0, -52, 5, '#ffd166');
  ctx.restore();
}
function drawKite(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  poly(ctx, [[0, -44], [30, 0], [0, 50], [-30, 0]], e.color);
  poly(ctx, [[0, -44], [30, 0], [0, 0]], 'rgba(255,255,255,0.35)');
  circle(ctx, 0, -6, 7, '#ffd166');
  ctx.beginPath(); ctx.moveTo(0, 50);
  ctx.quadraticCurveTo(-18, 76, 4, 96); ctx.quadraticCurveTo(24, 112, 6, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  for (const [x, y] of [[-8, 74], [10, 96], [8, 118]]) poly(ctx, [[x - 8, y], [x + 8, y], [x, y + 10]], '#ff8fab');
  ctx.restore();
}
function drawWindow(ctx, e, later) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  glow(ctx, 0, 0, 56, e.color, later ? 0.45 : 0.3);
  ctx.fillStyle = '#3a2a3d'; ctx.fillRect(-30, -40, 60, 80);
  ctx.fillStyle = e.color; ctx.fillRect(-23, -33, 46, 66);
  ctx.fillStyle = 'rgba(255,244,200,0.85)'; ctx.fillRect(-23, -33, 46, 20);
  line(ctx, 0, -33, 0, 33, '#3a2a3d', 5); line(ctx, -23, 0, 23, 0, '#3a2a3d', 5);
  poly(ctx, [[-36, -40], [36, -40], [24, -56], [-24, -56]], '#241a30');
  circle(ctx, 10, 16, 8, 'rgba(36,26,48,0.75)'); // someone home
  ctx.restore();
}
function drawBanner(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  line(ctx, -52, -40, 52, -40, 'rgba(20,16,42,0.8)', 3);
  for (let i = 0; i < 5; i++) {
    const x = -44 + i * 22;
    poly(ctx, [[x, -40], [x + 18, -40], [x + 9, -8]], i % 2 ? '#f4e9d8' : e.color);
  }
  ctx.restore();
}
function drawDrum(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  ellipse(ctx, 0, 40, 34, 7, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = e.color; ctx.fillRect(-32, -26, 64, 58);
  ellipse(ctx, 0, -26, 32, 11, '#f4e9d8');
  ellipse(ctx, 0, 32, 32, 9, 'rgba(0,0,0,0.25)');
  for (let i = 0; i < 5; i++) line(ctx, -26 + i * 13, -20, -26 + i * 13, 26, 'rgba(255,209,102,0.8)', 3);
  line(ctx, -8, -30, -34, -56, '#8a5a2b', 6); line(ctx, 10, -30, 36, -52, '#8a5a2b', 6);
  circle(ctx, -36, -58, 7, '#ff5d5d'); circle(ctx, 38, -54, 7, '#ff5d5d');
  ctx.restore();
}
function drawTeapot(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  ellipse(ctx, 0, 34, 36, 7, 'rgba(0,0,0,0.3)');
  ellipse(ctx, 0, 8, 36, 27, e.color);
  poly(ctx, [[30, -2], [56, -18], [34, 14]], e.color);       // spout
  ctx.beginPath(); ctx.arc(-36, 4, 16, Math.PI * 0.5, Math.PI * 1.5);
  ctx.strokeStyle = e.color; ctx.lineWidth = 8; ctx.stroke(); // handle
  ellipse(ctx, 0, -18, 16, 7, 'rgba(0,0,0,0.25)');
  circle(ctx, 0, -26, 7, '#ffd166');
  ctx.beginPath(); ctx.moveTo(48, -34);
  ctx.quadraticCurveTo(40, -52, 52, -66);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4; ctx.stroke(); // steam
  ctx.restore();
}
function drawBalloon(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  glow(ctx, 0, -10, 52, e.color, 0.35);
  ellipse(ctx, 0, -14, 27, 34, e.color);
  ellipse(ctx, -9, -26, 8, 14, 'rgba(255,255,255,0.4)', 0.4);
  poly(ctx, [[-6, 20], [6, 20], [0, 30]], '#8a5a2b');
  ctx.beginPath(); ctx.moveTo(0, 30);
  ctx.quadraticCurveTo(-12, 52, 2, 72);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}
function drawFish(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.flip * s, s);
  ellipse(ctx, 0, 0, 38, 19, e.color);
  poly(ctx, [[-34, 0], [-58, -20], [-58, 20]], e.color);
  ellipse(ctx, 4, 5, 24, 11, 'rgba(255,255,255,0.35)');
  circle(ctx, 22, -5, 5, '#14102a'); circle(ctx, 23.5, -6.5, 1.8, '#fff');
  ctx.beginPath(); ctx.arc(12, 0, 13, -1.1, 1.1);
  ctx.strokeStyle = 'rgba(20,16,42,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
function drawTree(ctx, e) {
  const s = e.s;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  ctx.fillStyle = '#4a2e20'; ctx.fillRect(-6, 6, 12, 42);
  for (let i = 0; i < 3; i++) {
    const w = 52 - i * 13, y = 14 - i * 30;
    poly(ctx, [[-w, y], [w, y], [0, y - 44]], '#2e5e4e');
    poly(ctx, [[-w * 0.55, y - 20], [w * 0.55, y - 20], [0, y - 44]], 'rgba(255,255,255,0.85)');
  }
  circle(ctx, -18, -2, 6, e.color); circle(ctx, 16, -26, 6, '#ffd166'); circle(ctx, 2, -52, 6, '#ff5d5d');
  ctx.restore();
}

const DRAW = {
  cat: drawCat, lantern: drawLantern, stall: drawStall, boat: drawBoat,
  jar: drawJar, sign: drawSign, umbrella: drawUmbrella, kite: drawKite,
  window: drawWindow, banner: drawBanner, drum: drawDrum, teapot: drawTeapot,
  balloon: drawBalloon, fish: drawFish, tree: drawTree,
};

// ---------- backdrop ----------
function backdrop(ctx, district, later, seed) {
  const rand = rng(seed);
  const sky = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  const cols = later ? district.night : district.sky;
  sky.addColorStop(0, cols[0]); sky.addColorStop(0.55, cols[1]); sky.addColorStop(1, cols[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  for (let i = 0; i < 70; i++) {
    const x = rand() * PANEL_W, y = rand() * 240, r = 0.8 + rand() * 1.8;
    ctx.save(); ctx.globalAlpha = later ? 0.95 : 0.45;
    circle(ctx, x, y, r, '#fff6dd'); ctx.restore();
  }
  // The same moon in both pictures: the hour, not a hidden difference.
  glow(ctx, 486, 72, 66, '#ffe9b8', later ? 0.55 : 0.4);
  circle(ctx, 486, 72, 30, '#f7ead0');
  circle(ctx, 474, 64, 26, cols[0]);
  // Far rooftops / masts / pagoda silhouettes per district flavour.
  ctx.fillStyle = district.roof;
  const r2 = rng(seed + 5);
  let x = -10;
  while (x < PANEL_W) {
    const w = 56 + r2() * 70, h = 90 + r2() * 130;
    ctx.fillRect(x, 392 - h, w, h);
    if (district.id === 'temple') {
      for (let t = 0; t < 3; t++) poly(ctx, [[x - 6 + t * 8, 392 - h + t * 26], [x + w + 6 - t * 8, 392 - h + t * 26], [x + w / 2, 356 - h + t * 26]], district.roof);
    } else if (district.id === 'harbour' || district.id === 'river') {
      line(ctx, x + w / 2, 392 - h, x + w / 2, 392 - h - 74, district.roof, 5);
      poly(ctx, [[x + w / 2, 392 - h - 70], [x + w / 2, 392 - h - 6], [x + w / 2 + 34, 392 - h - 6]], 'rgba(244,233,216,0.20)');
    } else {
      poly(ctx, [[x - 8, 392 - h], [x + w + 8, 392 - h], [x + w / 2, 350 - h]], district.roof);
    }
    // lit windows in the far buildings, identical in both pictures
    for (let wy = 392 - h + 22; wy < 372; wy += 30) {
      for (let wx = x + 12; wx < x + w - 10; wx += 26) {
        if (r2() < 0.55) {
          ctx.save(); ctx.globalAlpha = later ? 0.95 : 0.7;
          ctx.fillStyle = '#ffd98a'; ctx.fillRect(wx, wy, 10, 13); ctx.restore();
          ctx.fillStyle = district.roof;
        }
      }
    }
    x += w + 4;
  }
  // Ground or water.
  const g = ctx.createLinearGradient(0, 392, 0, PANEL_H);
  g.addColorStop(0, district.ground); g.addColorStop(1, later ? '#0d0a24' : '#241735');
  ctx.fillStyle = district.id === 'winter' && !later ? '#c9d8e8' : g;
  ctx.fillRect(0, 392, PANEL_W, PANEL_H - 392);
  if (district.water) {
    const r3 = rng(seed + 9);
    for (let i = 0; i < 46; i++) {
      const y = 402 + r3() * 88, w = 18 + r3() * 64;
      ctx.save(); ctx.globalAlpha = 0.16 + r3() * 0.3;
      ctx.fillStyle = r3() < 0.4 ? district.accent : '#bcd8ff';
      ctx.fillRect(r3() * PANEL_W, y, w, 3); ctx.restore();
    }
  } else {
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffd98a';
    ctx.fillRect(0, 392, PANEL_W, 4); ctx.restore();
  }
  if (district.id === 'winter') {
    const r4 = rng(seed + 13);
    for (let i = 0; i < 90; i++) {
      ctx.save(); ctx.globalAlpha = 0.5 + r4() * 0.5;
      circle(ctx, r4() * PANEL_W, r4() * PANEL_H, 1 + r4() * 2.2, '#ffffff'); ctx.restore();
    }
  }
  // Strings of small lanterns across the top, same in both pictures.
  for (const [y0, sag] of [[26, 34], [64, 26]]) {
    ctx.beginPath(); ctx.moveTo(-6, y0);
    ctx.quadraticCurveTo(PANEL_W / 2, y0 + sag * 2, PANEL_W + 6, y0);
    ctx.strokeStyle = 'rgba(20,16,42,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const x = -6 + t * (PANEL_W + 12);
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
      const cols2 = ['#ff5d5d', '#ffd166', '#4ecdc4', '#ff8fab'];
      glow(ctx, x, y + 14, 26, cols2[i % 4], later ? 0.5 : 0.34);
      ellipse(ctx, x, y + 14, 10, 13, cols2[i % 4]);
    }
  }
}

export function paintPanel(ctx, built, later, seed) {
  const els = later ? built.right : built.left;
  backdrop(ctx, built.district, later, seed);
  const sorted = els.filter(Boolean).slice().sort((a, b) => a.y - b.y);
  for (const e of sorted) DRAW[e.kind]?.(ctx, e, later);
  // Soft vignette so the pair reads as one night, twice.
  const v = ctx.createRadialGradient(PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.42, PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,3,18,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}
