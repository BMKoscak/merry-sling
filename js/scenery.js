// 2.5D living scenery (Nano Banana 3 overhaul). Each world is built from painted layers placed at real
// depths behind the gameplay plane. A layer at depth d is drawn at scale zoom/d and slides with the
// camera by 1/d, over painted Nano Banana 3 perspective midground terrain strips (no flat vector bands),
// atmospheric mist ribbons, grounded contact shadows & lantern floor pools, swaying trees, chimney smoke,
// flickering windows, townsfolk and animals, and dynamic reactions to gameplay explosions.
const Scenery = (() => {
  const TAU = Math.PI * 2;
  let man = null;                 // manifest: sprite meta per key
  let cfg = null, world = null, t = 0;
  let layers = [], walkers = [], flyers = [], parts = [], smoke = [];
  let snowballs = [], birds = [], wisps = [], notes = [], nextBall = 1.8, nextNote = 1.2, comboGlow = 0;
  const keyLight = { x: 1200, y: 80 };   // screen position of the world's key light, for sprite rim lighting
  let flocks = [], nextFlock = 5, nextSled = 4;
  let flick = 0, nextFly = 4, lastCam = null, view = null, clear = null, lite = false;
  const cache = new Map();

  // ---------- deterministic hash for infinite procedural placement ----------
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const pick = (arr, r) => arr[Math.min(arr.length - 1, (r * arr.length) | 0)];
  const lerp = (a, b, k) => a + (b - a) * k;

  // ---------- world definitions (heights in world units; Santa is ~60) ----------
  const WORLDS = {
    village: {
      sky: 'village_sky', far: 'village_far', farD: 13, farShow: 0.45, mid: 'mid_village', stage: 'stage_village',
      hor: 0.58, ground: ['#e4eefc', '#9eb6db'], fog: [118, 152, 210], fogK: 0.28, sun: [0.8, 0.9, 1], sunK: 0.6, shadow: [14, 28, 68], mist: [195, 222, 255, 0.14],
      layers: [
        { d: 5.2, cell: 230, fill: 0.92, items: [['village_house', 530, 6, 2], ['village_prop', 520, [0, 1, 2, 3]]] },
        { d: 3.1, cell: 320, fill: 0.82, items: [['village_house', 550, 6, 2.6], ['village_prop', 610, [0, 1, 2, 3], 2], ['village_prop', 530, [4]], ['village_prop', 240, [5]]] },
        { d: 2.05, cell: 390, fill: 0.56, items: [['village_prop', 670, [0, 1, 2, 3], 2.5], ['village_prop', 255, [5]], ['village_prop', 120, [6, 7, 8]]] },
        { d: 1.38, cell: 580, fill: 0.48, items: [['village_prop', 800, [0, 1, 2, 3, 4], 1.6], ['village_prop', 155, [6, 8]], ['village_prop', 275, [5]], ['village_prop', 125, [7]]], dim: 0.92 },
      ],
      walkers: { layers: [3.1, 2.05, 1.38, 1.38], n: 14, kinds: [['village_npc', [0, 1], 80], ['village_npc', [2], 72], ['village_npc', [3, 4], 125], ['village_npc', [5], 130], ['village_npc', [6], 90], ['village_npc', [7], 52], ['village_npc', [8], 105, 'static']] },
      fly: ['extra_fly', [0, 1, 2, 3, 4]], aurora: true, stars: true, fgPine: true,
    },
    workshop: {
      sky: 'workshop_wall', indoor: true, wallD: 3.8, wallH: 2550, mid: 'mid_workshop', stage: 'stage_workshop',
      hor: 0.58, ground: ['#9c5b28', '#46210d'], fog: [110, 56, 22], fogK: 0.16, shadow: [28, 11, 3], mist: [255, 195, 115, 0.11],
      layers: [
        { d: 3.35, cell: 380, fill: 0.85, items: [['workshop_prop', 620, [0], 2.4], ['workshop_prop', 760, [1], 0, 'center'], ['workshop_prop', 510, [2], 1.4], ['workshop_prop', 340, [5]]] },
        { d: 2.25, cell: 420, fill: 0.62, items: [['workshop_prop', 235, [3], 1.3], ['workshop_prop', 215, [6]], ['workshop_prop', 200, [7]], ['workshop_prop', 210, [4, 8], 1.8], ['workshop_prop', 230, [9]]] },
        { d: 1.45, cell: 760, fill: 0.34, items: [['workshop_prop', 195, [7, 6]]], dim: 0.9 },
      ],
      walkers: { layers: [2.25, 1.45, 1.45], n: 11, kinds: [['workshop_npc', [0, 1, 4, 5], 80, 'work'], ['workshop_npc', [2, 3], 80], ['workshop_npc', [6], 70], ['workshop_npc', [7], 50, 'static'], ['workshop_npc', [8], 55]] },
      motes: true, rays: [255, 196, 110, 0.085],
    },
    forest: {
      sky: 'forest_sky', far: 'forest_far', farD: 13, farShow: 0.78, mid: 'mid_forest', stage: 'stage_forest',
      hor: 0.58, ground: ['#d4ebfa', '#84aed4'], fog: [54, 112, 162], fogK: 0.30, sun: [0.5, 1, 0.88], sunK: 0.55, shadow: [8, 30, 58], mist: [130, 240, 220, 0.14],
      layers: [
        { d: 5.2, cell: 165, fill: 0.92, items: [['forest_prop', 570, [0, 1, 2, 3, 4, 6]]] },
        { d: 3.15, cell: 235, fill: 0.85, items: [['forest_prop', 670, [0, 1, 2, 3, 4, 6], 4], ['forest_prop', 155, [5, 7]]] },
        { d: 2.05, cell: 370, fill: 0.62, items: [['forest_prop', 770, [0, 1, 2, 3, 4, 6], 3], ['forest_prop', 140, [5, 7, 9], 1.5], ['forest_prop', 210, [8], 0.35]] },
        { d: 1.38, cell: 620, fill: 0.50, items: [['forest_prop', 890, [0, 1, 2, 3, 4, 6], 1.8], ['forest_prop', 155, [5, 7, 9]]], dim: 0.9 },
      ],
      walkers: { layers: [3.15, 2.05, 1.38], n: 10, kinds: [['forest_npc', [0], 130], ['forest_npc', [1], 66], ['forest_npc', [2], 80, 'static'], ['forest_npc', [3], 42], ['forest_npc', [4], 76], ['forest_npc', [5], 140], ['forest_npc', [6], 88], ['forest_npc', [7], 165], ['forest_npc', [8], 38]] },
      fly: ['extra_fly', [1, 2, 3]], aurora: true, stars: true, fgPine: true, rays: [110, 255, 205, 0.06],
    },
    square: {
      sky: 'square_sky', skyDim: 0.16, far: 'square_far', farD: 13, farShow: 0.76, mid: 'mid_square', stage: 'stage_square',
      hor: 0.58, ground: ['#e3dff2', '#7e7699'], fog: [138, 102, 162], fogK: 0.26, sun: [1, 0.78, 0.82], sunK: 0.5, shadow: [24, 16, 46], mist: [245, 195, 220, 0.12],
      layers: [
        { d: 5.1, cell: 260, fill: 0.96, items: [['square_house', 640, 6]] },
        { d: 3.1, cell: 330, fill: 0.92, items: [['square_house', 680, 6, 3], ['square_tree', 1320, [0], 0, 'center'], ['square_prop', 245, [0]], ['square_prop', 265, [1, 6]]] },
        { d: 2.05, cell: 380, fill: 0.62, items: [['square_prop', 260, [0], 1.8], ['square_prop', 235, [1, 6]], ['square_prop', 95, [2, 3, 8]], ['square_prop', 240, [4]], ['square_prop', 125, [5, 7]]] },
        { d: 1.38, cell: 530, fill: 0.52, items: [['square_prop', 295, [0], 1.6], ['square_prop', 120, [2, 3, 8]], ['square_prop', 275, [1, 6]]], dim: 0.92 },
      ],
      walkers: { layers: [3.1, 2.05, 1.38, 1.38], n: 18, kinds: [['square_npc', [0], 110, 'static'], ['square_npc', [1, 4, 7], 70], ['square_npc', [2], 112], ['square_npc', [3], 112, 'static'], ['square_npc', [5], 100], ['square_npc', [6], 110, 'static'], ['square_npc', [8], 32]] },
      fly: ['extra_fly', [0, 4, 5, 6]], fireworks: true, stars: true, fgPine: true, rays: [255, 195, 130, 0.065],
    },
  };

  // ---------- load ----------
  async function init() {
    try { const r = await fetch('assets/img/scn/manifest.json'); if (r.ok) man = await r.json(); } catch (e) { }
    return man;
  }
  function imgList() {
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
    const ck = world + '|' + key + '|' + d + '|' + bucket + '|' + dim;
    let v = cache.get(ck); if (v) return v;
    const s = bucket / im.height, w = Math.max(2, Math.round(im.width * s)), h = bucket;
    const blur = d >= 5 ? 1.0 : d <= 1.5 ? 0.55 : 0;
    const pad = Math.ceil(blur * 3);
    const cv = document.createElement('canvas'); cv.width = w + pad * 2; cv.height = h + pad * 2;
    const x = cv.getContext('2d');
    if (blur) x.filter = `blur(${blur}px)`;
    x.drawImage(im, pad, pad, w, h); x.filter = 'none';
    const f = fogAmt(d);
    x.globalCompositeOperation = 'source-atop';
    if (f > 0) { x.fillStyle = `rgba(${cfg.fog[0]},${cfg.fog[1]},${cfg.fog[2]},${f})`; x.fillRect(0, 0, cv.width, cv.height); }
    if (dim < 1) { x.fillStyle = `rgba(6,10,24,${1 - dim})`; x.fillRect(0, 0, cv.width, cv.height); }
    v = { cv, pad, w, h }; cache.set(ck, v);
    if (cache.size > 650) cache.delete(cache.keys().next().value);
    return v;
  }
  const fogAmt = d => Math.min(0.68, Math.max(0, (1 - Math.exp(-(d - 1) * 0.2)) * (cfg.fogK / 0.3) * 0.56));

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
        const warm = a > 190 && r > 205 && gg > 145 && b < 155 && r - b > 80;
        const cyan = a > 190 && b > 205 && gg > 175 && r < 145;
        if (warm) { n++; p[i] = 255; p[i + 1] = Math.min(255, gg + 30); p[i + 2] = 115; p[i + 3] = 255; }
        else if (cyan) { n++; p[i] = 110; p[i + 1] = 235; p[i + 2] = 255; p[i + 3] = 255; }
        else p[i + 3] = 0;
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

  // Brightest soft spot of a painted sky (the moon / glow), found once per image on a tiny
  // offscreen copy. Drives the post-processing light shafts. Returns {u,v} in image space.
  const brightCache = new Map();
  function brightSpot(im) {
    if (brightCache.has(im)) return brightCache.get(im);
    let best = null;
    try {
      const w = 96, h = Math.max(8, Math.round(96 * im.height / im.width));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d', { willReadFrequently: true });
      x.filter = 'blur(3px)'; x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data; let bl = 0;
      for (let j = 0; j < h * 0.7; j++) for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4, l = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11;
        if (l > bl) { bl = l; best = { u: (i + 0.5) / w, v: (j + 0.5) / h, l: l / 255 }; }
      }
    } catch (e) { }
    brightCache.set(im, best); return best;
  }

  // Moon with a soft multi-layer halo, craters and a faint rim (only when the painted one is out of frame).
  let moonSpr = null;
  function drawMoon(c, x, y, r) {
    if (!moonSpr) {
      const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const m = cv.getContext('2d'), R = S * 0.16, C = S / 2;
      const halo = m.createRadialGradient(C, C, R * 0.8, C, C, C);
      halo.addColorStop(0, 'rgba(225,238,255,0.55)'); halo.addColorStop(0.25, 'rgba(190,215,255,0.18)'); halo.addColorStop(1, 'rgba(160,190,255,0)');
      m.fillStyle = halo; m.fillRect(0, 0, S, S);
      const body = m.createRadialGradient(C - R * 0.35, C - R * 0.35, R * 0.1, C, C, R);
      body.addColorStop(0, '#fffef6'); body.addColorStop(0.7, '#f1f0e4'); body.addColorStop(1, '#d9dcd8');
      m.fillStyle = body; m.beginPath(); m.arc(C, C, R, 0, TAU); m.fill();
      m.save(); m.beginPath(); m.arc(C, C, R, 0, TAU); m.clip();
      for (const [u, w, rr, a] of [[-0.3, -0.2, 0.22, 0.13], [0.25, 0.1, 0.3, 0.1], [-0.05, 0.38, 0.16, 0.12], [0.35, -0.38, 0.12, 0.1], [-0.42, 0.25, 0.1, 0.09]]) {
        m.fillStyle = `rgba(150,155,170,${a})`; m.beginPath(); m.arc(C + u * R, C + w * R, rr * R, 0, TAU); m.fill();
      }
      m.restore();
      moonSpr = cv;
    }
    const s = r / (256 * 0.16);
    c.drawImage(moonSpr, x - 128 * s, y - 128 * s, 256 * s, 256 * s);
  }

  // ---------- setup ----------
  function setWorld(name) {
    world = name; cfg = WORLDS[name]; t = 0; walkers = []; flyers = []; parts = []; smoke = [];
    snowballs = []; birds = []; notes = []; flocks = []; nextFlock = 3 + Math.random() * 5; nextSled = 3 + Math.random() * 5; flick = 0; nextFly = 3; nextBall = 1.6; nextNote = 1.0; comboGlow = 0;
    wisps = name === 'forest' ? Array.from({ length: 24 }, (_, i) => ({ u: (i + Math.random()) / 24, y: Math.random(), ph: Math.random() * TAU, s: 1.8 + Math.random() * 2.6, sp: 0.04 + Math.random() * 0.05 })) : [];
    layers = cfg ? cfg.layers.map((L, i) => ({ ...L, id: i + 1, sway: new Map() })) : [];
  }

  // camera model: the gameplay ground (d=1) sits where the game puts it; the horizon sits above it.
  function frame(Wd, H, cam) {
    const zoom = cam.zoom, base = cam.baseZoom || zoom;
    const rawGy = (Game.GROUND - cam.y) * zoom + H / 2;
    const gY = (typeof Game !== 'undefined' && !Game.level) ? Math.max(H * 0.91, rawGy) : rawGy;
    const E = H * (1 - cfg.hor) * 0.96 * (zoom / base);
    const drift = Math.sin(t * 0.11) * 38 + Math.sin(t * 0.27 + 1) * 14;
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
    for (const L of layers) for (const [k, s] of L.sway) { s.v += (-s.a * 40 - s.v * 4.5) * dt; s.a += s.v * dt; if (Math.abs(s.a) < 1e-4 && Math.abs(s.v) < 1e-4) L.sway.delete(k); }
    if (v && cfg.walkers) {
      const want = lite ? Math.ceil(cfg.walkers.n / 2) : cfg.walkers.n;
      while (walkers.length < want) spawnWalker(v, walkers.length < want * 0.6);
      // sledders: kids whizzing across the snow on the near/mid layers
      if (!cfg.indoor && !lite && (nextSled -= dt) < 0) {
        nextSled = 7 + Math.random() * 10;
        const kinds = cfg.walkers.kinds.filter(k => (k[3] || 'walk') === 'walk' && k[2] < 100);
        if (kinds.length) {
          const kind = pick(kinds, Math.random()), d = pick(cfg.walkers.layers, Math.random()), dir = Math.random() < 0.5 ? 1 : -1;
          const halfW = v.Wd / 2 * d / v.zoom, cx = v.cx - v.drift * (d - 1), h = kind[2] * 1.22;
          walkers.push({ k: kind[0] + '_' + pick(kind[1], Math.random()), d, x: cx - dir * halfW * 1.15, dir, face: dir, h, mode: 'sled', sp: h * (2.6 + Math.random() * 1.4), spd: 1, ph: 0, state: 'walk', st: 99, z: Math.random() * 0.6 });
        }
      }
      for (const w of walkers) {
        if (w.face == null) w.face = w.dir;
        w.face += (w.dir - w.face) * Math.min(1, dt * 7);
        if (w.mode === 'sled') { w.x += w.dir * w.sp * dt; w.ph += dt; if (Math.random() < dt * 22) parts.push({ d: w.d, x: w.x - w.dir * w.h * 0.25, y: -2, vx: -w.dir * (30 + Math.random() * 50), vy: -40 - Math.random() * 50, g: 260, t: 0, life: 0.7, r: 3 + Math.random() * 4, kind: 'puff' }); continue; }
        const prevStep = Math.sin(w.ph);
        w.ph += dt * (w.state === 'flee' ? 16 : w.state === 'cheer' ? 10 : w.mode === 'work' ? 6 : 8) * w.spd;
        // a little puff of snow under each footfall
        if (!cfg.indoor && !lite && (w.state === 'walk' || w.state === 'flee') && w.mode === 'walk' && Math.sign(prevStep) !== Math.sign(Math.sin(w.ph)) && Math.random() < 0.6)
          parts.push({ d: w.d, x: w.x + w.dir * w.h * 0.08, y: -1, vx: (Math.random() - 0.5) * 16, vy: -12 - Math.random() * 14, g: 120, t: 0, life: 0.55, r: 2 + Math.random() * 2.5, kind: 'puff' });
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
    if (cfg.fly && (nextFly -= dt) < 0 && v) {
      const [sheet, idx] = cfg.fly, i = pick(idx, Math.random()), dir = Math.random() < 0.5 ? 1 : -1;
      flyers.push({ k: sheet + '_' + i, dir, x: dir > 0 ? -0.15 : 1.15, y: 0.08 + Math.random() * 0.22, sp: 0.03 + Math.random() * 0.04, h: i === 0 ? 0.06 : i === 4 ? 0.1 : i === 5 ? 0.045 : 0.05, ph: Math.random() * TAU, rise: i === 5 || i === 4 });
      nextFly = 7 + Math.random() * 12;
    }
    for (const f of flyers) { f.x += f.dir * f.sp * dt; f.ph += dt; if (f.rise) f.y -= dt * 0.006; }
    // flocks of small birds drifting across the sky in loose V formations
    if (!cfg.indoor && !lite && (nextFlock -= dt) < 0) {
      nextFlock = 10 + Math.random() * 14;
      const dir = Math.random() < 0.5 ? 1 : -1, n = 5 + ((Math.random() * 6) | 0), y0 = 0.1 + Math.random() * 0.22, sp = 0.035 + Math.random() * 0.025, sz = 0.6 + Math.random() * 0.6;
      flocks.push({ dir, sp, sz, x: dir > 0 ? -0.1 : 1.1, y: y0, birds: Array.from({ length: n }, (_, i) => { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; return { ox: -row * 0.018, oy: side * row * 0.011 + (Math.random() - 0.5) * 0.006, ph: Math.random() * TAU, fs: 9 + Math.random() * 3, wob: Math.random() * TAU }; }) });
    }
    for (const fl of flocks) { fl.x += fl.dir * fl.sp * dt; for (const b of fl.birds) { b.ph += dt * b.fs; b.wob += dt * 0.8; } }
    flocks = flocks.filter(fl => fl.x > -0.35 && fl.x < 1.35);
    flyers = flyers.filter(f => f.x > -0.3 && f.x < 1.3);
    for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    parts = parts.filter(p => p.t < p.life);
    for (const s of smoke) { s.t += dt; s.y -= dt * (18 + s.t * 6); s.x += dt * (10 + Math.sin(t * 0.3) * 8) * s.wind; }
    smoke = smoke.filter(s => s.t < s.life);
    comboGlow = Math.max(0, comboGlow - dt * 0.65);

    // Living background micro-stories: elf snowball fights, startled birds, caroler notes & forest wisps!
    if (v && !lite && (world === 'village' || world === 'square') && (nextBall -= dt) < 0) {
      nextBall = 2.0 + Math.random() * 2.8;
      if (walkers.length >= 2) {
        const a = walkers[(Math.random() * walkers.length) | 0];
        const b = walkers.find(w => w !== a && w.d === a.d && Math.abs(w.x - a.x) > 120 && Math.abs(w.x - a.x) < 680);
        if (a && b) {
          a.state = 'cheer'; a.st = 0.55; a.dir = b.x > a.x ? 1 : -1;
          snowballs.push({ d: a.d, x0: a.x, x1: b.x, y0: -a.h * 0.55, t: 0, dur: 0.65 + Math.abs(b.x - a.x) / 950, target: b });
        }
      }
    }
    for (const sb of snowballs) {
      sb.t += dt;
      if (sb.t >= sb.dur && !sb.hit) {
        sb.hit = true;
        for (let i = 0; i < 6; i++) parts.push({ d: sb.d, x: sb.x1, y: sb.y0, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, g: 420, t: 0, life: 0.7, r: 4 + Math.random() * 5, kind: 'clump' });
        if (sb.target) { sb.target.state = 'cheer'; sb.target.st = 0.7; }
      }
    }
    snowballs = snowballs.filter(sb => !sb.hit);

    for (const bd of birds) { bd.t += dt; bd.x += bd.vx * dt; bd.y += bd.vy * dt; bd.vy -= 14 * dt; bd.ph += dt * 15; }
    birds = birds.filter(bd => bd.t < bd.life);

    if (v && world === 'square' && (nextNote -= dt) < 0) {
      nextNote = 0.7 + Math.random() * 1.1;
      const singers = walkers.filter(w => w.mode === 'static');
      if (singers.length) {
        const sg = singers[(Math.random() * singers.length) | 0];
        notes.push({ d: sg.d, x: sg.x + (Math.random() - 0.5) * 40, y: -sg.h * 0.92, t: 0, life: 2.2, sym: Math.random() < 0.5 ? '♪' : '♫', col: Math.random() < 0.5 ? '#ffe27a' : '#ffb8d8', ph: Math.random() * TAU });
      }
    }
    for (const nt of notes) { nt.t += dt; nt.y -= dt * 28; nt.x += Math.sin(nt.t * 3 + nt.ph) * 14 * dt; }
    notes = notes.filter(nt => nt.t < nt.life);
  }

  function spawnWalker(v, anywhere) {
    const W = cfg.walkers, d = pick(W.layers, Math.random()), kind = pick(W.kinds, Math.random());
    const [sheet, idx, h0, mode = 'walk'] = kind, i = pick(idx, Math.random()), h = h0 * 1.22;
    const halfW = v.Wd / 2 * d / v.zoom, cx = v.cx - v.drift * (d - 1);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x = anywhere || mode !== 'walk' ? cx + (Math.random() * 2 - 1) * halfW * 0.95 : cx - dir * halfW * 1.15;
    walkers.push({ k: sheet + '_' + i, d, x, dir: mode === 'walk' ? dir : (Math.random() < 0.5 ? 1 : -1), h, mode, sp: h * (0.35 + Math.random() * 0.35), spd: 0.8 + Math.random() * 0.4, ph: Math.random() * TAU, state: mode === 'walk' ? 'walk' : 'idle', st: 3 + Math.random() * 6, z: Math.random() * 0.6 });
  }

  // ---------- reactions from gameplay ----------
  function react(wx, wy, power = 1) {
    if (!cfg || !view) return;
    const v = view, ex = (wx - v.cx) * v.zoom + v.Wd / 2, R = v.Wd * 0.3 * Math.min(2, power);
    flick = Math.min(1, flick + 0.5 * power);
    for (const L of layers) {
      const strength = power * 1.6 / L.d;
      eachItem(v, L, (it, x) => {
        const dist = Math.abs(x - ex); if (dist > R) return;
        const k = (1 - dist / R) * strength;
        let sw = L.sway.get(it.key); if (!sw) { sw = { a: 0, v: 0 }; L.sway.set(it.key, sw); }
        sw.v += (x < ex ? -1 : 1) * k * 0.9;
        if (it.tree && k > 0.2) {
          for (let i = 0; i < 4 + k * 8; i++) parts.push({ d: L.d, x: it.wx + (Math.random() - 0.5) * it.w * 0.6, y: -it.h * (0.4 + Math.random() * 0.55), vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 40, g: 520, t: 0, life: 1.6, r: 6 + Math.random() * 10, kind: 'clump' });
          // Startle perched winter birds out of shaken pine trees!
          if (birds.length < 18 && Math.random() < 0.45) {
            const dir = x < ex ? -1 : 1;
            for (let b = 0; b < 3; b++) birds.push({ d: L.d, x: it.wx + (Math.random() - 0.5) * 40, y: -it.h * (0.65 + Math.random() * 0.25), vx: dir * (110 + Math.random() * 110), vy: -75 - Math.random() * 65, t: 0, life: 2.8, ph: Math.random() * TAU });
          }
        }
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
    const halfW = v.Wd / 2 * L.d / v.zoom, c0 = v.cx - halfW * 1.28, c1 = v.cx + halfW * 1.28;
    const i0 = Math.floor(c0 / L.cell), i1 = Math.ceil(c1 / L.cell);
    const gy = groundY(v, L.d), s = scale(v, L.d);
    for (let i = i0; i <= i1; i++) {
      const r0 = hash(i, L.id * 31 + 7); if (r0 > L.fill) continue;
      let tot = 0; for (const it of L.items) tot += (it[4] === 'center' ? 0 : (it[3] ?? 1));
      if (tot <= 0) continue;
      let r1 = hash(i, L.id * 31 + 11) * tot, choice = L.items[0];
      for (const it of L.items) { if (it[4] === 'center') continue; r1 -= it[3] ?? 1; if (r1 <= 0) { choice = it; break; } }
      const [sheet, hh, idx, , flag] = choice;
      if (flag === 'center') continue;
      const list = typeof idx === 'number' ? [...Array(idx).keys()] : idx;
      const k = sheet + '_' + pick(list, hash(i, L.id * 31 + 13));
      const m = meta(k); if (!m) continue;
      const isTree = (/^village_prop_[0-4]$/.test(k) || /^forest_prop_[0-46]$/.test(k));
      const hmul = isTree ? (0.74 + hash(i, L.id * 31 + 17) * 0.52) : (0.86 + hash(i, L.id * 31 + 17) * 0.28);
      const wx = (i + 0.14 + hash(i, L.id * 31 + 19) * 0.72) * L.cell;
      // Leave breathing room around the central focal monument (giant Christmas tree or grand workshop hearth)
      const centerW = (lastCam ? lastCam.levelW || 3000 : 3000) * 0.54;
      if (L.items.some(x => x[4] === 'center') && Math.abs(wx - centerW) < 230) continue;
      const h = hh * hmul, w = h * m.w / m.h;
      // Keep tall scenery on near layers out from behind the forts so gameplay silhouettes stay razor-clear
      if (clear && L.d <= 2.15 && h > 250) { const a = sx(v, wx - w / 2, L.d), b = sx(v, wx + w / 2, L.d); if (b > sx(v, clear[0], 1) && a < sx(v, clear[1], 1)) continue; }
      const jitterY = isTree ? (hash(i, L.id * 31 + 29) - 0.5) * 14 * s : 0;
      fn({ key: L.id + ':' + i, k, wx, h, w, m, flip: hash(i, L.id * 31 + 23) < 0.5 && !m.noflip, tree: isTree, house: /house/.test(k), lamp: m.lamp, stall: /square_prop_[16]/.test(k) }, sx(v, wx, L.d), gy + jitterY, s);
    }
    // centrepiece (town giant Christmas tree or grand workshop stone hearth)
    for (const it of L.items) if (it[4] === 'center') {
      const k = it[0] + '_' + it[2][0], m = meta(k); if (!m) continue;
      const wx = (lastCam ? lastCam.levelW || 3000 : 3000) * 0.54, h = it[1], w = h * m.w / m.h;
      fn({ key: L.id + ':c', k, wx, h, w, m, flip: false, tree: false, centre: true, hearth: k === 'workshop_prop_1' }, sx(v, wx, L.d), gy, s);
    }
  }

  // ---------- seamless horizontal strip tiler ----------
  function tileStrip(c, im, xOrigin, yTop, tileW, tileH, Wd, alpha = 1) {
    if (!im || tileW < 4) return;
    let startX = ((xOrigin % tileW) + tileW) % tileW - tileW;
    c.save();
    if (alpha < 1) c.globalAlpha *= alpha;
    for (let x = startX; x < Wd + 2; x += tileW) {
      c.drawImage(im, x, yTop, tileW + 1.2, tileH);
    }
    c.restore();
  }

  // ---------- drawing ----------
  function drawBack(c, Wd, H, cam, w) {
    if (w && w !== world) setWorld(w);
    if (!cfg) return;
    lastCam = cam; const v = view = frame(Wd, H, cam);
    const sky = spr(cfg.sky);
    if (sky && cfg.indoor) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120703'); g.addColorStop(0.55, '#2b1409'); g.addColorStop(1, '#43200e');
      c.fillStyle = g; c.fillRect(0, 0, Wd, H);
      const d = cfg.wallD, h = cfg.wallH * scale(v, d), tileW = h * sky.width / sky.height;
      const base = groundY(v, cfg.layers[0].d) + h * 0.09;
      const x0 = sx(v, (cam.levelW || 3000) / 2, d) - tileW / 2;
      // Seamless Nano Banana 3 workshop wall tiling (zero mirror seams!)
      tileStrip(c, sky, x0, base - h, tileW, h, Wd, 1);
      keyLight.x = Wd * 0.5; keyLight.y = base - h * 0.78;
      if (typeof Post !== 'undefined' && Post.enabled && Post.setSun) Post.setSun(Wd * 0.5, base - h * 0.78, [1, 0.8, 0.55], 0.5 + 0.05 * Math.sin(t * 0.7));
      // Warm rafters vignette above wall
      const rg = c.createLinearGradient(0, Math.max(0, base - h - 30), 0, base - h + h * 0.22);
      rg.addColorStop(0, 'rgba(16,7,3,0.96)'); rg.addColorStop(1, 'rgba(16,7,3,0)');
      c.fillStyle = rg; c.fillRect(0, 0, Wd, Math.max(0, base - h + h * 0.22));
      if (base - h > 0) { c.fillStyle = '#140803'; c.fillRect(0, 0, Wd, base - h + 2); }
      if (base < H) { c.fillStyle = cfg.ground[1]; c.fillRect(0, base - 2, Wd, H - base + 4); }
    } else if (sky) {
      const bottom = v.hY + H * 0.16;
      const s = Math.max(Wd * 1.12 / sky.width, bottom / sky.height), sw = sky.width * s, sh = sky.height * s;
      const px = -(v.cx - (cam.levelW || 3000) / 2) * v.zoom * 0.02 + v.drift * v.zoom * 0.1;
      c.drawImage(sky, (Wd - sw) / 2 + px, bottom - sh, sw, sh);
      const bs = brightSpot(sky);
      if (bs) {
        let mx = (Wd - sw) / 2 + px + bs.u * sw, my = bottom - sh + bs.v * sh;
        // On wide screens the painted moon is cropped off the top: hang a real one in view instead.
        if (my < H * 0.02 && cfg.moon !== false) { mx = Math.min(Wd * 0.86, Math.max(Wd * 0.62, mx)); my = Math.max(H * 0.1, Math.min(v.hY * 0.32, H * 0.14)); drawMoon(c, mx, my, Math.min(Wd, H) * 0.048); }
        keyLight.x = mx; keyLight.y = my;
        if (typeof Post !== 'undefined' && Post.enabled && Post.setSun) {
          const col = cfg.sun || [0.75, 0.88, 1];
          Post.setSun(mx, my, col, (cfg.sunK ?? 0.55) * (0.92 + 0.08 * Math.sin(t * 0.6)) * (1 + comboGlow * 0.25));
        }
      }
      if (cfg.skyDim) { c.fillStyle = `rgba(28,10,48,${cfg.skyDim})`; c.fillRect(0, 0, Wd, bottom); }
      if (bottom < H) {
        const bg = c.createLinearGradient(0, v.hY - 10, 0, H);
        bg.addColorStop(0, `rgb(${cfg.fog[0]},${cfg.fog[1]},${cfg.fog[2]})`);
        bg.addColorStop(0.28, cfg.ground[0]);
        bg.addColorStop(1, cfg.ground[1]);
        c.fillStyle = bg; c.fillRect(0, v.hY - 4, Wd, H - v.hY + 6);
      }
    }
    return v;
  }

  function drawAtmosphereRays(c, v) {
    if (!cfg.rays) return;
    const [r, g, b, a0] = cfg.rays;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const phase = t * 0.18 + i * 1.7;
      const xTop = v.Wd * (0.16 + i * 0.24) + Math.sin(phase) * 45;
      const wTop = v.Wd * 0.07, wBot = v.Wd * 0.19;
      const alpha = a0 * (0.65 + 0.35 * Math.sin(t * 0.55 + i * 2.1));
      const gr = c.createLinearGradient(xTop, 0, xTop + v.Wd * 0.12, v.gY);
      gr.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gr.addColorStop(0.25, `rgba(${r},${g},${b},${alpha.toFixed(4)})`);
      gr.addColorStop(0.85, `rgba(${r},${g},${b},${(alpha * 0.45).toFixed(4)})`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      c.fillStyle = gr;
      c.beginPath();
      c.moveTo(xTop - wTop / 2, 0);
      c.lineTo(xTop + wTop / 2, 0);
      c.lineTo(xTop + v.Wd * 0.14 + wBot / 2, v.gY);
      c.lineTo(xTop + v.Wd * 0.14 - wBot / 2, v.gY);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawMistRibbon(c, v, yCenter, bandH, alphaMul = 1, speed = 1) {
    if (!cfg.mist) return;
    const [r, g, b, a0] = cfg.mist;
    const a = a0 * alphaMul;
    if (a <= 0.004) return;
    c.save();
    const gr = c.createLinearGradient(0, yCenter - bandH * 0.55, 0, yCenter + bandH * 0.55);
    gr.addColorStop(0, `rgba(${r},${g},${b},0)`);
    gr.addColorStop(0.5, `rgba(${r},${g},${b},${a.toFixed(3)})`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(0, yCenter + bandH * 0.55);
    for (let x = 0; x <= v.Wd + 40; x += 40) {
      const wave = Math.sin(x * 0.0045 + t * 0.28 * speed) * bandH * 0.14 + Math.cos(x * 0.009 - t * 0.19 * speed) * bandH * 0.08;
      c.lineTo(x, yCenter - bandH * 0.42 + wave);
    }
    c.lineTo(v.Wd, yCenter + bandH * 0.55);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawMidTerrain(c, v, d, yTop, yBot, fogK) {
    const midIm = cfg.mid && spr(cfg.mid);
    const bandH = Math.max(36, yBot - yTop);
    if (midIm) {
      const aspect = midIm.width / midIm.height;
      const tileH = bandH * 1.12;
      const tileW = Math.max(260, tileH * aspect);
      const x0 = sx(v, 0, d);
      tileStrip(c, midIm, x0, yTop, tileW, tileH, v.Wd, 1);
      if (fogK > 0.02) {
        const fg = c.createLinearGradient(0, yTop, 0, yTop + tileH * 0.75);
        fg.addColorStop(0, `rgba(${cfg.fog[0]},${cfg.fog[1]},${cfg.fog[2]},${(fogK * 0.75).toFixed(3)})`);
        fg.addColorStop(1, `rgba(${cfg.fog[0]},${cfg.fog[1]},${cfg.fog[2]},${(fogK * 0.12).toFixed(3)})`);
        c.fillStyle = fg; c.fillRect(0, yTop, v.Wd, tileH);
      }
    } else {
      const g = c.createLinearGradient(0, yTop, 0, yBot);
      g.addColorStop(0, cfg.ground[0]); g.addColorStop(1, cfg.ground[1]);
      c.fillStyle = g; c.fillRect(0, yTop, v.Wd, bandH);
    }
  }

  function drawFarAndLayers(c) {
    const v = view; if (!v) return;
    const { Wd, H } = v;
    // 1. Far horizon panorama (mountains / cliffs / European town skyline), seamlessly tiled!
    if (cfg.far && spr(cfg.far)) {
      const im = spr(cfg.far), d = cfg.farD;
      const tileW = Wd * 1.28, tileH = tileW * im.height / im.width;
      const base = groundY(v, cfg.layers[0].d) + tileH * 0.12;
      const top = base - tileH * (cfg.farShow || 0.75);
      const x0 = sx(v, (lastCam.levelW || 3000) / 2, d) - tileW / 2;
      tileStrip(c, im, x0, top, tileW, tileH, Wd, 1);
    }

    // 2. Painted Nano Banana 3 perspective midground terrain covering the full plane from horizon to stage!
    const gyFar = groundY(v, cfg.layers[0].d) - 10;
    const gyMid = groundY(v, 2.05) - 14;
    const gyEnd = Math.min(H + 40, v.gY + H * 0.16);
    if (cfg.indoor) {
      // Single continuous perspective oak floorboard plane from back wall straight to the stage runner rug!
      drawMidTerrain(c, v, 2.2, gyFar + 4, v.gY + 18, fogAmt(2.8) * 0.6);
    } else {
      drawMidTerrain(c, v, 3.3, gyFar, gyMid + (gyEnd - gyMid) * 0.45, fogAmt(3.6));
      drawMistRibbon(c, v, gyFar + 14, Math.max(36, v.E * 0.24), 0.95, 0.7);
      drawMidTerrain(c, v, 1.55, gyMid - 12, gyEnd, fogAmt(1.5) * 0.5);
    }

    // 3. Depth layers with grounded props, walkers, chimney smoke & snow bursts
    for (let li = 0; li < layers.length; li++) {
      if (lite && li === 0 && layers.length > 3) continue;
      const L = layers[li];
      eachItem(v, L, (it, x, gyy, ss) => drawItem(c, v, L, it, x, gyy, ss));
      for (const w of walkers) if (w.d === L.d) drawWalker(c, v, L, w);
      for (const p of parts) if (p.d === L.d) drawPart(c, v, p);
      for (const sb of snowballs) if (sb.d === L.d) drawSnowball(c, v, sb);
      for (const bd of birds) if (bd.d === L.d) drawBird(c, v, bd);
      for (const nt of notes) if (nt.d === L.d) drawNote(c, v, nt);
      if (li === 1) drawMistRibbon(c, v, groundY(v, L.d) + 8, Math.max(34, v.E * 0.22), 0.75, 1.1);
    }
    if (world === 'workshop') drawWorkshopConveyor(c, v);
    if (world === 'forest') drawForestWisps(c, v);
    for (const sm of smoke) drawSmoke(c, v, sm);
    drawAtmosphereRays(c, v);

    // Subtle depth shadow dip right behind the gameplay stage crest so the foreground stage pops cleanly!
    const lip = c.createLinearGradient(0, v.gY - 34 * (v.zoom / (lastCam.baseZoom || v.zoom)), 0, v.gY + 8);
    lip.addColorStop(0, 'rgba(0,0,0,0)');
    lip.addColorStop(1, cfg.indoor ? 'rgba(20,8,2,0.28)' : 'rgba(8,18,46,0.22)');
    c.fillStyle = lip;
    c.fillRect(0, v.gY - 40, Wd, 52);
  }

  function drawItem(c, v, L, it, x, gy, s) {
    const px = it.h * s; if (px < 3) return;
    const vr = variant(it.k, L.d, px * 1.3 * (window.devicePixelRatio || 1), L.dim || 1); if (!vr) return;
    const sw = L.sway.get(it.key), base = it.tree ? Math.sin(t * 1.1 + x * 0.01) * 0.012 : 0;
    const ang = base + (sw ? sw.a * 0.08 : 0);
    const w = it.w * s, h = px, pad = vr.pad * h / vr.h;
    const footY = gy + h * (it.m.foot || 0);
    const fg = fogAmt(L.d);

    // Grounded contact shadow under EVERY prop, tree, cottage & stall so nothing floats!
    const shCol = cfg.shadow || [10, 20, 45];
    c.save();
    c.fillStyle = `rgba(${shCol[0]},${shCol[1]},${shCol[2]},${((it.house ? 0.26 : 0.22) * (1 - fg * 0.75)).toFixed(3)})`;
    c.beginPath();
    c.ellipse(x, footY - h * 0.018, w * (it.lamp ? 0.28 : 0.44), Math.max(2.5, h * (it.house ? 0.045 : 0.055)), 0, 0, TAU);
    c.fill();

    // Warm golden (or forest-cyan) light pool cast onto the snow/floor beneath lamps, hearths, houses & market stalls!
    if ((it.lamp || it.hearth || it.stall || it.house) && px > 28) {
      c.globalCompositeOperation = 'lighter';
      const isCyan = it.k.includes('forest_prop_8');
      const poolR = it.hearth ? w * 1.1 : it.house ? w * 0.65 : it.stall ? w * 0.75 : w * 1.15;
      const pulse = 0.85 + 0.15 * Math.sin(t * (it.hearth ? 8 : 2.3) + x * 0.03);
      const pAlpha = (it.hearth ? 0.28 : it.house ? 0.12 : 0.18) * (1 - fg * 0.6) * pulse * (1 - flick * 0.6);
      const pg = c.createRadialGradient(x, footY, 1, x, footY, poolR);
      pg.addColorStop(0, isCyan ? `rgba(90,230,255,${pAlpha.toFixed(3)})` : `rgba(255,195,95,${pAlpha.toFixed(3)})`);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg;
      c.save(); c.translate(x, footY); c.scale(1, 0.28);
      c.beginPath(); c.arc(0, 0, poolR, 0, TAU); c.fill();
      c.restore();
    }
    c.restore();

    c.save(); c.translate(x, footY); if (ang) c.rotate(ang); if (it.flip) c.scale(-1, 1);
    c.drawImage(vr.cv, -w / 2 - pad, -h - pad, w + pad * 2, h + pad * 2);
    // warm windows / lamp glow, flickering per half
    const gl = px > 34 ? glow(it.k) : null;
    if (gl && px < 90) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, (1 - fg * 0.6) * (it.tree ? 0.35 : 1) * (0.62 + 0.1 * Math.sin(t * 1.4 + x * 0.01)) * (1 - flick * 0.7));
      c.drawImage(gl, -w / 2, -h, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    } else if (gl) {
      c.globalCompositeOperation = 'lighter';
      const fo = (1 - fg * 0.6) * (it.tree ? 0.35 : 1) * (L.d < 1.6 ? 0.7 : 1);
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
        c.globalAlpha = a * (1 - fg * 0.5); c.fillStyle = col;
        c.beginPath(); c.arc((u - 0.5) * w, -h + vv * h, r, 0, TAU); c.fill();
      });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    // chimney smoke & market cocoa steam
    if (it.m.smoke && Math.random() < 0.06) for (const [u, vv] of it.m.smoke) if (Math.random() < 0.5) smoke.push({ d: L.d, x: it.wx + (u - 0.5) * it.w * (it.flip ? -1 : 1), y: -it.h * (1 - vv), t: 0, life: 4 + Math.random() * 2, r: it.h * 0.05, wind: 0.8 + Math.random() * 0.4 });
    if (it.stall && !lite && Math.random() < 0.045) smoke.push({ d: L.d, x: it.wx + (Math.random() - 0.5) * it.w * 0.35, y: -it.h * 0.56, t: 0, life: 2.4 + Math.random(), r: it.h * 0.038, wind: 0.35 });
    // lamp light into the post-processing pass (nearest few only)
    if (it.m.lamp && typeof Post !== 'undefined' && Post.enabled && L.d < 4) {
      const [u, vv] = it.m.lamp, lx = x + (u - 0.5) * w * (it.flip ? -1 : 1), ly = gy - h + vv * h;
      const isCyan = it.k.includes('forest_prop_8');
      if (lx > -50 && lx < v.Wd + 50) Post.light(lx, ly, Math.max(30, h * 0.52), isCyan ? [0.35, 0.9, 1] : [1, 0.78, 0.45], (0.34 + 0.08 * Math.sin(t * 9 + x)) * (1 - flick * 0.7) / Math.sqrt(L.d));
    }
  }

  function drawWalker(c, v, L, w) {
    const m = meta(w.k), im = spr(w.k); if (!m || !im) return;
    const s = scale(v, L.d), h = w.h * s; if (h < 3) return;
    const vr = variant(w.k, L.d, h * 1.3 * (window.devicePixelRatio || 1), L.dim || 1); if (!vr) return;
    const x = sx(v, w.x, L.d), gy = groundY(v, L.d) + w.z * 6 * s;
    let hop = 0, tilt = 0, sq = 1;
    const step = Math.sin(w.ph), contact = Math.pow(1 - Math.abs(step), 6);
    if (w.mode === 'sled') { tilt = w.dir * 0.1 + Math.sin(t * 11 + w.x) * 0.02; sq = 0.94; }
    else if (w.state === 'walk') { hop = Math.abs(step) * h * 0.055; tilt = w.dir * 0.05 + step * 0.045; sq = 1 - contact * 0.07; }
    else if (w.state === 'flee') { hop = Math.abs(step) * h * 0.16; tilt = w.dir * 0.2 + step * 0.05; sq = 1 - contact * 0.12; }
    else if (w.state === 'cheer') { hop = Math.abs(step) * h * 0.25; sq = 1 + Math.sin(w.ph * 2) * 0.06; }
    else if (w.mode === 'work') { tilt = Math.sin(w.ph) * 0.09; sq = 1 + Math.abs(Math.sin(w.ph)) * 0.04; }
    else { sq = 1 + Math.sin(t * 1.9 + w.z * 9) * 0.02; tilt = Math.sin(t * 0.6 + w.z * 7) * 0.025; } // breathing, weight shifts
    const wd = h * m.w / m.h, pad = vr.pad * h / vr.h;
    const shCol = cfg.shadow || [10, 16, 40];
    // turning: squeeze through edge-on instead of snapping round
    const face = w.face == null ? w.dir : w.face, fx = Math.sign(face || 1) * Math.max(0.08, Math.abs(face));
    c.save(); c.translate(x, gy);
    c.globalAlpha = 0.24 * (1 - fogAmt(L.d)) * (1 - hop / (h * 0.5)); c.fillStyle = `rgb(${shCol[0]},${shCol[1]},${shCol[2]})`;
    c.beginPath(); c.ellipse(0, 0, wd * 0.36 * (1 - hop / h), h * 0.05, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    if (w.mode === 'sled') {
      // little wooden sled under the rider
      c.save(); c.rotate(tilt * 0.5); c.scale(w.dir, 1);
      c.fillStyle = '#b3262f'; c.beginPath(); c.roundRect(-wd * 0.55, -h * 0.13, wd * 1.05, h * 0.1, h * 0.03); c.fill();
      c.strokeStyle = '#d9a632'; c.lineWidth = Math.max(1, h * 0.022); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-wd * 0.58, -h * 0.015); c.lineTo(wd * 0.45, -h * 0.015); c.quadraticCurveTo(wd * 0.68, -h * 0.015, wd * 0.6, -h * 0.13); c.stroke();
      c.restore();
      c.translate(0, -h * 0.1);
    }
    c.translate(0, -hop); c.rotate(tilt); c.scale(fx * (1 / sq), sq);
    c.drawImage(vr.cv, -wd / 2 - pad, -h - pad, wd + pad * 2, h + pad * 2);
    c.restore();
  }

  function drawSnowball(c, v, sb) {
    const k = Math.min(1, sb.t / sb.dur), s = scale(v, sb.d);
    const wx = lerp(sb.x0, sb.x1, k), arc = Math.sin(k * Math.PI) * (95 + Math.abs(sb.x1 - sb.x0) * 0.16);
    const x = sx(v, wx, sb.d), y = groundY(v, sb.d) + (sb.y0 - arc) * s;
    c.save(); c.fillStyle = '#fff'; c.shadowColor = '#bfe3ff'; c.shadowBlur = 6;
    c.beginPath(); c.arc(x, y, Math.max(2.2, 8 * s), 0, TAU); c.fill();
    c.restore();
  }
  function drawBird(c, v, bd) {
    const s = scale(v, bd.d), x = sx(v, bd.x, bd.d), y = groundY(v, bd.d) + bd.y * s;
    const wing = Math.sin(bd.ph) * 7 * s, sz = Math.max(3, 11 * s), dir = Math.sign(bd.vx) || 1;
    c.save(); c.translate(x, y); c.scale(dir, 1);
    c.globalAlpha = Math.min(1, (1 - bd.t / bd.life) * 1.6) * 0.85;
    c.strokeStyle = world === 'forest' ? '#d8f4ff' : '#1b2848'; c.lineWidth = Math.max(1.4, 2.5 * s); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-sz, -wing); c.quadraticCurveTo(-sz * 0.35, -sz * 0.4, 0, 0); c.quadraticCurveTo(sz * 0.35, -sz * 0.4, sz, -wing); c.stroke();
    c.restore();
  }
  function drawNote(c, v, nt) {
    const s = scale(v, nt.d), x = sx(v, nt.x, nt.d), y = groundY(v, nt.d) + nt.y * s, k = nt.t / nt.life;
    c.save(); c.globalAlpha = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * 0.85;
    c.fillStyle = nt.col; c.font = `900 ${Math.max(11, Math.round(28 * s))}px Nunito, sans-serif`;
    c.fillText(nt.sym, x, y); c.restore();
  }
  function drawWorkshopConveyor(c, v) {
    // Overhead rafter toy conveyor belt carrying presents, toy trains & rocking horses across the workshop!
    const d = 3.55, s = scale(v, d), trackY = groundY(v, 3.35) - 520 * s;
    if (trackY < -40 || trackY > v.H * 0.65) return;
    const rattle = flick * Math.sin(t * 42) * 3;
    c.save();
    // Timber & brass rail beam
    c.fillStyle = 'rgba(42,20,8,0.92)'; c.fillRect(0, trackY + rattle, v.Wd, Math.max(6, 15 * s));
    c.fillStyle = 'rgba(218,166,62,0.75)'; c.fillRect(0, trackY + rattle + Math.max(5, 12 * s), v.Wd, Math.max(2, 3.5 * s));
    // Spinning brass rollers along track
    const step = Math.max(24, 95 * s), off = ((t * 55 * s) % step + step) % step;
    c.strokeStyle = 'rgba(240,190,85,0.65)'; c.lineWidth = Math.max(1.2, 2.2 * s);
    for (let rx = off - step; rx < v.Wd + step; rx += step) {
      const r = Math.max(3, 7 * s);
      c.beginPath(); c.arc(rx, trackY + rattle + r, r, 0, TAU); c.stroke();
    }
    // Gifts & toys riding along the belt!
    const spacing = 240, beltShift = t * 68;
    const halfW = v.Wd / 2 * d / v.zoom, i0 = Math.floor((v.cx - halfW * 1.3 - beltShift) / spacing), i1 = Math.ceil((v.cx + halfW * 1.3 - beltShift) / spacing);
    for (let i = i0; i <= i1; i++) {
      const wx = i * spacing + beltShift;
      const x = sx(v, wx, d);
      if (x < -60 || x > v.Wd + 60) continue;
      const kind = Math.abs(i) % 4;
      const sz = Math.max(14, 52 * s), bob = Math.abs(Math.sin(t * 5 + i)) * 2 * s;
      if (kind < 3) {
        const gk = ['gift_red', 'gift_green', 'gift_blue'][kind], gim = Assets.img[gk];
        if (gim) c.drawImage(gim, x - sz * 0.5, trackY + rattle - sz * 0.92 - bob, sz, sz);
      } else {
        const horse = spr('workshop_prop_6');
        if (horse) c.drawImage(horse, x - sz * 0.6, trackY + rattle - sz * 1.05 - bob, sz * 1.2, sz * 1.08);
      }
    }
    c.restore();
  }
  function drawForestWisps(c, v) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const w of wisps) {
      const yy = ((w.y - t * w.sp) % 1 + 1) % 1;
      const y = v.hY + yy * (v.gY - v.hY);
      const x = ((w.u * v.Wd + Math.sin(t * 0.8 + w.ph) * 42 - v.drift * 0.15) % v.Wd + v.Wd) % v.Wd;
      const a = Math.sin(yy * Math.PI) * (0.35 + 0.35 * Math.sin(t * 3.2 + w.ph));
      if (a <= 0.02) continue;
      const r = w.s * (1.4 + comboGlow * 0.6);
      const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
      g.addColorStop(0, `rgba(140,255,225,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(60,200,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, TAU); c.fill();
    }
    c.restore();
  }
  function comboSurge(n) { comboGlow = Math.min(1.5, comboGlow + 0.18 * Math.min(10, n)); }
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
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (const fl of flocks) {
      c.strokeStyle = world === 'forest' ? 'rgba(20,40,60,0.75)' : 'rgba(22,30,60,0.72)';
      for (const b of fl.birds) {
        const x = (fl.x + b.ox * fl.dir) * v.Wd + Math.sin(b.wob) * 4, y = (fl.y + b.oy) * v.H + Math.sin(b.wob * 1.3) * 3;
        const sz = v.H * 0.011 * fl.sz, wing = Math.sin(b.ph) * sz * 0.8;
        c.lineWidth = Math.max(1.2, sz * 0.22);
        c.beginPath(); c.moveTo(x - sz, y - wing); c.quadraticCurveTo(x - sz * 0.35, y - sz * 0.35 - wing * 0.3, x, y); c.quadraticCurveTo(x + sz * 0.35, y - sz * 0.35 - wing * 0.3, x + sz, y - wing); c.stroke();
      }
    }
    c.restore();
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
      for (const L of layers) eachItem(v, L, (it, x, gy, s) => {
        if (it.k.endsWith('prop_1') && x > -150 && x < v.Wd + 150) {
          const f = 0.8 + Math.sin(t * 9) * 0.1 + Math.sin(t * 23) * 0.06;
          Post.light(x, gy - it.h * s * 0.32, it.h * s * 1.15, [1, 0.56, 0.22], f * 0.62 * (1 - flick * 0.5));
        }
      });
    }
    if (world === 'square') {
      const cx = sx(v, (lastCam ? lastCam.levelW || 3000 : 3000) * 0.54, 3.1), cy = groundY(v, 3.1) - 640 * scale(v, 3.1);
      if (cx > -200 && cx < v.Wd + 200) Post.light(cx, cy, v.H * 0.34, [1, 0.82, 0.48], 0.32 + 0.08 * Math.sin(t * 2.4));
    }
  }

  function setLite(v) { lite = !!v; }
  function setClear(a, b) { clear = a < b ? [a, b] : null; }
  return { WORLDS, init, setClear, setLite, imgList, spr, meta, ready, setWorld, update, drawBack, drawFarAndLayers, drawFlyers, lightsForPost, react, cheer, comboSurge, get comboGlow() { return comboGlow; }, get view() { return view; }, get keyLight() { return keyLight; }, get stats() { return { walkers: walkers.length, sleds: walkers.filter(w => w.mode === 'sled').length, flocks: flocks.length, parts: parts.length }; } };
})();
