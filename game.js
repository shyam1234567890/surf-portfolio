// The surf engine. World units are art pixels; everything below z = 0 is the sea.
const Game = (() => {
  const cv = document.getElementById('sea'), G = cv.getContext('2d');
  const back = mk(1, 1), B = back.getContext('2d'), front = mk(1, 1), F = front.getContext('2d'), tmp = mk(64, 70), T = tmp.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GAP = 330, TOP = 360, PPM = 4;
  let W = 1, H = 1, S = 3, dpr = 1, time = 0, ents = [], pops = [], parts = [], trail = [], nameArt = null;
  let mode = 'start', focus = null, shake = 0, wipe = null, hint = '';
  const on = {}; const emit = (k, ...a) => on[k] && on[k](...a);
  const P = { x: 0, y: 0, z: 0, vz: 0, a: -30, tilt: 0, v: 0, spin: 0, hp: 3, en: 1, boost: 0, safe: 0, crash: 0, slow: 0, board: 0, best: 0, tricks: 0, dir: 1, stop: false, turn: 0 }; // dir 1 rides down to the beach, -1 rides back up
  const cam = { x: 0, y: 0 }, keys = {}, ptr = { down: false, x: 0, y: 0, t: 0, on: false, ui: false, hold: false }; // on: the mouse steers; ui: it is over a button; hold: it is on the surfer
  const visited = new Set(), found = new Set(); let docked = null, look = .5, stopT = 0;
  const wrap = a => mod(a + 180, 360) - 180, base = () => P.dir < 0 ? 180 : 0, touch = matchMedia('(pointer: coarse)').matches;
  const K = { on: false, y: 0, x: 0, t: 0, done: false };

  const side = [-1, 1, -1, 1, -1, 1, 1, -1, 1, -1, 1, -1, 1, -1, 1, 0];
  STOPS.forEach((s, i) => { s.x = side[i] * (56 + (i * 23) % 34); s.y = TOP + i * GAP + (i > 9 ? 460 : 0); }); // open water after stop 9 is the kraken's
  const END = STOPS[STOPS.length - 1], SHORE = END.y + 12;

  /* ---------- world ---------- */
  function build() {
    const R = rnd(42); ents = [];
    const add = (art, x, y, o = {}) => { const e = { art, x, y, ...o }; ents.push(e); return e; };
    const clear = (x, y, r) => STOPS.every(s => Math.hypot((s.x - x) * .9, s.y - 12 - y) > r) && ents.every(e => e.stop || Math.hypot(e.x - x, (e.y - y) * 1.3) > 34);
    STOPS.forEach(s => add('L_' + s.id, s.x, s.y, { stop: s, r: 0 }));
    // the opening view: scenery around the surfer, clear water below
    [['rock2', -146, 2, 24], ['weed', 40, 34], ['coral', 124, -14, 14], ['rock1', 150, 2, 14], ['weed', 98, 4], ['tent3', -84, 32, 0], ['buoy', 82, 26, 9], ['weed', -150, 26], ['boat', 204, 30, 22], ['cap', 48, -22], ['rock1', -232, 26, 14]].forEach(([a, x, y, r]) => add(a, x, y, { r: r || 0, flat: r === undefined ? 1 : 0, bob: a == 'boat' || a == 'buoy' ? 1 : 0, deco: a[0] == 't' }));
    const kinds = [['rock1', 14], ['rock2', 24], ['coral', 14], ['log', 18], ['buoy', 9], ['flag', 9], ['pier', 17]];
    for (let y = 150; y < SHORE - 150; y += 26) {
      const far = y / SHORE;
      for (let n = 0; n < 2; n++) {
        const x = (R() - .5) * 440, yy = y + R() * 26;
        if (R() < .32 + far * .2 && clear(x, yy, 88)) { const k = kinds[R() * kinds.length | 0]; add(k[0], x, yy, { r: k[1] }); if (R() < .4) add('weed', x + 26, yy + 14, { flat: 1 }); }
      }
      if (R() < .5) { const x = (R() - .5) * 420; if (clear(x, y, 60)) add('weed', x, y, { flat: 1 }); }
      // outer reef, only ever scenery
      for (const d of [-1, 1]) for (let n = 0; n < 2; n++) if (R() < .55) add(['rock2', 'rock1', 'coral', 'weed', 'weed', 'cap'][R() * 6 | 0], d * (285 + R() * 420), y + R() * 26, { flat: 0, r: 13 });
    }
    STOPS.slice(0, -1).forEach((s, i) => {
      const y = s.y + 165, x = -s.x * .3 + (R() - .5) * 60;
      const free = (x, y, w) => { ents = ents.filter(e => e.stop || !e.r || Math.abs(e.x - x) > w || Math.abs(e.y - y) > 48); };
      if (i % 2 == 0) { free(x, y, 60); add('ramp', x, y, { ramp: 1, flat: 1 }); free(x, y + 90, 50); add('bolt', x, y + 96, { pick: 'bolt', hover: 26 }); }
      else if (i % 4 == 1) { free(x, y, 70); add('swell', x, y, { swell: 1, flat: 1, x0: x }); }
      else { add('bolt', x, y, { pick: 'bolt', hover: 5 }); }
      if (i % 5 == 3) add('heart', -x - 40, y + 30, { pick: 'heart', hover: 5 });
    });
    for (const [i, dx] of [[7, 10], [8, -50], [10, 60], [12, -20]]) { const y = STOPS[i].y + 165, x = -STOPS[i].x * .8 + dx; ents = ents.filter(e => e.stop || Math.hypot(e.x - x, e.y - y) > 52); add('tent0', x, y, { tent: 1, up: 0, r: 27 }); }
    const all = Object.values(SKILLS).flat();
    all.forEach((name, i) => { const y = 215 + i * (SHORE - 430) / all.length, near = STOPS.reduce((a, s) => Math.abs(s.y - y) < Math.abs(a.y - y) ? s : a); let x = Math.sin(i * 1.9) * 75; if (Math.abs(near.y - y) < 80 && Math.abs(near.x - x) < 75) x = near.x - Math.sign(near.x || 1) * 95; ents = ents.filter(e => !e.r || e.stop || e.tent || Math.hypot(e.x - x, e.y - y) > 40); add('star', x, y, { pick: 'star', name, hover: 5 }); });
    for (let i = 0; i < 9; i++) add('dolphin', 0, 0, { fly: 'dolphin', px: (R() - .5) * 380, py: 260 + i * 580, k: R() * 9 });
    for (let i = 0; i < 12; i++) add('gull0', 0, 0, { fly: 'gull', px: (R() - .5) * 400, py: 60 + i * 420, k: R() * 9 });
    for (let i = 0; i < 5; i++) add('turtle', 0, 0, { fly: 'turtle', px: (R() - .5) * 300, py: 480 + i * 960, k: R() * 9 });
    for (let i = 0; i < 6; i++) add('boat', (i % 2 ? 1 : -1) * (205 + i * 9), 520 + i * 760, { r: 22, bob: 1 });
    [[-150, 60], [-95, 92], [130, 74], [190, 50], [-240, 70], [270, 90], [-340, 60], [360, 70]].forEach(([x, y]) => add('palm', x, SHORE + y, { land: 1 }));
    add('fire0', END.x + 66, SHORE + 26, { fire: 1, land: 1 });
  }

  /* ---------- sizing and the name in the water ---------- */
  function size() {
    const r = cv.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    S = Math.max(2, Math.round(Math.min(r.width / 330, r.height / 250))); if (r.width < 620) S = 2;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    W = Math.ceil(r.width / S) + 2; H = Math.ceil(r.height / S) + 2;
    back.width = front.width = W; back.height = front.height = H; drawName();
  }
  function drawName() {
    const wide = W > 330, lines = wide ? ['SHYAMU KORWA'] : ['SHYAMU', 'KORWA'];
    const m = mk(8, 8).getContext('2d'); m.font = '100px "Jersey 15"';
    const fs = Math.min(wide ? 110 : 88, 100 * (W - 26) / Math.max(...lines.map(l => m.measureText(l).width))), lh = fs * .68 | 0, h = lh * lines.length + 16;
    const s = new Px(W, h), txt = (col, dx, dy) => s._stamp(col, g => { g.font = fs + 'px "Jersey 15"'; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, W / 2 + dx, lh * (i + 1) + dy)); });
    txt('#168db4', 0, 6); txt('#1b9dc4', 0, 4); txt('#8be9f7', 0, 2); txt('#ffffff', 0, 0);
    for (let i = 0; i < W * h / 260; i++) { const x = (i * 71) % W, y = (i * 37 + (i >> 2) * 5) % h; s.rect('#c9f7fd', x, y, 3 + i % 4, 1, 1); }
    nameArt = s.c;
  }
  // with a mouse the camera drifts less sideways, so the surfer can really reach the pointer anywhere on screen
  const track = () => touch ? .86 : Math.max(.15, Math.min(.86, 1 - (W / 2 - 34) / 238));
  const anchor = () => mode == 'start' ? (W < 330 ? .47 : .5) : P.dir < 0 ? .64 : .4; // leave more water ahead than behind

  /* ---------- light: a whole day passes between the first stop and the beach ---------- */
  const DAY = [
    [0, '#3cc4ee', '#2ec2cf', '#ffffff', 0, 0], [.34, '#2fb9da', '#27b0b6', '#ffffff', 0, 0], [.47, '#f0b060', '#d98f73', '#ff9a3c', .16, 0],
    [.58, '#c8638c', '#7a4f9c', '#c04a9a', .26, .3], [.70, '#232f78', '#151d55', '#1c2470', .46, 1], [.88, '#1f3580', '#17265f', '#1c2c70', .42, 1], [1, '#f2a98c', '#7cc4cf', '#ff9e80', .12, .15]];
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function light() {
    const f = Math.max(0, Math.min(1, P.y / SHORE)); let i = 0; while (i < DAY.length - 2 && f > DAY[i + 1][0]) i++;
    const a = DAY[i], b = DAY[i + 1], t = Math.min(1, (f - a[0]) / (b[0] - a[0]));
    return { a: mix(a[1], b[1], t), b: mix(a[2], b[2], t), tint: mix(a[3], b[3], t), k: a[4] + (b[4] - a[4]) * t, n: a[5] + (b[5] - a[5]) * t };
  }

  /* ---------- simulation ---------- */
  const say = (txt, x, y, col = '#ffffff') => pops.push({ txt, x, y, t: 0, col });
  const spray = (x, y, n, col = '#ffffff', p = 60) => { for (let i = 0; i < n; i++) parts.push({ x, y, z: 2, vx: (Math.random() - .5) * p * 2, vy: (Math.random() - .5) * p, vz: 30 + Math.random() * p, t: 0, col }); };
  function hurt(e) {
    if (P.safe > 0 || P.z > 9) return;
    P.hp--; P.crash = 1; P.safe = 3; P.v = 0; P.boost = 0; shake = calm ? 0 : .35; spray(P.x, P.y, 26); Sound.crash();
    const d = Math.sign(P.x - e.x) || 1; P.x += d * 14; P.y -= 6 * P.dir;
    if (P.hp <= 0) { say('Wipeout! Paddling back out', P.x, P.y - 50, '#ffd23f'); P.crash = 2; setTimeout(() => { P.hp = 3; emit('hud'); }, 1500); }
    else say('Ouch', P.x, P.y - 50, '#ffd23f');
    emit('hud');
  }
  function sim(dt) {
    time += dt; shake = Math.max(0, shake - dt);
    if (wipe) { const p = wipe.t; wipe.t += dt * 1.5; if (p < 1 && wipe.t >= 1) wipe.mid(); if (wipe.t >= 2) wipe = null; }
    pops = pops.filter(p => (p.t += dt) < 1.7);
    parts = parts.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 230 * dt; p.z += p.vz * dt; return p.z > 0; });
    const live = mode == 'surf' && !focus && !(wipe && wipe.t < 1);
    if (live) ride(dt);
    if (focus) { const q = 1 - Math.exp(-dt * 6); P.x += (focus.x - (focus == END ? 52 : 62) - P.x) * q; P.y += ((focus == END ? SHORE - 6 : focus.y + 12) - P.y) * q; P.a += (30 - P.a) * q; trail = trail.filter(t => (t.t += dt) < 1.5); }
    // camera: follow the surfer, or frame the stop beside an open panel
    look += (anchor() - look) * (1 - Math.exp(-dt * 2.6)); let tx = P.x * track(), ty = P.y - H * look;
    if (focus) { const r = cv.getBoundingClientRect(), wideP = r.width > 820; tx = focus.x + (wideP ? (Math.min(600, r.width * .55) / S) / 2 : 0); ty = focus.y - 40 - H * (wideP ? .5 : .17); }
    const q = 1 - Math.exp(-dt * (focus ? 5 : 9)); cam.x += (tx - cam.x) * q; cam.y += (ty - cam.y) * (focus || mode == 'start' ? q : 1 - Math.exp(-dt * 14));
  }
  function ride(dt) {
    P.safe = Math.max(0, P.safe - dt);
    if (P.crash > 0) { P.crash -= dt; if (P.crash <= 0) { P.a = base(); P.tilt = 0; } return; }
    const air = P.z > 0, L = keys.left, Rr = keys.right; let want = 0;
    if (L) want = -62; if (Rr) want = 62;
    if (ptr.down && time - ptr.t > .09) { const dx = ptr.x / S - (P.x - cam.x + W / 2); want = Math.max(-68, Math.min(68, dx * 1.25)); P.stop = false;
      // holding well above or below the surfer points them that way
      const dy = ptr.y / S - (P.y - cam.y - 14); if (!air && time - ptr.t > .2 && Math.abs(dy) > 44 && Math.abs(dx) < Math.abs(dy) * .6 && Math.sign(dy) != P.dir) turn(Math.sign(dy)); }
    let side = 0;
    if (ptr.ui && !air) P.stop = true; // wait while the mouse is on a button
    else if (ptr.on) {
      const dx = Math.max(-226, Math.min(226, ptr.x / S + cam.x - W / 2)) - P.x, dy = ptr.y / S + cam.y - (P.y - 14), far = Math.hypot(dx, dy);
      ptr.hold = far < (ptr.hold ? 26 : 15); side = Math.abs(dx) > 40 ? Math.sign(dx) : 0;
      if (!air) {
        const behind = dy * P.dir < -14, top = P.y < 60 && dy < 0; P.stop = ptr.hold || (top && Math.abs(dx) < 26);
        if (!P.stop && behind && !top) turn(Math.sign(dy), Math.abs(dx) > 12 ? Math.sign(dx) : 0);
        want = Math.max(-80, Math.min(80, Math.atan2(dx, Math.max(0, dy * P.dir)) * 180 / Math.PI));
      }
    }
    if (P.stop && !air && time - stopT > .4 && (P.dir > 0 ? keys.up : keys.down)) turn(-P.dir);
    if (P.dir < 0 && P.y < 40) { turn(1); say('Back at the start', P.x, P.y - 52); }
    if (P.x < -238 && want < 25) want = 30; if (P.x > 238 && want > -25) want = -30;
    if (air) {
      const s = L ? -1 : Rr ? 1 : ptr.down ? Math.sign(want) : side; P.spin += s * 430 * dt; P.a += s * 430 * dt;
      P.vz -= 210 * dt; P.z += P.vz * dt;
      if (P.z <= 0) {
        P.z = 0; const turns = Math.round(Math.abs(P.spin) / 180) * 180; spray(P.x, P.y, 14); Sound.splash(); P.a = base();
        if (turns) { P.tricks++; P.en = Math.min(3, P.en + 1); say(turns + (P.spin < 0 ? ' backside' : ' frontside') + '! +1 boost', P.x, P.y - 52, '#6df08f'); emit('hud'); }
        P.spin = 0;
      }
    } else {
      const goal = P.stop ? (Math.sin(P.a * Math.PI / 180) < 0 ? -84 : 84) : P.dir < 0 ? 180 - want : want; let d = wrap(goal - P.a);
      if (P.turn) { if (Math.abs(d) < 80) P.turn = 0; else if (Math.sign(d) != P.turn) d += 360 * P.turn; } // carve round the chosen way
      P.a = wrap(P.a + Math.max(-250 * dt, Math.min(250 * dt, d * (1 - Math.exp(-dt * (want ? 6 : 3.2))))));
    }
    P.boost = Math.max(0, P.boost - dt); P.slow = Math.max(0, P.slow - dt);
    const top = P.stop ? 0 : P.boost > 0 ? 205 : P.slow > 0 ? 58 : 112;
    P.v += (top - P.v) * (1 - Math.exp(-dt * (P.stop ? 5 : 3)));
    const h = (air ? base() : P.a) * Math.PI / 180; P.x += Math.sin(h) * P.v * dt; P.y += Math.cos(h) * P.v * dt * (air ? 1.1 : 1);
    if (!air && P.v > 12) { trail.push({ x: P.x - Math.sin(h) * 9, y: P.y - Math.cos(h) * 6, a: h, t: 0, b: P.boost > 0 }); if (Math.random() < P.v / 420) parts.push({ x: P.x, y: P.y - 4, z: 1, vx: (Math.random() - .5) * 40 - Math.sin(h) * 40, vy: -20, vz: 26 + Math.random() * 22, t: 0, col: '#fff' }); }
    trail = trail.filter(t => (t.t += dt) < 1.5);
    P.best = Math.max(P.best, P.y);

    for (const e of ents) {
      if (e.gone || e.fly || e.land) continue; const dx = P.x - e.x, dy = P.y - e.y; if (Math.abs(dy) > 170) continue;
      if (e.tent) { const near = Math.hypot(dx, dy) < 118; e.up = Math.max(0, Math.min(1, e.up + (near ? dt * 1.9 : -dt))); }
      if (e.stop) {
        const s = e.stop, inside = Math.abs(dx) < (s == END ? 999 : 50) && dy > -34 && dy < 34; if (docked == s) { // the ring works again once you are well clear of it; until then, slide round the island
          if (Math.abs(dy) > 74 || (Math.abs(dx) > 110 && s != END)) docked = null; else if (inside && s != END) P.x += (Math.sign(dx) || -1) * 130 * dt; continue;
        }
        if (!inside) continue;
        if (P.z <= 14) return open(s);
      } else if (e.pick) {
        if (Math.abs(dx) < 19 && Math.abs(dy) < 17 && Math.abs(P.z - (e.hover > 9 ? 22 : 3)) < 26) {
          e.gone = true; Sound.pick(); spray(P.x, P.y, 8, e.pick == 'star' ? '#ffd23f' : '#6df08f');
          if (e.pick == 'star') { found.add(e.name); say('+ ' + e.name, P.x, P.y - 48, '#ffd23f'); }
          if (e.pick == 'bolt') P.en = Math.min(3, P.en + 1); if (e.pick == 'heart') { P.hp = Math.min(3, P.hp + 1); say('+1 heart', P.x, P.y - 48, '#ff9fb0'); }
          emit('hud');
        }
      } else if (e.ramp) { if (!air && Math.abs(dx) < 24 && dy > -8 && dy < 12) { P.vz = 128; P.z = 1; P.spin = 0; P.v = Math.max(P.v, 140); Sound.jump(); say(touch ? 'Hold a side to spin' : 'Point to a side to spin', P.x, P.y - 56); } }
      else if (e.swell) { if (!air && P.boost <= 0 && Math.abs(dx) < 50 && Math.abs(dy) < 9) { P.boost = 1.3; P.vz = 58; P.z = 1; P.spin = 0; Sound.jump(); say('Caught the swell', P.x, P.y - 52, '#8ff4ff'); } }
      else if (e.art == 'weed') { if (!air && Math.abs(dx) < 14 && Math.abs(dy) < 8) P.slow = .4; }
      else if (e.r && !e.flat) { const d = dx * dx + dy * dy * 3.4, r = e.r + 5; if (d < r * r && (!e.tent || e.up > .75)) { hurt(e); return; } }
    }
    // the kraken hunts in the long gap after stop 9
    const k0 = STOPS[9].y + 60;
    if (!K.done && !K.on && P.dir > 0 && P.y > k0 && P.y < k0 + 260) { K.on = true; K.t = 0; K.y = P.y - Math.min(80, H * .3); K.x = P.x; say(touch ? 'Kraken! Hit boost' : 'Kraken! Click to outrun it', P.x, P.y - 64, '#ff9be6'); Sound.growl(); P.en = Math.max(P.en, 1); emit('hud'); }
    if (K.on) {
      K.t += dt; K.x += (P.x - K.x) * dt * 1.6; K.y += (K.t < 5.5 ? 122 : -60) * dt; K.y = Math.max(K.y, K.t < 5.5 ? P.y - Math.min(80, H * .3) : -1e9);
      if (K.t < 7.5 && P.safe <= 0 && P.z < 9 && P.y - K.y < 24 && Math.abs(P.x - K.x) < 40) { hurt(K); K.t = 9; }
      if (K.t > 7.5 && Math.abs(P.y - K.y) > H * .5) { K.on = false; K.done = true; if (P.crash <= 0) say('Lost it. Good dog.', P.x, P.y - 52, '#6df08f'); }
    }
    if (P.y >= SHORE - 14) { P.y = SHORE - 14; P.v = 0; }
  }
  function boost() { if (mode != 'surf' || focus || P.crash > 0 || P.en < 1 || P.boost > .3) return; P.en--; P.boost = 1.7; P.stop = false; P.slow = 0; spray(P.x, P.y, 16, '#8ff4ff'); Sound.jump(); emit('hud'); }
  function turn(d, side) { if (d == P.dir && !P.stop) return; const s = Math.sin(P.a * Math.PI / 180); if (d != P.dir) P.turn = (side ? side : keys.left ? -1 : keys.right ? 1 : Math.abs(s) > .3 ? Math.sign(s) : P.x > 0 ? -1 : 1) * -d; P.dir = d; P.stop = false; Sound.pick(); emit('hud'); }
  // the arrow against your heading stops you first; a second press, or holding it, turns you round
  function arrow(d) { if (P.z > 0 || P.crash > 0) return; if (P.stop || d == P.dir) return turn(d); P.stop = true; stopT = time; }
  const flip = () => { if (mode == 'surf' && !focus && P.z <= 0 && P.crash <= 0) turn(-P.dir); };
  const letGo = () => ptr.on = ptr.ui = ptr.hold = false; // ride straight on until the mouse next moves
  function open(s) { docked = s; visited.add(s.id); P.v = P.crash = 0; if (P.hp <= 0) P.hp = 3; P.z = 0; P.spin = 0; keys.left = keys.right = keys.up = keys.down = ptr.down = P.stop = false; P.turn = 0; focus = s; Sound.dock(); emit('open', s); }
  function leave() {
    const s = focus; focus = null; letGo(); if (!s) return;
    if (mode == 'start') mode = 'surf';
    if (s == END) { P.dir = 1; P.stop = true; say(touch ? 'Tap Turn to ride back up' : 'Point up the sea to ride back', P.x, P.y); }
    P.x = s == END ? s.x - 74 : P.dir < 0 ? s.x - 68 : s.x * .8; P.y = s == END ? SHORE - 14 : P.dir < 0 ? s.y + 8 : s.y + 40; P.a = s == END ? -84 : base(); P.tilt = 0; emit('hud'); P.safe = 2; trail = []; if (K.on) { K.on = false; K.done = true; }
    if (s != END) ents.forEach(e => { if (e.r && !e.stop && !e.land && Math.hypot(e.x - P.x, e.y - P.y) < 55) e.gone = true; });
  }
  function splash(mid) { calm ? mid() : wipe ? 0 : wipe = { t: 0, mid }; }
  function sail(s, dir = 1) { splash(() => { letGo(); focus = null; mode = 'surf'; P.dir = dir; P.stop = false; P.x = s.x; P.y = s.y - 40; P.v = 60; P.a = P.tilt = P.z = 0; P.safe = 1.5; trail = []; K.on = false; cam.x = P.x * track(); look = anchor(); cam.y = P.y - H * look; open(s); }); }
  function start() { letGo(); mode = 'surf'; P.a = 0; P.safe = 1; }
  function again(fresh) { splash(() => { letGo(); if (fresh) { found.clear(); P.best = P.tricks = 0; } keys.left = keys.right = keys.up = keys.down = false; focus = null; mode = 'surf'; Object.assign(P, { x: 0, y: 0, z: 0, a: 0, v: 0, hp: 3, en: 2, safe: 2, crash: 0, dir: 1, stop: false, turn: 0 }); docked = null; visited.clear(); K.done = K.on = false; build(); ents.forEach(e => { if (e.pick == 'star' && found.has(e.name)) e.gone = true; }); trail = []; cam.x = 0; cam.y = -H * .4; emit('hud'); }); }
  const next = () => P.dir < 0 ? STOPS.findLast(s => s.y < P.y - 40) : STOPS.find(s => !visited.has(s.id) && s.y > P.y - 30);

  /* ---------- drawing ---------- */
  function flyers(e) {
    if (e.fly == 'gull') { e.x = e.px + mod(time * 26 + e.k * 90, 900) - 450; e.y = e.py + Math.sin(time * .5 + e.k) * 24; e.h = 62; e.art = 'gull' + (Math.floor(time * 6 + e.k) % 4); }
    else if (e.fly == 'turtle') { e.x = e.px + Math.sin(time * .22 + e.k) * 70; e.y = e.py + time * 5 % 400; e.under = 1; }
    else { const c = mod(time * .42 + e.k, 2.2); e.hide = c > 1; e.x = e.px + (c - .5) * 86; e.y = e.py; e.h = Math.sin(c * Math.PI) * 30 - 6; e.rot = (c - .5) * 2.1; e.clip = 1; if (c < .06 && !e.s) { e.s = 1; } if (c > .5) e.s = 0; }
  }
  function ring(g, x, y, r, a, dash) { g.globalAlpha = a; g.fillStyle = '#fff'; const n = r * 3 | 0; for (let i = 0; i < n; i++) { if (dash && (i + Math.floor(time * 14)) % 12 > 6) continue; const t = i / n * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * .34), dash ? 2 : 1, dash ? 2 : 1); } g.globalAlpha = 1; }
  function drawEnt(g, e, ox, oy) {
    const art = ART[e.tent || e.deco ? 'tent' + (Math.floor(time * 5) % 4) : e.fire ? 'fire' + (Math.floor(time * 9) % 3) : e.art]; if (!art) return;
    let x = Math.round(e.x - ox - art.width / 2), y = Math.round(e.y - oy - art.height + 6);
    if (x > W + 20 || x < -art.width - 20 || y > H + 60 || y < -art.height - 80) return;
    if (e.swell) { e.x = e.x0 + Math.sin(time * .7) * 16; y += Math.round(Math.sin(time * 2) * 2); g.globalAlpha = .92; }
    if (e.stop) {
      const s = e.stop, seen = visited.has(s.id); if (s != END) { const c = time * .6 % 1; ring(g, e.x - ox, e.y - oy - 5, 44 + c * 9, .5 * (1 - c)); ring(g, e.x - ox, e.y - oy - 1, 56, seen ? .5 : .95, true); y += Math.round(Math.sin(time * 1.4 + s.y) * 1.2); } else y += 18;
      g.drawImage(art, x, y); if (seen && s != END) g.drawImage(ART.visited, x + 82, y + 46); return;
    }
    if (e.fly == 'gull') { g.globalAlpha = .16; g.fillStyle = '#06253a'; g.fillRect(x + 9, Math.round(e.y - oy), 16, 3); g.globalAlpha = 1; y -= e.h; }
    if (e.fly == 'dolphin') { if (e.hide) return; const c = Math.min(1, 1); for (const d of [-43, 43]) ring(g, e.px + d - ox, e.y - oy, 9, .5); g.save(); g.beginPath(); g.rect(0, 0, W, Math.round(e.y - oy)); g.clip(); g.translate(Math.round(e.x - ox), Math.round(e.y - oy - e.h)); g.rotate(e.rot); g.drawImage(art, -23, -13); g.restore(); return; }
    if (e.under) { g.globalAlpha = .55; }
    if (e.pick) { y -= Math.round(e.hover + Math.sin(time * 4 + e.y) * 2); g.globalAlpha = .2; g.fillStyle = '#06253a'; g.fillRect(x + 4, Math.round(e.y - oy + 2), 10, 3); g.globalAlpha = 1; }
    if (e.bob) y += Math.round(Math.sin(time * 1.6 + e.y) * 1.5);
    if (e.tent) {
      const near = e.up > .02; ring(g, e.x - ox, e.y - oy - 4, 20 + Math.sin(time * 5) * 3, .6); if (!near) { g.fillStyle = '#5b1c66'; g.globalAlpha = .3; g.fillRect(x + 18, Math.round(e.y - oy - 8), 40, 7); g.globalAlpha = 1; return; }
      const h = Math.round(art.height * e.up); g.drawImage(art, 0, 0, art.width, h, x, y + art.height - h, art.width, h); return;
    }
    if (e.r && !e.land && !calm) { const c = (time * .5 + e.x * .01 + 9) % 1; ring(g, e.x - ox, e.y - oy - 2, e.r + 2 + c * 7, .35 * (1 - c)); }
    g.drawImage(art, x, y); g.globalAlpha = 1;
  }
  function tint(g, w, h, L) { if (L.k < .01) return; g.globalCompositeOperation = 'source-atop'; g.globalAlpha = L.k; g.fillStyle = L.tint; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  function glow(x, y, r, col, a) { G.globalCompositeOperation = 'lighter'; const q = G.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, '#00000000'); G.globalAlpha = a; G.fillStyle = q; G.fillRect(x - r, y - r, r * 2, r * 2); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; }

  function draw() {
    const u = S * dpr, L = light(), sh = shake ? Math.sin(time * 70) * shake * 9 : 0;
    const cx = cam.x - W / 2 + sh, cy = cam.y, ox = Math.floor(cx), oy = Math.floor(cy), fx = (ox - cx) * u, fy = (oy - cy) * u;
    // sea
    for (let i = 0; i < 32; i++) { B.fillStyle = mix(L.a, L.b, i / 31); B.fillRect(0, Math.floor(H * i / 32), W, Math.ceil(H / 32) + 1); }
    const tile = (img, px, py, a) => { B.globalAlpha = a; for (let x = -mod(px, 220); x < W; x += 220) for (let y = -mod(py, 220); y < H; y += 220) B.drawImage(img, x, y); B.globalAlpha = 1; };
    tile(ART.water2, Math.floor(ox * .8 + time * 5), Math.floor(oy * .9), 1); tile(ART.water, Math.floor(ox + Math.sin(time * .5) * 6), Math.floor(oy - time * 4), 1 - L.n * .45);
    if (L.n > .1) { B.fillStyle = '#dff6ff'; for (let i = 0; i < 90; i++) { const x = mod(i * 137 - ox * .6, W + 20), y = mod(i * 91 - oy * .6, H + 20); B.globalAlpha = L.n * (.25 + .5 * Math.abs(Math.sin(time * 1.3 + i))); B.fillRect(x | 0, y | 0, i % 9 ? 1 : 2, 1); } B.globalAlpha = 1; }
    // shore
    if (SHORE - oy < H + 30) {
      for (let x = 0; x < W; x += 1) { const wx = x + ox, e = Math.round(SHORE + 6 + Math.sin(wx * .03) * 7 + Math.sin(wx * .011 + 1) * 9 - oy), w = Math.round(Math.sin(time * 1.1 + wx * .02) * 4); B.fillStyle = '#f7dca0'; B.fillRect(x, e, 1, H); B.fillStyle = '#e0b878'; B.fillRect(x, e, 1, 9 + w); B.fillStyle = '#ffffff'; B.fillRect(x, e - 3 + w, 1, 3); B.globalAlpha = .4; B.fillRect(x, e - 13 + w * 2, 1, 2); B.globalAlpha = 1; }
      B.fillStyle = '#e8c486'; for (let i = 0; i < 80; i++) B.fillRect(mod(i * 67 - ox, 900), SHORE + 32 + (i * 29) % 160 - oy, 2, 1);
    }
    // the name, drifting row by row
    const ny = Math.round((W < 330 ? -H * .385 : -H * .36) - oy + 0);
    if (nameArt && ny > -nameArt.height && ny < H) for (let r = 0; r < nameArt.height; r++) B.drawImage(nameArt, 0, r, W, 1, Math.round(-W / 2 - ox + (calm ? 0 : Math.sin(r * .16 + time * 1.7) * 1.8)), ny + r, W, 1);
    // wake
    const wc = L.n > .4 ? '#6ff5ff' : '#ffffff';
    for (const t of trail) { const k = 1 - t.t / 1.5, w = 4 + t.t * 15, nx = Math.cos(t.a), nyy = -Math.sin(t.a) * .7; B.fillStyle = t.b ? '#8ff4ff' : wc; B.globalAlpha = k * .8; for (const d of [-1, 1]) B.fillRect(Math.round(t.x + nx * w * d - ox), Math.round(t.y + nyy * w * d - oy), 2 + (k > .6 ? 1 : 0), 2); B.globalAlpha = k * k * .4; B.fillRect(Math.round(t.x - 4 - ox), Math.round(t.y - oy), 8, 2); } B.globalAlpha = 1;

    F.clearRect(0, 0, W, H); const tb = mk2(); tb.g.clearRect(0, 0, W, H);
    ents.forEach(e => e.fly && flyers(e));
    const list = ents.filter(e => !e.gone && e.y - oy > -90 && e.y - oy < H + 100).sort((a, b) => (b.flat || b.under || 0) - (a.flat || a.under || 0) || a.y - b.y);
    for (const e of list) drawEnt((e.y <= P.y || e.flat || e.under) && e.fly != 'gull' ? tb.g : F, e, ox, oy);
    if (K.on) { const a = ART.kraken, w = Math.round(Math.sin(time * 7) * 3); tb.g.drawImage(a, Math.round(K.x - ox - 55), Math.round(K.y - oy - 62 + w)); for (const d of [-1, 1]) { const t = ART['tent' + (Math.floor(time * 7) % 4)]; tb.g.drawImage(t, Math.round(K.x - ox + d * 66 - 42), Math.round(K.y - oy - 58)); } }
    tint(tb.g, W, H, L); tint(F, W, H, L); B.drawImage(tb.c, 0, 0);
    G.imageSmoothingEnabled = false; G.drawImage(back, fx, fy, W * u, H * u);
    // surfer, drawn at screen resolution so motion stays smooth
    if (!(focus && mode != 'start' && focus == END) || true) {
      const bob = P.z > 0 || calm ? 0 : Math.sin(time * 2.6) * 1.2, sp = surfer(P.crash > 0 ? 0 : P.a, P.board, P.crash > 0 ? 'crash' : P.z > 0 ? 'air' : 'ride');
      T.clearRect(0, 0, 64, 70); T.drawImage(sp, 0, 0); tint(T, 64, 70, { tint: L.tint, k: L.k * .55 });
      const px = (P.x - cx - 32) * u, py = (P.y - cy - 52 + bob) * u;
      if (P.z > 0) { G.globalAlpha = .25; G.fillStyle = '#06253a'; const w = Math.round(26 - P.z * .15); G.fillRect((P.x - cx - w / 2) * u, (P.y - cy) * u, w * u, 5 * u); G.globalAlpha = 1; }
      if (!(P.safe > 0 && P.crash <= 0 && mode == 'surf' && !focus && Math.floor(time * 12) % 2 && P.safe < 2.4)) G.drawImage(tmp, px, py - P.z * u, 64 * u, 70 * u);
    }
    for (const p of parts) { G.fillStyle = p.col; G.fillRect((p.x - cx) * u, (p.y - p.z - cy) * u, u * 2, u * 2); }
    G.drawImage(front, fx, fy, W * u, H * u);
    // lamps, wake and fire after dark
    if (L.n > .15) {
      glow((P.x - cx) * u, (P.y - cy) * u, 95 * u, '#2fd8ff', .3 * L.n);
      for (const s of STOPS) { const y = s.y - cy; if (y > -80 && y < H + 80) glow((s.x - cx) * u, (y - 34) * u, 78 * u, '#ffb04a', .36 * L.n); }
      for (const e of list) if (e.pick) glow((e.x - cx) * u, (e.y - cy - 8) * u, 24 * u, '#ffd23f', .5 * L.n);
    }
    if (SHORE - oy < H + 40) glow((END.x + 66 - cx) * u, (SHORE + 16 - cy) * u, (70 + Math.sin(time * 11) * 4) * u, '#ff9a3c', .5);
    // signs and callouts in real type
    G.textAlign = 'center'; G.textBaseline = 'middle'; const f = Math.max(19, S * 7.4) * dpr;
    const label = (t, x, y, bg, fg) => { G.font = f + 'px "Jersey 15"'; const w = G.measureText(t).width + 16 * dpr, h = f * 1.12; x = Math.max(w / 2 + 6 * dpr, Math.min(cv.width - w / 2 - 6 * dpr, x)); G.fillStyle = bg; G.fillRect(x - w / 2, y - h / 2 + 2 * dpr, w, h - 4 * dpr); G.fillRect(x - w / 2 + 2 * dpr, y - h / 2, w - 4 * dpr, h); G.fillStyle = fg; G.fillText(t, x, y + dpr); };
    if (!focus && mode != 'start') for (const s of STOPS) { const y = s.y - cy; if (y > -10 && y < H + 100 && !(Math.abs(s.x - P.x) < 58 && Math.abs(s.y - 78 - P.y) < 48)) label(s.name, (s.x - cx) * u, (y - (s == END ? 78 : 104)) * u, visited.has(s.id) ? '#1b7a4a' : INK, '#ffffff'); }
    if (mode == 'surf' && !focus) {
      const n = next(), up = P.dir < 0; if (n && up && n.y - cy < 60) { const x = Math.max(24, Math.min(W - 24, n.x - cx)) * u, y = (W < 330 ? 150 : 104) * dpr - Math.sin(time * 5) * 4 * dpr; label(n.name + ', ' + Math.round((P.y - n.y) / PPM) + ' m', x, y, '#ffffff', INK); G.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) G.fillRect(Math.max(60 * dpr, Math.min(cv.width - 60 * dpr, x)) - (4 - i) * 3 * dpr, y - f * .56 - (i + 1) * 3 * dpr, (4 - i) * 6 * dpr, 3 * dpr); }
      if (n && !up && n.y - cy > H - 6) { const x = Math.max(24, Math.min(W - 24, n.x - cx)) * u, y = cv.height - (W < 330 ? 104 : 46) * dpr + Math.sin(time * 5) * 4 * dpr; label(n.name + ', ' + Math.round((n.y - P.y) / PPM) + ' m', x, y, '#ffffff', INK); G.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) G.fillRect(Math.max(60 * dpr, Math.min(cv.width - 60 * dpr, x)) - (4 - i) * 3 * dpr, y + f * .56 + i * 3 * dpr, (4 - i) * 6 * dpr, 3 * dpr); }
    }
    pops.forEach((p, i) => { // callouts ride above the surfer, newest lowest
      G.font = f * 1.12 + 'px "Jersey 15"'; const hw = G.measureText(p.txt).width / 2 + 8 * dpr, x = Math.max(hw, Math.min(cv.width - hw, (P.x - cx) * u)), y = Math.max(f * (W < 330 ? 5 : 1), (P.y - cy - P.z - 62 - Math.min(1, p.t * 4) * 5) * u - (pops.length - 1 - i) * f * 1.15);
      G.globalAlpha = Math.max(0, Math.min(1, (1.7 - p.t) * 3)); G.lineWidth = 6 * dpr; G.lineJoin = 'round'; G.strokeStyle = INK; G.strokeText(p.txt, x, y); G.fillStyle = p.col; G.fillText(p.txt, x, y); G.globalAlpha = 1;
    });
    // the transition is a breaking wave
    if (wipe) { const t = wipe.t, n = Math.ceil(cv.width / u / 2); for (let i = 0; i < n; i++) { const crest = Math.sin(i * .13) * 9 + Math.sin(i * .05 + 2) * 14, ty = (H + 40) * (1 - Math.min(1, t)) + crest - 26, by = t > 1 ? (H + 60) * (2 - t) + crest : H + 40, x = i * 2 * u; if (by <= ty) continue; G.fillStyle = '#1c93bd'; G.fillRect(x, ty * u, 2 * u + 1, (by - ty) * u); G.fillStyle = '#5fdcec'; G.fillRect(x, (ty + 5) * u, 2 * u + 1, 9 * u); G.fillStyle = '#fff'; G.fillRect(x, ty * u, 2 * u + 1, (5 + (i * 7 % 5)) * u); for (let k = 1; k < 9; k++) if ((i + k * 11) % 23 < 13) { const yy = ty + k * 34 + Math.sin(i * .2 + k) * 4; if (yy < by - 6) { G.fillStyle = k % 2 ? '#5fdcec' : '#effcff'; G.fillRect(x, yy * u, 2 * u + 1, (k % 3 + 1) * u); } } G.fillStyle = '#fff'; if (t > 1) G.fillRect(x, (by - 5) * u, 2 * u + 1, 5 * u); } }
  }
  let _m; const mk2 = () => { if (!_m || _m.c.width != W || _m.c.height != H) { const c = mk(W, H); _m = { c, g: c.getContext('2d') }; } return _m; };

  // a pixel target as the mouse pointer
  function aim() { const c = mk(33, 33), g = c.getContext('2d'); for (const [col, o] of [['#1b2340', 1], ['#ffffff', 0]]) { g.fillStyle = col; for (const [x, y, w, h] of [[4, 0, 3, 1], [4, 10, 3, 1], [0, 4, 1, 3], [10, 4, 1, 3], [2, 1, 2, 1], [7, 1, 2, 1], [2, 9, 2, 1], [7, 9, 2, 1], [1, 2, 1, 2], [1, 7, 1, 2], [9, 2, 1, 2], [9, 7, 1, 2], [5, 5, 1, 1]]) g.fillRect(x * 3 - o * 2, y * 3 - o * 2, w * 3 + o * 4, h * 3 + o * 4); } cv.style.cursor = `url(${c.toDataURL()}) 16 16, crosshair`; }

  let last = 0, paused = false;
  function frame(t) { const dt = Math.min(.033, (t - last) / 1000 || 0); last = t; if (!paused) { sim(dt); draw(); emit('tick', P); } requestAnimationFrame(frame); }

  /* ---------- input ---------- */
  const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  addEventListener('keydown', e => {
    if (mode != 'surf' || focus || paused || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = map[e.key]; if (k) { letGo(); keys[k] = true; e.preventDefault(); if (!e.repeat) k == 'up' ? arrow(-1) : k == 'down' ? arrow(1) : P.stop = false; }
    if (e.key == ' ' && !(e.target.closest && e.target.closest('button,a'))) { if (!e.repeat) boost(); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (map[e.key]) keys[map[e.key]] = false; }); addEventListener('blur', () => { keys.left = keys.right = keys.up = keys.down = ptr.down = false; });
  const at = e => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
  const hit = () => { const x = ptr.x / S + cam.x - W / 2, y = ptr.y / S + cam.y; return STOPS.find(s => Math.abs(s.x - x) < 46 && y > s.y - 100 && y < s.y + 16); };
  cv.addEventListener('pointerdown', e => { at(e); if (e.pointerType != 'touch') { if (e.button || mode != 'surf' || focus) return; document.activeElement?.blur(); const s = hit(); return s ? open(s) : boost(); } ptr.down = true; ptr.t = time; try { cv.setPointerCapture(e.pointerId); } catch { } if (document.activeElement && document.activeElement != document.body) document.activeElement.blur(); });
  addEventListener('pointermove', e => { at(e); if (e.pointerType == 'touch') return; ptr.ui = !!e.target.closest?.('button,a'); if (!ptr.ui) ptr.on = true; });
  document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType != 'touch' && ptr.on) ptr.ui = true; });
  cv.addEventListener('pointerup', () => { if (ptr.down && time - ptr.t < .25 && mode == 'surf' && !focus) { const s = hit(); if (s) open(s); } ptr.down = false; });
  cv.addEventListener('pointercancel', () => ptr.down = false);

  return { P, on, visited, found, start, sail, leave, boost, flip, again, build, size, next, PPM, END, get focus() { return focus; }, get mode() { return mode; }, set paused(v) { paused = v; }, resume() { mode = 'surf'; }, open(s) { focus = s; }, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) sim(dt); draw(); emit('tick', P); }, keys, K, get ents() { return ents; }, run() { size(); aim(); addEventListener('resize', size); look = anchor(); cam.y = -H * look; requestAnimationFrame(frame); } };
})();
