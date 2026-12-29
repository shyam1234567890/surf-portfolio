// Pixel art, drawn in code. Every shape is thresholded so edges stay hard, then
// bevelled and outlined the same way, which is what makes the set look like one hand.
const INK = '#1b2340', FOAM = '#effcff';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

class Px {
  constructor(w, h) {
    this.w = w; this.h = h; this.c = mk(w, h);
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.t = mk(w, h); this.tg = this.t.getContext('2d', { willReadFrequently: true });
  }
  _stamp(col, draw, op) {
    const { tg, w, h } = this, [r, g, b] = rgb(col);
    tg.clearRect(0, 0, w, h); tg.fillStyle = tg.strokeStyle = '#000'; tg.lineCap = tg.lineJoin = 'round';
    draw(tg);
    const d = tg.getImageData(0, 0, w, h), a = d.data;
    for (let i = 0; i < a.length; i += 4) { if (a[i + 3] > 115) { a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = 255; } else a[i + 3] = 0; }
    tg.putImageData(d, 0, 0);
    this.g.globalCompositeOperation = op ? 'source-atop' : 'source-over';
    this.g.drawImage(this.t, 0, 0); this.g.globalCompositeOperation = 'source-over';
    return this;
  }
  poly(col, p, op) { return this._stamp(col, g => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); }, op); }
  ell(col, x, y, rx, ry = rx, op) { // row by row: far quicker than a threshold pass
    const g = this.g; g.globalCompositeOperation = op ? 'source-atop' : 'source-over'; g.fillStyle = col;
    for (let j = Math.floor(y - ry); j <= y + ry; j++) {
      const t = (j + .5 - y) / ry; if (t * t >= 1) continue; const hw = rx * Math.sqrt(1 - t * t), a = Math.round(x - hw), b = Math.round(x + hw);
      if (b > a) g.fillRect(a, j, b - a, 1);
    }
    g.globalCompositeOperation = 'source-over'; return this;
  }
  path(col, d, op) { return this._stamp(col, g => g.fill(new Path2D(d)), op); }
  line(col, lw, d, op) { return this._stamp(col, g => { g.lineWidth = lw; g.stroke(new Path2D(d)); }, op); }
  rect(col, x, y, w, h, op) { this.g.globalCompositeOperation = op ? 'source-atop' : 'source-over'; this.g.fillStyle = col; this.g.fillRect(x, y, w, h); this.g.globalCompositeOperation = 'source-over'; return this; }
  dots(col, p, s = 1) { this.g.fillStyle = col; for (let i = 0; i < p.length; i += 2) this.g.fillRect(p[i], p[i + 1], s, s); return this; }
  // recolour opaque pixels through fn(x, y, isOpaque) -> multiplier
  _each(fn) {
    const d = this.g.getImageData(0, 0, this.w, this.h), a = d.data, { w, h } = this, src = new Uint8Array(w * h);
    for (let i = 0; i < src.length; i++) src[i] = a[i * 4 + 3] > 0 ? 1 : 0;
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) fn(x, y, at, a, (y * w + x) * 4);
    this.g.putImageData(d, 0, 0); return this;
  }
  bevel() {
    return this._each((x, y, at, a, i) => {
      if (!at(x, y)) return;
      const lit = !at(x - 1, y) || !at(x, y - 1), dark = !at(x + 1, y) || !at(x + 2, y) || !at(x, y + 1);
      for (let k = 0; k < 3; k++) a[i + k] = dark ? a[i + k] * .78 : lit ? a[i + k] + (255 - a[i + k]) * .4 : a[i + k];
    });
  }
  outline(col = INK) {
    const c = rgb(col);
    return this._each((x, y, at, a, i) => { if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 255; } });
  }
  // bright waterline wherever the sprite meets the sea
  foam(from) {
    const c = rgb(FOAM);
    return this._each((x, y, at, a, i) => {
      if (y < from || at(x, y)) return;
      const near = at(x, y - 1) || at(x, y - 2) || (y > from + 2 && (at(x - 1, y) || at(x + 1, y) || at(x - 2, y) || at(x + 2, y)));
      if (near) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 235; }
    });
  }
  done(from) { this.bevel().outline(); return (from ? this.foam(from) : this).c; }
}

/* ---------- boards: four textile prints ---------- */
const mod = (a, n) => ((a % n) + n) % n;
const BOARDS = [
  { name: 'Block print', px(u, v) { const x = mod(u + (mod(Math.floor(v / 5), 2) ? 3 : 0), 6), y = mod(v + 2, 5); if (Math.abs(u) > 17) return '#c8402f'; if (x == 2 && y == 2) return '#f2b632'; return Math.abs(x - 2) + Math.abs(y - 2) == 1 ? '#c8402f' : '#fff3dd'; } },
  { name: 'Jacquard', px(u, v) { const z = mod(u + Math.abs(v) * 1, 8); return z < 2 ? '#0f5f6b' : z < 4 ? '#f2b632' : z < 6 ? '#27a59b' : '#fff3dd'; } },
  { name: 'Knit', px(u, v) { const z = mod(u - Math.abs(mod(v, 4) - 2), 12); return z < 4 ? '#ef6f8e' : z < 6 ? '#fff3dd' : z < 10 ? '#f7a5b8' : '#7b2d5b'; } },
  { name: 'Beadwork', px(u, v) { if (Math.abs(v) < 1) return '#f2b632'; const k = mod(u, 4) + mod(v, 4) * 4; return k == 5 ? '#ffe9a8' : k == 15 ? '#ff8a5c' : '#2b2f6b'; } }
];
function board(s, cx, cy, deg, b, L = 21, W = 6.4, k = .7) {
  const a = deg * Math.PI / 180, si = Math.sin(a), co = Math.cos(a), g = s.g;
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const dx = x - cx, dy = (y - cy - (pass ? 0 : 2)) / k, u = dx * si + dy * co, v = dx * co - dy * si, t = Math.abs(u / L);
    if (t >= 1) continue; const hw = W * Math.pow(1 - Math.pow(t, u > 0 ? 2 : 3), .8);
    if (Math.abs(v) > hw) continue;
    g.fillStyle = pass ? (Math.abs(v) > hw - 1.1 ? '#ffffff' : BOARDS[b].px(Math.round(u), Math.round(v))) : '#8fb7c4';
    g.fillRect(x, y, 1, 1);
  }
}
const SKIN = '#b87648', HAIR = '#262c42', RUST = '#cb6429', TROU = '#8d8572';

function dog(s, x, y, dir) {
  s.line('#4a4e5e', 2, `M${x - dir * 3} ${y - 2}l${-dir * 2} -4`)
    .ell('#565b6d', x, y - 2, 3.4, 3.6).ell('#6b7084', x + dir * 2, y - 7, 3.4, 3)
    .poly('#3b3f4e', [x + dir * 0 - 2, y - 10, x + dir * 0 - 2, y - 6, x + dir * 0 + 0, y - 9]).poly('#3b3f4e', [x + dir * 3 + 1, y - 11, x + dir * 3 + 3, y - 7, x + dir * 3 - 1, y - 9])
    .dots('#ffffff', [x + dir * 2, y - 8]).dots('#14172a', [x + dir * 2 + dir, y - 8, x + dir * 5, y - 7]).dots('#ff8fa0', [x + dir * 4, y - 5]).rect('#cb6429', x - 1, y - 4, 4, 1);
}
const surferCache = {};
function surfer(deg, b, pose = 'ride') {
  deg = Math.round(deg / 15) * 15; const key = deg + '|' + b + '|' + pose;
  if (surferCache[key]) return surferCache[key];
  const s = new Px(64, 70), cx = 32, cy = 50, a = deg * Math.PI / 180, si = Math.sin(a), co = Math.cos(a), k = .7;
  if (pose == 'crash') {
    board(s, cx + 9, cy - 8, 160, b, 17, 5.5, 1);
    s.line(RUST, 4, 'M20 48L13 38').ell(SKIN, 12, 36, 2);
    head(s, 24, 46, 0, true); return surferCache[key] = s.done(48);
  }
  board(s, cx, cy, deg, b);
  const l = Math.sin(a) , up = pose == 'air' ? 2 : 0;
  const f1 = [cx + si * 6, cy + co * 6 * k - 2], f2 = [cx - si * 9, cy - co * 9 * k - 1];
  if (Math.abs(si) < .5) { f1[0] += 2.5; f2[0] -= 3; }
  const hip = [cx - l * 1, cy - 12], ch = [cx + l * 1.5, cy - 21];
  const dx = cx + si * 16, dy = cy + co * 15 * k, dir = l < -.2 ? -1 : 1, dogBack = co < -.1, away = co < -.4;
  if (dogBack) dog(s, Math.round(dx), Math.round(dy), dir);
  // legs
  for (const f of [f2, f1]) s.line(TROU, 4, `M${hip[0] + (f[0] - cx) * .25} ${hip[1]}Q${(hip[0] + f[0]) / 2 + (f[0] - cx) * .35} ${(hip[1] + f[1]) / 2} ${f[0]} ${f[1] - 3}`).ell(SKIN, f[0], f[1] - 1, 2.2, 1.6);
  // far arm, torso, near arm
  const A = pose == 'air' ? [[-13, -11], [13, -11]] : [[-13, 1 - l * 5], [13, 1 + l * 5]];
  const arm = i => s.line(RUST, 4, `M${ch[0] + Math.sign(A[i][0]) * 4} ${ch[1]}L${ch[0] + A[i][0] * .8} ${ch[1] + A[i][1] * .8}`).ell(SKIN, ch[0] + A[i][0], ch[1] + A[i][1], 2);
  arm(0); arm(1);
  s.poly(RUST, [ch[0] - 6, ch[1] - 4, ch[0] + 6, ch[1] - 4, hip[0] + 5, hip[1] + 1, hip[0] - 5, hip[1] + 1]);
  if (away) s.line('#a84f1e', 1, `M${ch[0] - 4} ${ch[1] - 1}L${ch[0] + 4} ${ch[1] - 1}`); // jacket yoke, seen from behind
  else s.poly('#20222c', [ch[0] + l * 2 - 1.5, ch[1] - 4, ch[0] + l * 2 + 2, ch[1] - 4, hip[0] + l + 1.6, hip[1] + 1, hip[0] + l - 1, hip[1] + 1]);
  s.line('#8d3f16', 1, `M${ch[0] - 5} ${ch[1] + 1}L${hip[0] - 4} ${hip[1]}`);
  head(s, Math.round(ch[0] + l * 1.5), Math.round(ch[1] - 11), Math.round(l * 2), pose == 'air', away);
  if (!dogBack) dog(s, Math.round(dx), Math.round(dy), dir);
  return surferCache[key] = s.bevel().outline().c;
}
function head(s, x, y, t, joy, away) {
  s.rect(SKIN, x - 2, y + 5, 4, 3).ell(SKIN, x - 7 + t * .4, y + 1, 1.8, 2.2).ell(SKIN, x + 6 + t * .4, y + 1, 1.8, 2.2).ell('#d3966a', x, y + 1, 6.6, 6.6);
  // loose curls: separate bumps so the outline stays knobbly
  for (const [a, b] of [[-7, -3], [-8, -7], [-5, -10], [-1, -12], [3, -11], [7, -8], [7, -4], [-3, -6], [1, -7], [4, -5]]) s.ell(HAIR, x + a, y + b, 2.7);
  for (const [a, b] of [[-8, -8], [-5, -11], [-1, -13], [3, -12], [6, -9], [-3, -7], [1, -8]]) s.rect('#56628c', x + a, y + b, 2, 1).dots('#56628c', [x + a - 1, y + b + 1]);
  if (away) { // riding back up: nothing but curls
    s.ell(HAIR, x, y - 2, 7.4, 7.6);
    for (const [a, b] of [[-6, 2], [-3, 5], [1, 5], [5, 3]]) s.ell(HAIR, x + a, y + b, 2.4);
    for (const [a, b] of [[-5, -8], [0, -10], [4, -7], [-6, -3], [-1, -5], [3, -2], [-4, 1], [1, 2], [5, 1], [-1, 5]]) s.rect('#56628c', x + a, y + b, 2, 1).dots('#56628c', [x + a - 1, y + b + 1]);
    return;
  }
  for (const e of [-3, 3]) { const q = x + e + t; s.rect('#33241f', q - 2, y - 1, 5, 5).dots('#d3966a', [q - 2, y - 1, q + 2, y - 1, q - 2, y + 3, q + 2, y + 3]).rect('#f7e0ca', q - 1, y, 3, 3).rect('#14172a', q + (t > 1 ? 1 : t < -1 ? -1 : 0), y + 1, 1, 2); }
  joy ? s.rect('#6b2a20', x + t - 2, y + 5, 5, 2).rect('#ffffff', x + t - 2, y + 5, 5, 1) : s.rect('#ffffff', x + t - 1, y + 5, 3, 1).dots('#7c4424', [x + t - 2, y + 4, x + t + 2, y + 4]);
}

/* ---------- scenery ---------- */
function sand(s, x, y, rx, ry) { s.ell('#cf9b58', x, y + 3, rx, ry).ell('#f0cd8a', x, y, rx, ry).ell('#fae3ad', x - rx * .12, y - ry * .15, rx * .74, ry * .62); for (let i = 0; i < 9; i++) s.dots('#d9ac68', [Math.round(x + Math.sin(i * 7) * rx * .7), Math.round(y + Math.cos(i * 5) * ry * .55)]); }
function raft(s, x, y, w) { s.rect('#6d4a35', x - w / 2 + 4, y + 2, w - 8, 9); for (let i = 0; i < 3; i++) s.rect(i % 2 ? '#a87c57' : '#bf9166', x - w / 2, y - 5 + i * 4, w, 4); for (let i = 0; i < w; i += 11) s.dots('#7d5a40', [x - w / 2 + i + 3, y - 4 + (i % 3) * 4, x - w / 2 + i + 4, y - 4 + (i % 3) * 4]); }
function palm(s, x, y, h, lean) {
  const tx = x + lean, ty = y - h;
  s.line('#9a6a43', 4, `M${x} ${y}Q${x + lean * .1} ${y - h * .6} ${tx} ${ty}`); for (let i = 1; i < 8; i++) { const t = i / 8; s.rect('#7a4f30', Math.round(x + lean * t * t) - 2, Math.round(y - h * t), 4, 1); }
  for (const [a, b, c] of [[-22, 4, '#1f8f5f'], [22, 5, '#1f8f5f'], [-17, -11, '#2fb56f'], [18, -10, '#2fb56f'], [-10, 15, '#27a366'], [12, 15, '#27a366']]) s.path(c, `M${tx} ${ty}Q${tx + a * .5} ${ty + b - 13} ${tx + a} ${ty + b}Q${tx + a * .45} ${ty + b - 5} ${tx} ${ty + 3}Z`);
  s.ell('#7a4f30', tx - 2, ty + 3, 2.2).ell('#8d5f3a', tx + 2, ty + 4, 2.2);
}
const bag = (s, x, y) => { // SAMUL potli
  s.line('#b9466d', 2, `M${x - 7} ${y - 11}Q${x - 15} ${y - 4} ${x - 11} ${y + 6}M${x + 7} ${y - 11}Q${x + 15} ${y - 4} ${x + 11} ${y + 6}`)
    .path('#7cc4c4', `M${x - 5} ${y - 11}Q${x - 14} ${y + 1} ${x - 9} ${y + 9}H${x + 9}Q${x + 14} ${y + 1} ${x + 5} ${y - 11}Z`).poly('#e0648a', [x - 9, y - 18, x + 9, y - 18, x + 5, y - 11, x - 5, y - 11])
    .dots('#c23a63', [x - 6, y - 2, x + 4, y - 4, x - 1, y + 4, x + 5, y + 4, x - 5, y + 5], 2).dots('#fff', [x, y - 1, x - 3, y + 1]);
};
const LAND = {
  about(s) { sand(s, 48, 78, 40, 11); palm(s, 70, 76, 48, 8); palm(s, 20, 76, 36, -5); s.line('#e2574c', 5, 'M20 58Q44 76 70 56').line('#fff3dd', 1, 'M22 58Q44 75 69 56').line('#f2b632', 1, 'M24 61Q44 77 67 60'); s.rect('#8a5f42', 43, 34, 3, 16).rect('#fff3dd', 31, 24, 29, 13).rect('#cb6429', 34, 27, 2, 7).rect('#cb6429', 39, 27, 2, 7).rect('#cb6429', 36, 30, 3, 1).rect('#cb6429', 44, 30, 2, 4).rect('#cb6429', 44, 27, 2, 2).rect('#cb6429', 50, 27, 2, 4).rect('#cb6429', 50, 32, 2, 2); s.ell('#e2574c', 52, 80, 4, 3).rect('#fff3dd', 51, 77, 2, 6, 1); },
  mantra(s) { sand(s, 48, 80, 42, 10); s.rect('#f8d65c', 24, 44, 46, 34).rect('#e2b438', 24, 72, 46, 6); for (let i = 28; i < 70; i += 7) s.rect('#ecc548', i, 48, 1, 24); s.poly('#2f6fc4', [16, 46, 28, 22, 66, 22, 78, 46]).poly('#4b8fe0', [28, 22, 47, 22, 47, 46, 16, 46], 1); for (let i = 0; i < 4; i++) s.rect('#255aa0', 14, 27 + i * 5, 66, 1, 1); s.rect('#5b3725', 40, 55, 14, 23).rect('#7e4e35', 42, 57, 10, 21).rect('#fff3dd', 32, 32, 30, 10); s.line('#2f6fc4', 2, 'M35 39Q39 32 43 36Q41 40 38 38M46 38Q49 33 52 38T59 37'); s.ell('#ef6f8e', 16, 62, 5, 18).rect('#fff', 15, 46, 2, 32, 1).ell('#27a59b', 80, 63, 5, 17).rect('#f2b632', 75, 60, 10, 4, 1).rect('#6d4a35', 47, 6, 2, 17).poly('#e2574c', [49, 6, 63, 10, 49, 15]); },
  samul(s) { raft(s, 48, 82, 80); s.rect('#fff3dd', 18, 34, 60, 46).rect('#e9c9b4', 18, 74, 60, 6).rect('#7b2d5b', 56, 50, 16, 28).rect('#9b4274', 58, 52, 12, 26).dots('#f2b632', [67, 65], 2).rect('#2f4a6a', 23, 49, 28, 24).rect('#4b7192', 24, 50, 26, 22); bag(s, 37, 63); for (let i = 0; i < 8; i++) s.path(i % 2 ? '#fff3dd' : '#e0648a', `M${14 + i * 8.5} 30h8.5v14q-4.2 5 -8.5 0Z`); s.rect('#7b2d5b', 12, 26, 72, 5).rect('#e0648a', 28, 10, 40, 14); 'SAMUL'.split('').forEach((c, i) => glyph(s, c, 31 + i * 7, 14, '#ffffff')); },
  'dabba-dost'(s) { raft(s, 48, 84, 66); s.ell('#ff6b3d', 48, 46, 34, 34).ell('#ffa15c', 48, 46, 27, 27); s.line('#8794a6', 3, 'M28 74V26Q28 14 48 14T68 26V74'); s.rect('#dfe7ee', 40, 12, 16, 5); for (let i = 0; i < 3; i++) { const y = 34 + i * 15; s.rect('#c3cfda', 30, y, 36, 14).rect('#eef4f8', 34, y + 1, 6, 12).rect('#93a3b5', 58, y, 5, 14).rect('#8794a6', 28, y + 12, 40, 3); } s.path('#dfe7ee', 'M30 34Q31 25 48 25T66 34Z'); s.ell('#2f9e5e', 48, 53, 4, 4).ell('#f7d58a', 80, 76, 9, 5).ell('#d98a3a', 80, 75, 6, 3).dots('#8a4a1c', [77, 74, 81, 75, 83, 74]); },
  'r-garg'(s) { raft(s, 48, 84, 78); s.rect('#7b2d5b', 18, 68, 60, 12).rect('#fff3dd', 72, 70, 6, 8).rect('#efc052', 22, 56, 54, 12).rect('#fff3dd', 70, 58, 6, 8).rect('#27a59b', 16, 45, 56, 11).rect('#fff3dd', 66, 47, 6, 7).rect('#f2b632', 26, 72, 20, 2).rect('#7b2d5b', 30, 61, 22, 2).rect('#fff3dd', 24, 49, 16, 2); s.poly('#2b2f4e', [48, 14, 82, 26, 48, 38, 14, 26]).poly('#3d4270', [30, 31, 66, 31, 66, 43, 48, 48, 30, 43]).poly('#4d5388', [48, 14, 82, 26, 48, 38, 14, 26]).line('#f2b632', 2, 'M48 26L76 29V42').rect('#f2b632', 74, 41, 5, 7); },
  experience(s) { for (const x of [10, 28, 46, 64, 82]) s.rect('#6d4a35', x, 60, 4, 28); s.rect('#bf9166', 4, 58, 88, 5).rect('#a87c57', 4, 63, 88, 5).rect('#bf9166', 4, 68, 88, 5); for (let i = 12; i < 90; i += 13) s.rect('#8a6345', i, 58, 1, 15); ['#a259ff', '#cb6429', '#a259ff', '#27a59b', '#ef6f8e'].forEach((c, i) => { const x = 11 + i * 18, h = 48 - i * 6; s.rect('#5b3f30', x, 58 - h, 2, h).poly(c, [x + 2, 58 - h, x + 16, 58 - h + 3, x + 12, 58 - h + 7, x + 16, 58 - h + 11, x + 2, 58 - h + 12]); }); },
  'tide-and-trail'(s) { s.ell('#ffa92e', 62, 26, 12).ell('#ffc65c', 60, 24, 8); s.path('#2f6f73', 'M8 82Q24 44 34 22Q46 44 56 82Z').path('#3f8a8b', 'M38 82Q52 56 62 38Q74 60 90 82Z').line('#cdebe6', 2, 'M17 72Q28 48 34 34Q42 50 50 72M24 74Q31 56 34 48Q39 58 43 74M52 74Q58 60 62 52Q70 64 76 74', 1).poly('#ffffff', [34, 21, 28, 34, 33, 32, 36, 36, 40, 33]); s.path('#e9fbff', 'M4 88Q6 62 26 60Q40 60 38 70Q32 64 27 69Q24 78 40 82Q60 84 92 78V88Z').path('#59b9c0', 'M10 86Q12 68 24 65Q19 76 34 84Z').line('#59b9c0', 1, 'M42 85Q64 87 88 82'); },
  district(s) { raft(s, 48, 86, 60); s.poly('#8f6bff', [8, 34, 30, 28, 34, 72, 14, 76]).poly('#ff8fc0', [66, 28, 88, 34, 82, 76, 62, 72]).ell('#fff3dd', 22, 52, 6).ell('#7b2d5b', 76, 52, 6); s.rect('#1b2340', 29, 8, 38, 74).rect('#5a2ed6', 32, 13, 32, 62).poly('#7a4df0', [48, 13, 64, 35, 64, 53, 48, 75, 32, 53, 32, 35]).ell('#fff3dd', 48, 41, 11, 9).ell('#e9d5bb', 48, 41, 8, 6).ell('#e2574c', 46, 40, 4, 3).ell('#2fb56f', 51, 42, 3, 2).dots('#f2b632', [47, 38, 44, 42], 2).rect('#fff', 37, 58, 22, 3).rect('#c9b8ff', 37, 63, 14, 2).dots('#ffffff', [43, 70], 2).dots('#a88cf5', [47, 70, 51, 70], 2).rect('#3a4368', 43, 10, 10, 1); },
  absolute(s) { raft(s, 48, 84, 70); s.path('#f4f9d6', 'M24 32H72V78Q48 86 24 78Z').rect('#dbe6a8', 62, 32, 10, 50, 1).rect('#22281f', 21, 17, 54, 15).ell('#3a4335', 48, 17, 27, 5); for (let i = 24; i < 74; i += 5) s.rect('#3a4335', i, 22, 2, 9); s.ell('#7bb52b', 46, 52, 12).ell('#b7e04d', 46, 52, 9).ell('#fbffe6', 46, 52, 4).dots('#22281f', [46, 45, 46, 58, 39, 52, 52, 52, 41, 47, 50, 47, 41, 56, 50, 56]).path('#2f9e5e', 'M46 40Q48 32 56 34Q55 41 46 40Z').rect('#22281f', 32, 69, 28, 3).path('#22281f', 'M74 74H90V80Q82 86 74 80Z').ell('#f3e3c0', 82, 74, 7, 3).line('#22281f', 3, 'M89 75L95 68'); },
  'better-funding'(s) { raft(s, 48, 84, 84); s.poly('#4f9c98', [8, 24, 36, 32, 36, 80, 8, 74]).poly('#f7f2ff', [36, 32, 62, 24, 62, 74, 36, 80]).poly('#ffd970', [62, 24, 90, 32, 90, 80, 62, 74]); s.poly('#7a2be0', [41, 40, 57, 36, 41, 62, 57, 58]).ell('#a259ff', 49, 34, 4).ell('#a259ff', 49, 66, 4); s.path('#f7f2ff', 'M8 58Q20 50 36 64V80L8 74Z', 1).ell('#ef6f8e', 16, 38, 4).ell('#ffd970', 26, 42, 4).ell('#ef6f8e', 77, 46, 8).ell('#c98654', 77, 46, 5).path('#2f4a6a', 'M70 72Q70 60 78 60T86 74Z', 1).rect('#7a2be0', 12, 66, 14, 2).rect('#7a2be0', 12, 70, 18, 1); },
  education(s) { raft(s, 48, 86, 80); s.rect('#8a5f42', 14, 16, 5, 66).rect('#8a5f42', 77, 16, 5, 66).rect('#a87c57', 10, 14, 76, 6).rect('#a87c57', 10, 72, 76, 6); for (let i = 22; i < 75; i += 3) s.rect('#fff3dd', i, 20, 1, 52); const c = ['#cb6429', '#f2b632', '#27a59b', '#ef6f8e', '#2b2f6b']; for (let y = 0; y < 30; y++) for (let x = 0; x < 53; x++) { const z = mod(x + (y % 12 < 6 ? y % 12 : 11 - y % 12), 12), b = Math.floor(y / 6) % 5; s.rect(z < 5 ? c[b] : z < 7 ? '#fff3dd' : c[(b + 2) % 5], 22 + x, 42 + y, 1, 1); } s.rect('#bf9166', 18, 38, 60, 4).path('#e2574c', 'M40 34Q48 28 56 34Q48 40 40 34Z').line('#e2574c', 1, 'M56 34Q66 34 74 42'); },
  bhudrishya(s) { sand(s, 48, 82, 36, 9); s.line('#f2b632', 4, 'M30 38Q32 8 48 8T66 38').line('#fff0b8', 1, 'M31 34Q34 11 48 10'); s.path('#8a3d70', 'M20 36H76L84 76Q48 86 12 76Z').path('#a85490', 'M20 36H76L78 50Q48 66 18 50Z').line('#f2b632', 1, 'M18 50Q48 67 78 50'); s.line('#f7b7d5', 1, 'M22 70Q32 56 44 68T66 66T78 72M24 75Q36 64 48 73T74 74', 1); for (let i = 0; i < 9; i++) s.dots('#ffe9a8', [24 + i * 6, 41 + Math.round(Math.sin(i * .8) * 3)], 2); s.ell('#f2b632', 48, 58, 4).ell('#fff0b8', 47, 57, 2); for (const x of [16, 80]) s.line('#ef6f8e', 1, `M${x} 40V50`).ell('#f2b632', x, 51, 2).poly('#ef6f8e', [x - 2, 53, x + 2, 53, x + 4, 66, x - 4, 66]); },
  'fiber-sheet'(s) { raft(s, 48, 86, 78); s.rect('#8a5f42', 12, 18, 4, 64).rect('#8a5f42', 80, 18, 4, 64).rect('#a87c57', 8, 16, 80, 4); s.path('#86aac6', 'M19 22H77V66Q70 72 62 67T46 68T30 67T19 68Z'); const c = ['#a9c8de', '#5f86a6', '#d6e6f0', '#a8764c', '#6f95b3']; for (let i = 0; i < 330; i++) { const x = 19 + mod(i * 37, 58), y = 22 + mod(i * 53 + (i >> 3), 47); s.rect(c[i % 41 == 0 ? 3 : i % 3 == 0 ? 0 : i % 3 == 1 ? 1 : 2 + (i % 2) * 2], x, y, i % 2 ? 2 : 1, i % 2 ? 1 : 2, 1); } s.rect('#f2b632', 26, 18, 3, 7).rect('#f2b632', 47, 18, 3, 7).rect('#f2b632', 68, 18, 3, 7).ell('#e0648a', 30, 82, 5, 3).ell('#27a59b', 39, 83, 5, 3).ell('#f2b632', 66, 82, 6, 3); },
  resort(s) { sand(s, 48, 82, 43, 9); palm(s, 14, 80, 54, 4); palm(s, 84, 80, 50, -3); s.line('#fff3dd', 1, 'M17 38Q48 46 82 40'); const dress = (x, y, a, b) => { s.path(a, `M${x - 5} ${y}h10l-1 9q7 12 8 22q-12 5 -24 0q1 -10 8 -22Z`); for (let i = 0; i < 9; i++) s.rect(b, x - 9 + mod(i * 7, 17), y + 4 + mod(i * 11, 27), 3, 2, 1); s.rect('#f2b632', x - 4, y + 9, 8, 2); }; dress(33, 41, '#fff3dd', '#2f8f9e'); dress(64, 42, '#ff8f6b', '#fff3dd'); s.path('#8fc79a', 'M43 43h12l5 6l-4 4l-2 -2v13h-11v-13l-2 2l-4 -4Z').rect('#fff3dd', 48, 43, 1, 21).rect('#fff3dd', 43, 53, 12, 1, 1); },
  skills(s) { sand(s, 48, 82, 42, 9); s.rect('#8a5f42', 8, 40, 80, 4).rect('#8a5f42', 8, 66, 80, 4).rect('#6d4a35', 8, 34, 4, 48).rect('#6d4a35', 84, 34, 4, 48); [0, 1, 2, 3].forEach(i => { const b = new Px(96, 96); board(b, 22 + i * 17, 46 + (i % 2) * 2, 180, i, 33, 7.4, 1); b.outline(); s.g.drawImage(b.c, 0, 0); }); },
  contact(s) { // campervan and bonfire
    s.rect('#fff3dd', 16, 36, 66, 20).rect('#cb6429', 12, 52, 72, 22).path('#fff3dd', 'M12 60Q12 34 24 32H76Q84 34 84 56H12Z').rect('#cb6429', 12, 55, 72, 18).rect('#a94e1b', 12, 68, 72, 5).rect('#6fc6dc', 18, 39, 16, 13).rect('#6fc6dc', 38, 39, 16, 13).rect('#6fc6dc', 58, 39, 20, 13).rect('#c9f1fb', 20, 40, 3, 11).rect('#c9f1fb', 40, 40, 3, 11).rect('#c9f1fb', 61, 40, 4, 11).ell('#20222c', 26, 75, 7).ell('#c3cfda', 26, 75, 3).ell('#20222c', 70, 75, 7).ell('#c3cfda', 70, 75, 3).ell('#ffe9a8', 82, 60, 3).rect('#fff3dd', 36, 57, 1, 14).rect('#fff3dd', 54, 57, 1, 14);
    const b = new Px(96, 96); board(b, 48, 27, 90, 0, 32, 5, 1); b.outline(); s.g.drawImage(b.c, 0, 0); s.rect('#5b3f30', 28, 30, 3, 5).rect('#5b3f30', 64, 30, 3, 5); }
};
const FONT5 = { S: ['0111', '1000', '0110', '0001', '1110'], A: ['0110', '1001', '1111', '1001', '1001'], M: ['10001', '11011', '10101', '10001', '10001'], U: ['1001', '1001', '1001', '1001', '0110'], L: ['1000', '1000', '1000', '1000', '1111'] };
function glyph(s, c, x, y, col) { FONT5[c].forEach((r, j) => [...r].forEach((b, i) => +b && s.rect(col, x + i, y + j, 1, 1))); }

const ART = {};
function sprite(name, w, h, fn, from) { const s = new Px(w, h); fn(s); return ART[name] = s.done(from); }
function buildArt() {
  for (const k in LAND) sprite('L_' + k, 96, 96, LAND[k], k == 'contact' ? 0 : 74);
  sprite('rock1', 40, 32, s => s.poly('#8fa3aa', [5, 27, 9, 12, 17, 4, 25, 8, 30, 17, 36, 27]).poly('#c5d3d6', [9, 12, 17, 4, 21, 10, 14, 17]).poly('#6f858d', [21, 10, 25, 8, 30, 17, 36, 27, 22, 27]).dots('#5f747c', [12, 21, 25, 22, 18, 17], 2), 22);
  sprite('rock2', 64, 44, s => s.poly('#8fa3aa', [4, 38, 10, 18, 20, 8, 32, 14, 36, 38]).poly('#c5d3d6', [10, 18, 20, 8, 26, 16, 16, 24]).poly('#7d939b', [28, 38, 33, 20, 44, 11, 54, 19, 60, 38]).poly('#b6c6ca', [33, 20, 44, 11, 48, 18, 38, 26]).poly('#61777f', [48, 18, 54, 19, 60, 38, 46, 38]).dots('#5f747c', [14, 30, 24, 26, 40, 32, 52, 30], 2), 33);
  sprite('coral', 44, 44, s => s.line('#e88a55', 5, 'M22 40V20M22 30L10 20V12M22 26L34 16V8M22 20L18 8M34 18L40 14').line('#ffb27d', 1, 'M21 38V20M10 18V12M34 15V8').ell('#c4643a', 22, 40, 8, 3), 36);
  sprite('log', 52, 24, s => s.poly('#8b6a50', [4, 12, 40, 5, 47, 12, 44, 18, 8, 21]).line('#6d4f3a', 1, 'M10 15L40 9M12 18L36 14').ell('#d8b58c', 7, 16, 4, 5).ell('#a8825f', 7, 16, 2, 3).line('#8b6a50', 3, 'M26 9L30 3'), 14);
  sprite('buoy', 24, 40, s => s.ell('#dfe7ee', 12, 33, 10, 5).poly('#e2574c', [5, 32, 9, 14, 15, 14, 19, 32]).poly('#ffffff', [7, 24, 8, 19, 16, 19, 17, 24]).rect('#5b3f30', 11, 6, 2, 9).ell('#ffe27a', 12, 6, 3), 32);
  sprite('flag', 40, 46, s => s.ell('#dfe7ee', 14, 41, 8, 3).rect('#8794a6', 13, 6, 2, 34).path('#d8373f', 'M15 7Q22 4 27 8T38 7V23Q32 25 27 22T15 23Z').line('#ffffff', 4, 'M16 8L37 22', 1), 38);
  sprite('pier', 46, 48, s => { for (const x of [4, 36]) s.rect('#7b6353', x, 6, 6, 38).rect('#a08672', x, 6, 2, 38); for (const y of [12, 22, 32]) s.rect('#94796a', 2, y, 42, 7).rect('#b69a86', 2, y, 42, 2); s.poly('#ffffff', [14, 14, 31, 16, 30, 27, 13, 25]).rect('#d8373f', 21, 17, 2, 5).rect('#d8373f', 21, 23, 2, 2); }, 40);
  sprite('ramp', 56, 46, s => { s.rect('#4c6b73', 8, 34, 3, 9).rect('#4c6b73', 45, 34, 3, 9).path('#35c46a', 'M15 3Q14 22 5 33H51Q42 22 41 3Z').path('#6df08f', 'M18 3Q17 20 12 30H44Q39 20 38 3Z').poly('#d9ffe4', [23, 5, 33, 5, 34, 9, 22, 9]).poly('#d9ffe4', [23, 12, 33, 12, 34, 17, 41, 17, 28, 28, 15, 17, 22, 17]).rect('#3a5a62', 3, 32, 50, 4); }, 38);
  { // drifting weed and swell are translucent and unlined
    const w = new Px(36, 30); w.line('#7fd8c0', 2, 'M8 26Q4 18 9 10M9 24Q14 18 13 12M20 27Q18 16 23 6M21 24Q28 18 27 11M30 26Q28 20 32 15').line('#d2ffe9', 1, 'M9 22Q7 17 9 12M21 22Q21 14 23 8'); ART.weed = w.c;
    const v = new Px(110, 26); v.path('#8fe9f5', 'M2 22Q20 4 55 5T108 22Q80 14 55 14T2 22Z').path('#effcff', 'M4 20Q22 2 55 3T106 20Q80 8 55 9T4 20Z').dots('#ffffff', [20, 18, 34, 16, 49, 17, 66, 15, 82, 18, 92, 21, 28, 22, 72, 21], 2); ART.swell = v.c;
    const d = new Px(48, 22); d.path('#ffffff', 'M2 20Q12 10 24 13T46 20Q34 17 24 18T2 20Z'); ART.cap = d.c;
  }
  for (let f = 0; f < 4; f++) {
    const w = Math.sin(f * Math.PI / 2) * 4, u = Math.cos(f * Math.PI / 2) * 3;
    // tapering arm along an S-curve that hooks over at the tip
    const ten = (s, x, y, h, dir, tw) => {
      const at = t => [x + dir * (Math.sin(t * 3.6) * -h * .15 + t * t * t * h * .34) + w * t * 1.3, y - h * Math.sin(Math.min(1, t * 1.02) * 1.75) / Math.sin(1.57) + (t > .85 ? (t - .85) * u * 4 : 0)];
      for (let i = 0; i <= 22; i++) { const t = i / 22, [a, b] = at(t), r = tw * .5 * (1 - t * .78); s.ell('#a5249a', a, b, r, r); }
      for (let i = 0; i <= 18; i++) { const t = i / 20, [a, b] = at(t), r = tw * .5 * (1 - t * .78); s.ell('#d057cf', a - dir * r * .45, b, r * .38, r * .6, 1); }
      for (let i = 1; i < 8; i++) { const t = i / 9, [a, b] = at(t), r = tw * .5 * (1 - t * .78); s.ell('#ffe3f6', a + dir * r * .5, b, Math.max(.8, r * .36), Math.max(.8, r * .3), 1); }
    };
    sprite('tent' + f, 84, 80, s => { ten(s, 20, 72, 46, 1, 15); ten(s, 43, 67, 28, -1, 10); ten(s, 64, 61, 50, -1, 14); }, 58);
    sprite('gull' + f, 34, 20, s => { const y = [-6, -1, 5, -1][f]; s.path('#ffffff', `M17 11Q9 ${7 + y} 2 ${10 + y}Q9 ${10 + y} 15 14Z`).path('#ffffff', `M17 11Q25 ${7 + y} 32 ${10 + y}Q25 ${10 + y} 19 14Z`).ell('#ffffff', 17, 12, 4, 3).dots('#ff9d2e', [17, 15], 2).dots('#5b6a78', [3, 10 + y, 30, 10 + y], 2); });
  }
  sprite('kraken', 110, 70, s => { s.path('#a5249a', 'M14 66Q4 30 30 14Q55 -4 80 14Q106 30 96 66Z').path('#c43fbf', 'M22 60Q14 30 36 17Q55 6 70 14Q40 20 34 60Z'); for (const x of [36, 74]) s.ell('#fff3b0', x, 40, 11, 10).ell('#1b1030', x + 1, 42, 4, 8).dots('#ffffff', [x - 1, 36], 3); s.line('#6d1468', 4, 'M23 26L46 33M87 26L64 33').path('#4c0d49', 'M46 58Q55 50 64 58L62 66H48Z').ell('#dd74da', 28, 22, 3).ell('#dd74da', 60, 12, 4, 3).ell('#dd74da', 86, 24, 3); }, 58);
  sprite('dolphin', 46, 26, s => s.path('#5f8fb4', 'M3 20Q14 2 30 6Q40 8 45 15Q38 14 34 16Q22 16 10 23L6 25Z').path('#dcecf5', 'M12 20Q24 12 40 14Q30 18 24 17Z', 1).path('#4a7698', 'M20 7L22 0L28 7Z').dots('#14172a', [37, 11]).path('#4a7698', 'M3 20L0 14L8 18Z'));
  sprite('turtle', 32, 28, s => s.ell('#6fbf73', 5, 8, 5, 3).ell('#6fbf73', 27, 8, 5, 3).ell('#6fbf73', 8, 22, 4, 2).ell('#6fbf73', 24, 22, 4, 2).ell('#8fdc8f', 16, 25, 3.4).ell('#3f7f52', 16, 14, 10, 10).ell('#5fa86a', 15, 13, 7, 7).line('#2f6340', 1, 'M16 5V23M7 14H25M9 8L23 20M23 8L9 20', 1));
  sprite('boat', 60, 62, s => s.rect('#5b3f30', 29, 6, 3, 40).poly('#fff3dd', [33, 8, 54, 40, 33, 40]).poly('#ff8f6b', [28, 12, 28, 40, 10, 40]).poly('#ffb08f', [28, 24, 28, 30, 18, 30, 22, 24]).path('#cb6429', 'M4 43H56L48 55H12Z').rect('#fff3dd', 6, 46, 48, 3, 1), 50);
  sprite('star', 18, 18, s => s.poly('#ffd23f', [9, 1, 11, 6, 17, 7, 13, 11, 14, 16, 9, 14, 4, 16, 5, 11, 1, 7, 7, 6]).dots('#fff6c9', [8, 5, 6, 8], 2));
  const heart = 'M8 14L1 7V4L3 2H6L8 4L10 2H13L15 4V7Z', bolt = 'M8 1H15L11 6H14L4 16L7 9H2Z';
  sprite('heart', 17, 17, s => s.path('#ff3b4e', heart)); sprite('heart0', 17, 17, s => s.path('#2f8fb0', heart));
  sprite('bolt', 17, 18, s => s.path('#6df08f', bolt)); sprite('bolt0', 17, 18, s => s.path('#2f8fb0', bolt));
  for (let f = 0; f < 3; f++) sprite('fire' + f, 34, 36, s => { const k = [0, 3, -3][f]; s.line('#6d4a35', 4, 'M6 33L28 28M6 28L28 33').path('#ff6b3d', `M7 29Q4 18 ${12 + k} 10Q15 15 ${17 + k} 3Q30 16 27 29Z`).path('#ffb52e', `M11 29Q11 20 ${17 - k} 12Q24 20 23 29Z`).path('#fff0b8', 'M14 29Q15 23 17 20Q20 24 20 29Z'); });
  sprite('palm', 70, 80, s => palm(s, 32, 76, 56, 7));
  sprite('visited', 20, 26, s => s.rect('#5b3f30', 3, 2, 2, 23).poly('#35c46a', [5, 2, 19, 6, 5, 12]).line('#ffffff', 1, 'M7 7L9 9L13 5', 1));
  // water: soft chevrons and curls that tile
  const T = 220, w = mk(T, T), g = w.getContext('2d'); g.lineCap = 'round';
  const wrap = (x, y, f) => { for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
  const soft = new Px(60, 24); soft.path('#ffffff', 'M2 16Q18 14 29 6Q40 14 58 16Q40 17 29 13Q18 17 2 16Z');
  const curl = new Px(64, 34); curl.line('#ffffff', 1, 'M4 22Q2 12 12 12Q20 14 30 13Q36 4 50 3Q62 4 60 18M6 24Q20 30 34 27Q44 22 40 18');
  const R = rnd(5); g.globalAlpha = .13; for (let i = 0; i < 9; i++) { const x = R() * T | 0, y = (i * T / 9) | 0; wrap(x, y, () => g.drawImage(soft.c, 0, 0)); }
  g.globalAlpha = .2; for (let i = 0; i < 5; i++) { const x = (i * 97 + 20) % T, y = (i * 83 + 30) % T; wrap(x, y, () => g.drawImage(curl.c, 0, 0)); }
  ART.water = w;
  const b = mk(T, T), h = b.getContext('2d'); h.fillStyle = '#fff'; h.globalAlpha = .05;
  for (let i = 0; i < 8; i++) { const x = R() * T | 0, y = R() * T | 0, q = new Px(120, 50); q.ell('#ffffff', 60, 25, 34 + R() * 24, 9 + R() * 13); for (const m of [-T, 0, T]) for (const n of [-T, 0, T]) h.drawImage(q.c, x + m, y + n); }
  ART.water2 = b;
}
function rnd(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
