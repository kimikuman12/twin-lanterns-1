// A small Canvas2D-subset software rasterizer (Node stdlib only), so the
// game's own painting code renders screenshots headlessly exactly as it
// draws in the browser. Supersampled, then box-downsampled. Text uses a
// compact 5x7 bitmap face; layout metrics match the browser closely
// enough that nothing clips in either renderer.

const GLYPH_ROWS = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11100 10010 10001 10001 10001 10010 11100',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 01010 00100 00100 00100 01010 10001',
  Y: '10001 01010 00100 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00001 01110',
  ' ': '00000 00000 00000 00000 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000', ':': '00000 01100 01100 00000 01100 01100 00000',
  ';': '00000 01100 01100 00000 01100 00100 01000', "'": '00100 00100 01000 00000 00000 00000 00000',
  '!': '00100 00100 00100 00100 00100 00000 00100', '?': '01110 10001 00001 00010 00100 00000 00100',
  '-': '00000 00000 00000 01110 00000 00000 00000', '+': '00000 00100 00100 01110 00100 00100 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000', '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000', '·': '00000 00000 00000 01100 01100 00000 00000',
  '&': '01100 10010 10100 01000 10101 10010 01101', '%': '11001 11010 00010 00100 01000 01011 10011',
  '—': '00000 00000 00000 11111 00000 00000 00000',
};

export function parseColor(str) {
  if (Array.isArray(str)) return str;
  const s = String(str).trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];
  if (s === 'white' || s === '#fff') return [255, 255, 255, 1];
  if (s.startsWith('#')) {
    const h = s.slice(1);
    if (h.length === 3) return [...h].map((c) => parseInt(c + c, 16)).concat(1);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
      .concat(h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1);
  }
  const nums = s.match(/-?\d*\.?\d+/g)?.map(Number) || [0, 0, 0];
  return [nums[0], nums[1], nums[2], nums.length > 3 ? nums[3] : 1];
}

class Gradient {
  constructor(kind, coords) { this.kind = kind; this.coords = coords; this.stops = []; }
  addColorStop(at, color) { this.stops.push([at, parseColor(color)]); this.stops.sort((a, b) => a[0] - b[0]); }
  colorAt(t) {
    const s = this.stops;
    if (!s.length) return [0, 0, 0, 1];
    if (t <= s[0][0]) return s[0][1];
    if (t >= s[s.length - 1][0]) return s[s.length - 1][1];
    for (let i = 1; i < s.length; i++) {
      if (t <= s[i][0]) {
        const f = (t - s[i - 1][0]) / Math.max(1e-9, s[i][0] - s[i - 1][0]);
        return s[i - 1][1].map((v, k) => v + (s[i][1][k] - v) * f);
      }
    }
    return s[s.length - 1][1];
  }
}

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

export class RasterContext {
  constructor(width, height, scale = 2) {
    this.width = width; this.height = height; this.ss = scale;
    this.pw = width * scale; this.ph = height * scale;
    this.pixels = new Uint8ClampedArray(this.pw * this.ph * 4);
    for (let i = 3; i < this.pixels.length; i += 4) this.pixels[i] = 255;
    this.state = {
      m: [scale, 0, 0, scale, 0, 0], fillStyle: '#000', strokeStyle: '#000',
      lineWidth: 1, globalAlpha: 1, lineCap: 'butt', font: '10px serif',
      textAlign: 'left', textBaseline: 'alphabetic', shadowColor: 'transparent',
      shadowBlur: 0, clips: [],
    };
    this.stack = []; this.path = []; this.current = null;
  }
  save() { this.stack.push({ ...this.state, m: [...this.state.m], clips: [...this.state.clips] }); }
  restore() { if (this.stack.length) this.state = this.stack.pop(); }
  translate(x, y) { this.state.m = mul(this.state.m, [1, 0, 0, 1, x, y]); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.state.m = mul(this.state.m, [c, s, -s, c, 0, 0]); }
  scale(x, y) { this.state.m = mul(this.state.m, [x, 0, 0, y, 0, 0]); }
  get fillStyle() { return this.state.fillStyle; } set fillStyle(v) { this.state.fillStyle = v; }
  get strokeStyle() { return this.state.strokeStyle; } set strokeStyle(v) { this.state.strokeStyle = v; }
  get lineWidth() { return this.state.lineWidth; } set lineWidth(v) { this.state.lineWidth = v; }
  get globalAlpha() { return this.state.globalAlpha; } set globalAlpha(v) { this.state.globalAlpha = v; }
  get lineCap() { return this.state.lineCap; } set lineCap(v) { this.state.lineCap = v; }
  get font() { return this.state.font; } set font(v) { this.state.font = v; }
  get textAlign() { return this.state.textAlign; } set textAlign(v) { this.state.textAlign = v; }
  get textBaseline() { return this.state.textBaseline; } set textBaseline(v) { this.state.textBaseline = v; }
  get shadowColor() { return this.state.shadowColor; } set shadowColor(v) { this.state.shadowColor = v; }
  get shadowBlur() { return this.state.shadowBlur; } set shadowBlur(v) { this.state.shadowBlur = v; }

  pt(x, y) { const m = this.state.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  scaleFactor() { const m = this.state.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1; }
  createLinearGradient(x0, y0, x1, y1) { return new Gradient('linear', [...this.pt(x0, y0), ...this.pt(x1, y1)]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    const sf = this.scaleFactor();
    return new Gradient('radial', [...this.pt(x0, y0), r0 * sf, ...this.pt(x1, y1), r1 * sf]);
  }
  beginPath() { this.path = []; this.current = null; }
  moveTo(x, y) { this.current = { pts: [this.pt(x, y)], closed: false }; this.path.push(this.current); }
  lineTo(x, y) { if (!this.current) return this.moveTo(x, y); this.current.pts.push(this.pt(x, y)); }
  closePath() { if (this.current) this.current.closed = true; }
  quadraticCurveTo(cx, cy, x, y) {
    if (!this.current) this.moveTo(cx, cy);
    const [x0, y0] = this.current.pts[this.current.pts.length - 1];
    const [cX, cY] = this.pt(cx, cy), [x1, y1] = this.pt(x, y);
    for (let i = 1; i <= 20; i++) {
      const t = i / 20, u = 1 - t;
      this.current.pts.push([u * u * x0 + 2 * u * t * cX + t * t * x1, u * u * y0 + 2 * u * t * cY + t * t * y1]);
    }
  }
  arc(x, y, r, a0, a1, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    let sweep = a1 - a0;
    if (!ccw && sweep < 0) sweep += Math.PI * 2;
    if (ccw && sweep > 0) sweep -= Math.PI * 2;
    const steps = Math.max(12, Math.min(110, Math.round(Math.abs(sweep) * Math.max(rx, ry) / 2.5)));
    const cR = Math.cos(rot), sR = Math.sin(rot);
    for (let i = 0; i <= steps; i++) {
      const a = a0 + sweep * (i / steps);
      const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      const px = x + ex * cR - ey * sR, py = y + ex * sR + ey * cR;
      if (i === 0 && !this.current) this.moveTo(px, py); else this.lineTo(px, py);
    }
    if (Math.abs(Math.abs(sweep) - Math.PI * 2) < 0.01) this.closePath();
  }
  rect(x, y, w, h) {
    this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h);
    this.closePath();
  }
  clip() {
    for (const sub of this.path) if (sub.pts.length > 2) this.state.clips.push(sub.pts);
  }
  insideClips(x, y) {
    for (const poly of this.state.clips) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) return false;
    }
    return true;
  }
  blendSpan(y, x0, x1, style, alpha) {
    if (y < 0 || y >= this.ph) return;
    const xa = Math.max(0, Math.round(x0)), xb = Math.min(this.pw - 1, Math.round(x1));
    if (xb < xa) return;
    const px = this.pixels, clipped = this.state.clips.length > 0;
    let idx = (y * this.pw + xa) * 4;
    if (style instanceof Gradient) {
      const [gx0, gy0, gr0, gx1, gy1, gr1] = style.kind === 'radial'
        ? style.coords : [style.coords[0], style.coords[1], 0, style.coords[2], style.coords[3], 1];
      const dx = gx1 - gx0, dy = gy1 - gy0, len2 = dx * dx + dy * dy || 1;
      for (let x = xa; x <= xb; x++, idx += 4) {
        if (clipped && !this.insideClips(x, y)) continue;
        const t = style.kind === 'radial'
          ? (Math.hypot(x - gx1, y - gy1) - gr0) / Math.max(1e-9, gr1 - gr0)
          : ((x - gx0) * dx + (y - gy0) * dy) / len2;
        const c = style.colorAt(t), a = c[3] * alpha;
        if (a <= 0.003) continue;
        const ia = 1 - a;
        px[idx] = c[0] * a + px[idx] * ia;
        px[idx + 1] = c[1] * a + px[idx + 1] * ia;
        px[idx + 2] = c[2] * a + px[idx + 2] * ia;
      }
    } else {
      const c = parseColor(style), a = c[3] * alpha;
      if (a <= 0.003) return;
      const ia = 1 - a, r = c[0] * a, g = c[1] * a, b = c[2] * a;
      for (let x = xa; x <= xb; x++, idx += 4) {
        if (clipped && !this.insideClips(x, y)) continue;
        px[idx] = r + px[idx] * ia;
        px[idx + 1] = g + px[idx + 1] * ia;
        px[idx + 2] = b + px[idx + 2] * ia;
      }
    }
  }
  fillPolygons(subpaths, style, alpha) {
    let minY = Infinity, maxY = -Infinity;
    const edges = [];
    for (const sub of subpaths) {
      const pts = sub.pts, n = pts.length;
      if (n < 2) continue;
      const count = sub.closed ? n : n - 1;
      for (let i = 0; i < count; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
        if (y0 === y1) continue;
        edges.push([x0, y0, x1, y1]);
        minY = Math.min(minY, y0, y1); maxY = Math.max(maxY, y0, y1);
      }
    }
    if (!edges.length) return;
    const yStart = Math.max(0, Math.floor(minY)), yEnd = Math.min(this.ph - 1, Math.ceil(maxY));
    for (let y = yStart; y <= yEnd; y++) {
      const yc = y + 0.5, crossings = [];
      for (const [x0, y0, x1, y1] of edges) {
        if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) {
          crossings.push([x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]);
        }
      }
      if (crossings.length < 2) continue;
      crossings.sort((a, b) => a[0] - b[0]);
      let winding = 0;
      for (let i = 0; i < crossings.length - 1; i++) {
        winding += crossings[i][1];
        if (winding !== 0) this.blendSpan(y, crossings[i][0], crossings[i + 1][0], style, alpha);
      }
    }
  }
  fill() { this.fillPolygons(this.path, this.state.fillStyle, this.state.globalAlpha); }
  stroke() {
    const half = (this.state.lineWidth * this.scaleFactor()) / 2;
    const pieces = [];
    for (const sub of this.path) {
      const pts = sub.pts, n = pts.length, count = sub.closed ? n : n - 1;
      for (let i = 0; i < count; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
        if (len < 0.01) continue;
        const nx = (-dy / len) * half, ny = (dx / len) * half;
        pieces.push({ pts: [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], closed: true });
      }
      for (const [jx, jy] of pts) {
        const circle = [];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          circle.push([jx + Math.cos(a) * half, jy + Math.sin(a) * half]);
        }
        pieces.push({ pts: circle, closed: true });
      }
    }
    for (const piece of pieces) this.fillPolygons([piece], this.state.strokeStyle, this.state.globalAlpha);
  }
  fillRect(x, y, w, h) {
    const corners = [this.pt(x, y), this.pt(x + w, y), this.pt(x + w, y + h), this.pt(x, y + h)];
    this.fillPolygons([{ pts: corners, closed: true }], this.state.fillStyle, this.state.globalAlpha);
  }
  fontSize() { return parseFloat(this.state.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 10); }
  measureText(str) { return { width: str.length * this.fontSize() * 0.62 }; }
  fillText(str, x, y) {
    const size = this.fontSize();
    const bold = /700|bold/.test(this.state.font);
    const unit = size / 9.5, advance = unit * 6;
    const width = advance * str.length - unit;
    let startX = x;
    if (this.state.textAlign === 'center') startX = x - width / 2;
    else if (this.state.textAlign === 'right' || this.state.textAlign === 'end') startX = x - width;
    const topY = this.state.textBaseline === 'middle' ? y - size / 2 : y - size;
    const savedPath = this.path, savedCurrent = this.current;
    let cursor = startX;
    for (const chRaw of String(str)) {
      const rows = (GLYPH_ROWS[chRaw.toUpperCase()] || GLYPH_ROWS['?']).split(' ');
      rows.forEach((row, ry) => {
        [...row].forEach((bit, rx) => {
          if (bit !== '1') return;
          const bx = cursor + rx * unit, by = topY + ry * unit;
          this.fillRect(bx, by, unit * (bold ? 1.25 : 1.02), unit * 1.02);
        });
      });
      cursor += advance;
    }
    this.path = savedPath; this.current = savedCurrent;
  }
  toRGB(outW = this.width, outH = this.height) {
    const { pw, ph, pixels } = this;
    const out = new Uint8Array(outW * outH * 3);
    for (let y = 0; y < outH; y++) {
      const y0 = Math.floor((y * ph) / outH);
      const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * ph) / outH));
      for (let x = 0; x < outW; x++) {
        const x0 = Math.floor((x * pw) / outW);
        const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * pw) / outW));
        let r = 0, g = 0, b = 0;
        for (let sy = y0; sy < y1; sy++) {
          let idx = (sy * pw + x0) * 4;
          for (let sx = x0; sx < x1; sx++, idx += 4) { r += pixels[idx]; g += pixels[idx + 1]; b += pixels[idx + 2]; }
        }
        const area = (x1 - x0) * (y1 - y0), o = (y * outW + x) * 3;
        out[o] = r / area; out[o + 1] = g / area; out[o + 2] = b / area;
      }
    }
    return out;
  }
}
