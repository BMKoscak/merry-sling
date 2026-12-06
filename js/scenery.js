// 2.5D living scenery. Each world is built from painted layers placed at real depths behind the
// gameplay plane. A layer at depth d is drawn at scale zoom/d and slides with the camera by 1/d, so
// distant houses are small and slow, near trees are big and fast — proportions come out right on
// their own. On top: fog by depth, soft depth of field, swaying trees, chimney smoke, flickering
// windows, twinkling lights, townsfolk and animals going about their evening, and a world that
// reacts to the game (blasts shake trees loose of snow, villagers flee or cheer, lights stutter).
const Scenery = (() => {
  const TAU = Math.PI * 2;
  let man = null;                 // manifest: sprite meta per key
  let cfg = null, world = null, t = 0;
  let layers = [], walkers = [], flyers = [], parts = [], smoke = [];
  let flick = 0, nextFly = 4, lastCam = null, view = null, clear = null, lite = false;
  const cache = new Map();

  // ---------- deterministic hash for infinite procedural placement ----------
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const pick = (arr, r) => arr[Math.min(arr.length - 1, (r * arr.length) | 0)];
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- world definitions (heights in world units; Santa is ~60) ----------
  const WORLDS = {
    village: {
      sky: 'village_sky', far: 'village_far', farD: 14, farShow: 0.4, hor: 0.6, ground: ['#f3f8ff', '#b9cbe6'], fog: [120, 150, 205], fogK: 0.32,
      layers: [
        { d: 5, cell: 210, fill: 0.95, items: [['village_house', 520, 6, 2], ['village_prop', 520, [0, 1, 2, 3]]] },
        { d: 3, cell: 300, fill: 0.85, items: [['village_house', 540, 6, 3], ['village_prop', 600, [0, 1, 2, 3], 2], ['village_prop', 520, [4]], ['village_prop', 230, [5]]] },
        { d: 2, cell: 360, fill: 0.6, items: [['village_prop', 680, [0, 1, 2, 3], 3], ['village_prop', 250, [5]], ['village_prop', 110, [6, 7, 8]]] },
        { d: 1.35, cell: 520, fill: 0.6, items: [['village_prop', 820, [0, 1, 2, 3, 4], 2], ['village_prop', 150, [6, 8]], ['village_prop', 280, [5]], ['village_prop', 120, [7]]], dim: 0.88 },
      ],
      walkers: { layers: [3, 2, 1.35, 1.35], n: 14, kinds: [['village_npc', [0, 1], 80], ['village_npc', [2], 72], ['village_npc', [3, 4], 125], ['village_npc', [5], 130], ['village_npc', [6], 90], ['village_npc', [7], 52], ['village_npc', [8], 105, 'static']] },
      fly: ['extra_fly', [0, 1, 2, 3, 4]], aurora: true, stars: true,
    },
    workshop: {
      sky: 'workshop_wall', indoor: true, wallD: 4.2, wallH: 2900, hor: 0.6, ground: ['#a8642e', '#4a2410'], fog: [120, 60, 25], fogK: 0.2,
      layers: [
        { d: 3.2, cell: 300, fill: 0.95, items: [['workshop_prop', 640, [0], 3], ['workshop_prop', 520, [1]], ['workshop_prop', 520, [2], 2], ['workshop_prop', 300, [5]]] },
        { d: 2.1, cell: 330, fill: 0.7, items: [['workshop_prop', 240, [3], 2], ['workshop_prop', 220, [6]], ['workshop_prop', 200, [7]], ['workshop_prop', 200, [4, 8], 2], ['workshop_prop', 220, [9]]] },
        { d: 1.4, cell: 650, fill: 0.4, items: [['workshop_prop', 200, [7, 8]]], dim: 0.85 },
      ],
      walkers: { layers: [2.1, 1.4, 1.4], n: 11, kinds: [['workshop_npc', [0, 1, 4, 5], 80, 'work'], ['workshop_npc', [2, 3], 80], ['workshop_npc', [6], 70], ['workshop_npc', [7], 50, 'static'], ['workshop_npc', [8], 55]] },
      motes: true,
    },
    forest: {
      sky: 'forest_sky', far: 'forest_far', farD: 14, farShow: 0.5, hor: 0.6, ground: ['#eef6ff', '#a9c3e3'], fog: [70, 120, 170], fogK: 0.36,
      layers: [
        { d: 5, cell: 130, fill: 1, items: [['forest_prop', 560, [0, 1, 2, 3, 4, 6]]] },
        { d: 3, cell: 190, fill: 0.95, items: [['forest_prop', 660, [0, 1, 2, 3, 4, 6], 4], ['forest_prop', 150, [5, 7]]] },
        { d: 2, cell: 320, fill: 0.7, items: [['forest_prop', 760, [0, 1, 2, 3, 4, 6], 3], ['forest_prop', 130, [5, 7, 9]], ['forest_prop', 200, [8]]] },
        { d: 1.35, cell: 560, fill: 0.6, items: [['forest_prop', 900, [0, 1, 2, 3, 4, 6], 2], ['forest_prop', 150, [5, 7, 9]], ['forest_prop', 230, [8]]], dim: 0.86 },
      ],
      walkers: { layers: [3, 2, 1.35], n: 10, kinds: [['forest_npc', [0], 130], ['forest_npc', [1], 66], ['forest_npc', [2], 80, 'static'], ['forest_npc', [3], 42], ['forest_npc', [4], 76], ['forest_npc', [5], 140], ['forest_npc', [6], 88], ['forest_npc', [7], 165], ['forest_npc', [8], 38]] },
      fly: ['extra_fly', [1, 2, 3]], aurora: true, stars: true,
    },
    square: {
      sky: 'square_sky', skyDim: 0.22, far: 'square_far', farD: 14, farShow: 0.55, hor: 0.6, ground: ['#eef2fb', '#8a86a3'], fog: [150, 110, 170], fogK: 0.3,
      layers: [
        { d: 5, cell: 250, fill: 1, items: [['square_house', 640, 6]] },
        { d: 3, cell: 320, fill: 0.95, items: [['square_house', 680, 6, 3], ['square_tree', 1300, [0], 0, 'center'], ['square_prop', 240, [0]], ['square_prop', 260, [1, 6]]] },
        { d: 2, cell: 360, fill: 0.65, items: [['square_prop', 260, [0], 2], ['square_prop', 230, [1, 6]], ['square_prop', 90, [2, 3, 8]], ['square_prop', 240, [4]], ['square_prop', 120, [5, 7]]] },
        { d: 1.35, cell: 480, fill: 0.6, items: [['square_prop', 300, [0], 2], ['square_prop', 120, [2, 3, 8]], ['square_prop', 280, [1, 6]]], dim: 0.9 },
      ],
      walkers: { layers: [3, 2, 1.35, 1.35], n: 18, kinds: [['square_npc', [0], 110, 'static'], ['square_npc', [1, 4, 7], 70], ['square_npc', [2], 112], ['square_npc', [3], 112, 'static'], ['square_npc', [5], 100], ['square_npc', [6], 110, 'static'], ['square_npc', [8], 32]] },
      fly: ['extra_fly', [0, 4, 5, 6]], fireworks: true, stars: true,
    },
  };

  // ---------- load ----------
  async function init() {
    try { const r = await fetch('assets/img/scn/manifest.json'); if (r.ok) man = await r.json(); } catch (e) { }
    return man;
  }
  function imgList() { // asset table for the loader
    const out = {};
    if (!man) return out;
    for (const k of Object.keys(man.sprites)) out['scn_' + k] = 'scn/' + k + '.webp';
    return out;
  }
  const spr = k => Assets.img['scn_' + k];
  const meta = k => man && man.sprites[k];
  function ready(w) { const c = WORLDS[w]; return !!(man && c && spr(c.sky)); }

  // ---------- per-depth sprite variants: fogged + depth-of-field blur, cached ----------
  function variant(key, d, px, dim = 1) {
    const im = spr(key); if (!im) return null;
    const bucket = Math.max(24, Math.min(im.height, Math.ceil(px / 24) * 24));
    const ck = key + '|' + d + '|' + bucket + '|' + dim;
    let v = cache.get(ck); if (v) return v;
    const s = bucket / im.height, w = Math.max(2, Math.round(im.width * s)), h = bucket;
    const blur = d >= 5 ? 1.2 : d <= 1.6 ? 0.9 : 0;
    const pad = Math.ceil(blur * 3);
    const cv = document.createElement('canvas'); cv.width = w + pad * 2; cv.height = h + pad * 2;
    const x = cv.getContext('2d');
    if (blur) x.filter = `blur(${blur}px)`;
    x.drawImage(im, pad, pad, w, h); x.filter = 'none';
    const f = fogAmt(d);
    x.globalCompositeOperation = 'source-atop';
    if (f > 0) { x.fillStyle = `rgba(${cfg.fog[0]},${cfg.fog[1]},${cfg.fog[2]},${f})`; x.fillRect(0, 0, cv.width, cv.height); }
    if (dim < 1) { x.fillStyle = `rgba(0,0,10,${1 - dim})`; x.fillRect(0, 0, cv.width, cv.height); }
    v = { cv, pad, w, h }; cache.set(ck, v);
    if (cache.size > 600) cache.delete(cache.keys().next().value);
    return v;
  }
  const fogAmt = d => Math.min(0.75, Math.max(0, (1 - Math.exp(-(d - 1) * 0.22)) * (cfg.fogK / 0.3) * 0.62));

  // window / light glow masks, computed once per sprite from its warm bright pixels
  function glow(key) {
    const ck = 'glow|' + key; if (cache.has(ck)) return cache.get(ck);
    const im = spr(key); let g = null;
    if (im) {
      const s = Math.min(1, 160 / im.height), w = Math.max(2, Math.round(im.width * s)), h = Math.max(2, Math.round(im.height * s));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h), p = d.data; let n = 0;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i], gg = p[i + 1], b = p[i + 2], a = p[i + 3];
        const warm = a > 200 && r > 205 && gg > 150 && b < 150 && r - b > 90;
        if (warm) { n++; p[i] = 255; p[i + 1] = Math.min(255, gg + 30); p[i + 2] = 120; p[i + 3] = 255; } else p[i + 3] = 0;
      }
      if (n > 8) {
        x.putImageData(d, 0, 0);
        const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d');
        ox.filter = 'blur(2.5px)'; ox.drawImage(cv, 0, 0); ox.filter = 'none'; ox.globalCompositeOperation = 'lighter'; ox.globalAlpha = 0.7; ox.drawImage(cv, 0, 0);
        g = o;
      }
    }
    cache.set(ck, g); return g;
  }

  // ---------- setup ----------
  function setWorld(name) {
    world = name; cfg = WORLDS[name]; t = 0; walkers = []; flyers = []; parts = []; smoke = []; flick = 0; nextFly = 3;
    layers = cfg ? cfg.layers.map((L, i) => ({ ...L, id: i + 1, sway: new Map() })) : [];
  }

  // camera model: the gameplay ground (d=1) sits where the game puts it; the horizon sits above it.
  function frame(Wd, H, cam) {
    const zoom = cam.zoom, base = cam.baseZoom || zoom;
    const gY = (Game.GROUND - cam.y) * zoom + H / 2;
    const E = H * (1 - cfg.hor) * 0.95 * (zoom / base);
    const drift = Math.sin(t * 0.11) * 46 + Math.sin(t * 0.27 + 1) * 18; // slow handheld orbit around the action
    return { Wd, H, zoom, gY, E, hY: gY - E, cx: cam.x, drift };
  }
  const groundY = (v, d) => v.hY + v.E / d;
  const sx = (v, wx, d) => v.Wd / 2 + (wx - v.cx) * v.zoom / d + v.drift * v.zoom * (1 - 1 / d);
  const scale = (v, d) => v.zoom / d;

  // ---------- update ----------
  function update(dt) {
    if (!cfg) return;
    t += dt; flick = Math.max(0, flick - dt * 1.6);
    const v = view;
    // spring-damped sway impulses
    for (const L of layers) for (const [k, s] of L.sway) { s.v += (-s.a * 40 - s.v * 4.5) * dt; s.a += s.v * dt; if (Math.abs(s.a) < 1e-4 && Math.abs(s.v) < 1e-4) L.sway.delete(k); }
    // walkers
    if (v && cfg.walkers) {
      const want = lite ? Math.ceil(cfg.walkers.n / 2) : cfg.walkers.n;
      while (walkers.length < want) spawnWalker(v, walkers.length < want * 0.6);
      for (const w of walkers) {
        w.ph += dt * (w.state === 'flee' ? 16 : w.state === 'cheer' ? 10 : w.mode === 'work' ? 6 : 8) * w.spd;
        w.st -= dt;
        if (w.state === 'flee') { w.x += w.dir * w.sp * 3.2 * dt; if (w.st < 0) w.state = 'walk'; }
        else if (w.state === 'cheer') { if (w.st < 0) w.state = w.mode === 'walk' ? 'walk' : 'idle'; }
        else if (w.mode === 'walk') {
          if (w.state === 'walk') { w.x += w.dir * w.sp * dt; if (w.st < 0) { w.state = 'idle'; w.st = 1 + Math.random() * 3; } }
          else if (w.st < 0) { w.state = 'walk'; w.st = 4 + Math.random() * 8; if (Math.random() < 0.3) w.dir *= -1; }
        }
      }
      const half = v.Wd / 2;
      walkers = walkers.filter(w => { const s = sx(v, w.x, w.d); return s > -half * 0.6 && s < v.Wd + half * 0.6; });
    }
    // flyers across the sky
    if (cfg.fly && (nextFly -= dt) < 0 && v) {
      const [sheet, idx] = cfg.fly, i = pick(idx, Math.random()), dir = Math.random() < 0.5 ? 1 : -1;
      flyers.push({ k: sheet + '_' + i, dir, x: dir > 0 ? -0.15 : 1.15, y: 0.08 + Math.random() * 0.22, sp: 0.03 + Math.random() * 0.04, h: i === 0 ? 0.06 : i === 4 ? 0.1 : i === 5 ? 0.045 : 0.05, ph: Math.random() * TAU, rise: i === 5 || i === 4 });
      nextFly = 7 + Math.random() * 12;
    }
    for (const f of flyers) { f.x += f.dir * f.sp * dt; f.ph += dt; if (f.rise) f.y -= dt * 0.006; }
    flyers = flyers.filter(f => f.x > -0.3 && f.x < 1.3);
    // particles (snow clumps, roof puffs)
    for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    parts = parts.filter(p => p.t < p.life);
    for (const s of smoke) { s.t += dt; s.y -= dt * (18 + s.t * 6); s.x += dt * (10 + Math.sin(t * 0.3) * 8) * s.wind; }
    smoke = smoke.filter(s => s.t < s.life);
  }

  function spawnWalker(v, anywhere) {
    const W = cfg.walkers, d = pick(W.layers, Math.random()), kind = pick(W.kinds, Math.random());
    const [sheet, idx, h0, mode = 'walk'] = kind, i = pick(idx, Math.random()), h = h0 * 1.25;
    const halfW = v.Wd / 2 * d / v.zoom, cx = v.cx - v.drift * (d - 1);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x = anywhere || mode !== 'walk' ? cx + (Math.random() * 2 - 1) * halfW * 0.95 : cx - dir * halfW * 1.15;
    walkers.push({ k: sheet + '_' + i, d, x, dir: mode === 'walk' ? dir : (Math.random() < 0.5 ? 1 : -1), h, mode, sp: h * (0.35 + Math.random() * 0.35), spd: 0.8 + Math.random() * 0.4, ph: Math.random() * TAU, state: mode === 'walk' ? 'walk' : 'idle', st: 3 + Math.random() * 6, z: Math.random() * 0.6 });
  }

  // ---------- reactions from gameplay ----------
  function react(wx, wy, power = 1) {
    if (!cfg || !view) return;
    const v = view, ex = (wx - v.cx) * v.zoom + v.Wd / 2, R = v.Wd * 0.28 * Math.min(2, power);
    flick = Math.min(1, flick + 0.5 * power);
    for (const L of layers) {
      const strength = power * 1.6 / L.d;
      eachItem(v, L, (it, x, gy, s) => {
        const dist = Math.abs(x - ex); if (dist > R) return;
        const k = (1 - dist / R) * strength;
        let sw = L.sway.get(it.key); if (!sw) { sw = { a: 0, v: 0 }; L.sway.set(it.key, sw); }
        sw.v += (x < ex ? -1 : 1) * k * 0.9;
        if (it.tree && k > 0.2) for (let i = 0; i < 4 + k * 8; i++) parts.push({ d: L.d, x: it.wx + (Math.random() - 0.5) * it.w * 0.6, y: -it.h * (0.4 + Math.random() * 0.55), vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 40, g: 520, t: 0, life: 1.6, r: 6 + Math.random() * 10, kind: 'clump' });
        if (it.house && k > 0.25) for (let i = 0; i < 6; i++) parts.push({ d: L.d, x: it.wx + (Math.random() - 0.5) * it.w * 0.8, y: -it.h * 0.82, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 40, g: 300, t: 0, life: 1.4, r: 10 + Math.random() * 12, kind: 'puff' });
      });
    }
    for (const w of walkers) {
      const x = sx(v, w.x, w.d), dist = Math.abs(x - ex);
      if (dist < R * 0.9 && w.mode !== 'static') { w.state = 'flee'; w.st = 1.6 + Math.random(); w.dir = x < ex ? -1 : 1; }
      else if (dist < R * 1.6) { w.state = 'cheer'; w.st = 0.9; }
    }
  }
  function cheer() { for (const w of walkers) if (w.state !== 'flee') { w.state = 'cheer'; w.st = 1.4 + Math.random() * 0.8; } }

  // ---------- layer items (infinite, hashed) ----------
  function eachItem(v, L, fn) {
    const halfW = v.Wd / 2 * L.d / v.zoom, c0 = v.cx - v.drift * (L.d - 1) * 0 - halfW * 1.25, c1 = v.cx + halfW * 1.25;
    const i0 = Math.floor(c0 / L.cell), i1 = Math.ceil(c1 / L.cell);
    const gy = groundY(v, L.d), s = scale(v, L.d);
    for (let i = i0; i <= i1; i++) {
      const r0 = hash(i, L.id * 31 + 7); if (r0 > L.fill) continue;
      // choose an item type (weighted by the 4th element)
      let tot = 0; for (const it of L.items) tot += it[3] ?? 1;
      let r1 = hash(i, L.id * 31 + 11) * tot, choice = L.items[0];
      for (const it of L.items) { r1 -= it[3] ?? 1; if (r1 <= 0) { choice = it; break; } }
      const [sheet, hh, idx, , flag] = choice;
      if (flag === 'center') continue;
      const list = typeof idx === 'number' ? [...Array(idx).keys()] : idx;
      const k = sheet + '_' + pick(list, hash(i, L.id * 31 + 13));
      const m = meta(k); if (!m) continue;
      const hmul = 0.85 + hash(i, L.id * 31 + 17) * 0.3;
      const wx = (i + 0.2 + hash(i, L.id * 31 + 19) * 0.6) * L.cell;
      const h = hh * hmul, w = h * m.w / m.h;
      // keep tall scenery on the near layers out from behind the forts so the action stays readable
      if (clear && L.d <= 2.1 && h > 260) { const a = sx(v, wx - w / 2, L.d), b = sx(v, wx + w / 2, L.d); if (b > sx(v, clear[0], 1) && a < sx(v, clear[1], 1)) continue; }
      fn({ key: L.id + ':' + i, k, wx, h, w, m, flip: hash(i, L.id * 31 + 23) < 0.5 && !m.noflip, tree: (/^village_prop_[0-4]$/.test(k) || /^forest_prop_[0-46]$/.test(k)), house: /house/.test(k), lamp: m.lamp }, sx(v, wx, L.d), gy, s);
    }
    // centrepiece (town tree): fixed at the level centre
    for (const it of L.items) if (it[4] === 'center') {
      const k = it[0] + '_' + it[2][0], m = meta(k); if (!m) continue;
      const wx = (lastCam ? lastCam.levelW || 3000 : 3000) * 0.55, h = it[1], w = h * m.w / m.h;
      fn({ key: L.id + ':c', k, wx, h, w, m, flip: false, tree: false, centre: true }, sx(v, wx, L.d), gy, s);
    }
  }

  // ---------- drawing ----------
  function drawBack(c, Wd, H, cam, w) {
    if (w && w !== world) setWorld(w);
    if (!cfg) return;
    lastCam = cam; const v = view = frame(Wd, H, cam);
    // sky / back wall
    const sky = spr(cfg.sky);
    if (sky && cfg.indoor) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120804'); g.addColorStop(0.5, '#2a140a'); g.addColorStop(1, '#3a1d0c');
      c.fillStyle = g; c.fillRect(0, 0, Wd, H);
      const d = cfg.wallD, h = cfg.wallH * scale(v, d), w = h * sky.width / sky.height, base = groundY(v, d) + 2;
      const x0 = sx(v, (cam.levelW || 3000) / 2, d) - w / 2;
      for (let k = -3; k <= 3; k++) {
        const x = x0 + k * w; if (x > Wd || x + w < 0) continue;
        c.save(); if (k % 2) { c.translate(x + w / 2, 0); c.scale(-1, 1); c.translate(-(x + w / 2), 0); }
        c.drawImage(sky, x, base - h, w, h); c.restore();
      }
      // rafters fading into the dark above the wall
      const rg = c.createLinearGradient(0, base - h - 40, 0, base - h + h * 0.25); rg.addColorStop(0, 'rgba(18,8,4,1)'); rg.addColorStop(1, 'rgba(18,8,4,0)');
      c.fillStyle = rg; c.fillRect(0, 0, Wd, base - h + h * 0.25);
      c.fillStyle = '#1a0c05'; c.fillRect(0, 0, Wd, Math.max(0, base - h - 38));
      for (let i = -2; i < 12; i++) { const bx = sx(v, i * 520, 1.6); c.fillStyle = 'rgba(46,22,10,.95)'; c.fillRect(bx - 18 * v.zoom * 2, 0, 36 * v.zoom * 2, base - h + 10); }
      if (base < H) { c.fillStyle = cfg.ground[1]; c.fillRect(0, base, Wd, H - base); }
    } else if (sky) {
      const bottom = cfg.indoor ? groundY(v, cfg.layers[0].d) + 4 : v.hY + H * 0.12;
      const s = Math.max(Wd * 1.12 / sky.width, bottom / sky.height), w = sky.width * s, h = sky.height * s;
      const px = -(v.cx - (cam.levelW || 3000) / 2) * v.zoom * (cfg.indoor ? 0.08 : 0.02) + v.drift * v.zoom * (cfg.indoor ? 0.6 : 0.1);
      c.drawImage(sky, (Wd - w) / 2 + px, bottom - h, w, h);
      if (cfg.skyDim) { c.fillStyle = `rgba(30,10,50,${cfg.skyDim})`; c.fillRect(0, 0, Wd, bottom); }
      if (bottom < H) { c.fillStyle = cfg.ground[1]; c.fillRect(0, bottom, Wd, H - bottom); }
    }
    return v;
  }

  function drawFarAndLayers(c) {
    const v = view; if (!v) return;
    const { Wd, H } = v;
    // far strip (mountains / skyline), mirrored copies if the camera pans past it
    if (cfg.far && spr(cfg.far)) {
      const im = spr(cfg.far), m = meta(cfg.far), d = cfg.farD;
      const w = Wd * 1.35, h = w * im.height / im.width, base = groundY(v, cfg.layers[0].d) + 2;
      const top = base - h * (cfg.farShow || 0.5) + (v.E / d) * 0.3;
      const x0 = sx(v, (lastCam.levelW || 3000) / 2, d) - w / 2;
      for (let k = -1; k <= 1; k++) {
        const x = x0 + k * w; if (x > Wd || x + w < 0) continue;
        c.save(); if (k !== 0) { c.translate(x + w / 2, 0); c.scale(-1, 1); c.translate(-(x + w / 2), 0); }
        c.drawImage(im, x, top, w, h); c.restore();
      }
    }
    for (let li = 0; li < layers.length; li++) {
      if (lite && li === 0 && layers.length > 3) continue;
      const L = layers[li], gy = groundY(v, L.d), s = scale(v, L.d), f = fogAmt(L.d);
      // ground band for this depth: snowfield / floorboards, fogged
      const g = c.createLinearGradient(0, gy - 6, 0, gy + v.E * 0.6);
      const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; return `rgb(${lerp(r, cfg.fog[0], k) | 0},${lerp(gg, cfg.fog[1], k) | 0},${lerp(b, cfg.fog[2], k) | 0})`; };
      g.addColorStop(0, mix(cfg.ground[0], f * (L.dim ? 1.2 : 1))); g.addColorStop(1, mix(cfg.ground[1], f));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= Wd + 30; x += 30) { const wx = (x - Wd / 2 - v.drift * v.zoom * (1 - 1 / L.d)) / s + v.cx; c.lineTo(x, gy - (cfg.indoor ? 0 : (Math.sin(wx * 0.006 + L.id) * 6 + Math.sin(wx * 0.021) * 3) * s * 3)); }
      c.lineTo(Wd, H); c.fill();
      if (cfg.indoor) { c.fillStyle = `rgba(30,12,4,${0.35 - f * 0.2})`; c.fillRect(0, gy - 2, Wd, 3); }
      // items, back to front within the layer
      eachItem(v, L, (it, x, gyy, ss) => drawItem(c, v, L, it, x, gyy, ss));
      // walkers on this layer
      for (const w of walkers) if (w.d === L.d) drawWalker(c, v, L, w);
      // particles on this layer
      for (const p of parts) if (p.d === L.d) drawPart(c, v, p);
    }
    for (const sm of smoke) drawSmoke(c, v, sm);
  }

  function drawItem(c, v, L, it, x, gy, s) {
    const px = it.h * s; if (px < 3) return;
    const vr = variant(it.k, L.d, px * 1.3 * (window.devicePixelRatio || 1), L.dim || 1); if (!vr) return;
    const sw = L.sway.get(it.key), base = it.tree ? Math.sin(t * 1.1 + x * 0.01) * 0.012 : 0;
    const ang = base + (sw ? sw.a * 0.08 : 0);
    const w = it.w * s, h = px, pad = vr.pad * h / vr.h;
    c.save(); c.translate(x, gy + h * (it.m.foot || 0)); if (ang) c.rotate(ang); if (it.flip) c.scale(-1, 1);
    c.drawImage(vr.cv, -w / 2 - pad, -h - pad, w + pad * 2, h + pad * 2);
    // warm windows / lamp glow, flickering per half
    const gl = px > 34 ? glow(it.k) : null;
    if (gl && px < 90) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, (1 - fogAmt(L.d) * 0.6) * (it.tree ? 0.35 : 1) * (0.62 + 0.1 * Math.sin(t * 1.4 + x * 0.01)) * (1 - flick * 0.7));
      c.drawImage(gl, -w / 2, -h, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    } else if (gl) {
      c.globalCompositeOperation = 'lighter';
      const fo = (1 - fogAmt(L.d) * 0.6) * (it.tree ? 0.35 : 1) * (L.d < 1.6 ? 0.7 : 1);
      for (let half = 0; half < 2; half++) {
        const ph = hash(it.key.length * 13 + half, (x * 0.1) | 0) * TAU;
        const a = fo * (0.55 + 0.25 * Math.sin(t * (1.3 + half) + ph) + 0.12 * Math.sin(t * 7.3 + ph * 3)) * (1 - flick * (0.6 + 0.4 * Math.sin(t * 40 + ph)));
        c.globalAlpha = Math.max(0, a);
        const sxp = half * gl.width / 2;
        c.drawImage(gl, sxp, 0, gl.width / 2, gl.height, -w / 2 + half * w / 2, -h, w / 2, h);
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // twinkling string lights / ornaments
    if (it.m.spark && px > 30) {
      c.globalCompositeOperation = 'lighter';
      it.m.spark.forEach(([u, vv, col], i) => {
        const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * (2 + (i % 3)) + i * 1.9 + x * 0.01));
        const r = Math.max(1.2, px * 0.012) * (1 + a);
        c.globalAlpha = a * (1 - fogAmt(L.d) * 0.5); c.fillStyle = col;
        c.beginPath(); c.arc((u - 0.5) * w, -h + vv * h, r, 0, TAU); c.fill();
      });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    // chimney smoke
    if (it.m.smoke && Math.random() < 0.06 * (60 * (1 / 60))) for (const [u, vv] of it.m.smoke) if (Math.random() < 0.5) smoke.push({ d: L.d, x: it.wx + (u - 0.5) * it.w * (it.flip ? -1 : 1), y: -it.h * (1 - vv), t: 0, life: 4 + Math.random() * 2, r: it.h * 0.05, wind: 0.8 + Math.random() * 0.4 });
    // lamp light into the post-processing pass (nearest few only)
    if (it.m.lamp && typeof Post !== 'undefined' && Post.enabled && L.d < 4) {
      const [u, vv] = it.m.lamp, lx = x + (u - 0.5) * w * (it.flip ? -1 : 1), ly = gy - h + vv * h;
      if (lx > -50 && lx < v.Wd + 50) Post.light(lx, ly, Math.max(30, h * 0.5), [1, 0.78, 0.45], (0.35 + 0.08 * Math.sin(t * 9 + x)) * (1 - flick * 0.7) / Math.sqrt(L.d));
    }
  }

  function drawWalker(c, v, L, w) {
    const m = meta(w.k), im = spr(w.k); if (!m || !im) return;
    const s = scale(v, L.d), h = w.h * s; if (h < 3) return;
    const vr = variant(w.k, L.d, h * 1.3 * (window.devicePixelRatio || 1), L.dim || 1); if (!vr) return;
    const x = sx(v, w.x, L.d), gy = groundY(v, L.d) + w.z * 6 * s;
    let hop = 0, tilt = 0, sq = 1;
    if (w.state === 'walk') { hop = Math.abs(Math.sin(w.ph)) * h * 0.07; tilt = Math.sin(w.ph) * 0.07; }
    else if (w.state === 'flee') { hop = Math.abs(Math.sin(w.ph)) * h * 0.16; tilt = w.dir * 0.18; }
    else if (w.state === 'cheer') { hop = Math.abs(Math.sin(w.ph)) * h * 0.25; sq = 1 + Math.sin(w.ph * 2) * 0.05; }
    else if (w.mode === 'work') { tilt = Math.sin(w.ph) * 0.09; sq = 1 + Math.abs(Math.sin(w.ph)) * 0.04; }
    else { sq = 1 + Math.sin(w.ph * 0.4) * 0.018; }
    const wd = h * m.w / m.h, pad = vr.pad * h / vr.h;
    c.save(); c.translate(x, gy - hop); c.rotate(tilt); c.scale(w.dir * (1 / sq), sq);
    // contact shadow
    c.globalAlpha = 0.18 * (1 - fogAmt(L.d)); c.fillStyle = '#0a1028'; c.beginPath(); c.ellipse(0, hop / sq, wd * 0.35, h * 0.05, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.drawImage(vr.cv, -wd / 2 - pad, -h - pad, wd + pad * 2, h + pad * 2);
    c.restore();
  }

  function drawPart(c, v, p) {
    const s = scale(v, p.d), x = sx(v, p.x, p.d), y = groundY(v, p.d) + p.y * s, a = 1 - p.t / p.life;
    c.globalAlpha = a * 0.9; c.fillStyle = p.kind === 'puff' ? 'rgba(255,255,255,.75)' : '#fbfdff';
    c.beginPath(); c.arc(x, y, Math.max(1, p.r * s * (p.kind === 'puff' ? 1 + p.t : 1)), 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  function drawSmoke(c, v, sm) {
    const s = scale(v, sm.d), x = sx(v, sm.x, sm.d), y = groundY(v, sm.d) + sm.y * s, k = sm.t / sm.life;
    const im = spr('extra_fx_2'), r = Math.max(2, sm.r * s * (1 + k * 2.2));
    c.globalAlpha = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * 0.5 * (1 - fogAmt(sm.d) * 0.5);
    if (im) c.drawImage(im, x - r, y - r, r * 2, r * 2);
    else { c.fillStyle = '#e6e9f2'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }

  function drawFlyers(c) {
    const v = view; if (!v) return;
    for (const f of flyers) {
      const im = spr(f.k), m = meta(f.k); if (!im || !m) continue;
      const h = v.H * f.h, w = h * m.w / m.h, x = f.x * v.Wd + v.drift * v.zoom * 0.05, y = f.y * v.H + Math.sin(f.ph * 1.7) * h * 0.12;
      c.save(); c.translate(x, y); c.scale(f.dir, 1); c.globalAlpha = 0.92; c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
    }
    c.globalAlpha = 1;
  }

  function lightsForPost() {
    const v = view; if (!v || typeof Post === 'undefined' || !Post.enabled) return;
    if (world === 'workshop') {
      // fireplaces glow
      for (const L of layers) eachItem(v, L, (it, x, gy, s) => { if (it.k.endsWith('prop_1') && x > -100 && x < v.Wd + 100) { const f = 0.75 + Math.sin(t * 9) * 0.1 + Math.sin(t * 23) * 0.06; Post.light(x, gy - it.h * s * 0.3, it.h * s * 0.9, [1, 0.55, 0.2], f * 0.5 * (1 - flick * 0.5)); } });
    }
  }

  function setLite(v) { lite = !!v; }
  function setClear(a, b) { clear = a < b ? [a, b] : null; }
  return { WORLDS, init, setClear, setLite, imgList, ready, setWorld, update, drawBack, drawFarAndLayers, drawFlyers, lightsForPost, react, cheer, get view() { return view; } };
})();
