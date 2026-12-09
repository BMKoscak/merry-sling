// Level editor + shareable level codes.
// Codec: level -> compact array -> JSON -> deflate -> base64url. Codes travel in links as #L=<code>.
const Codec = (() => {
  const T = ['block', 'tri', 'ball', 'enemy', 'gift', 'tnt', 'plat', 'sleigh', 'bumper', 'icepatch'];
  const M = ['ice', 'ginger', 'candy'];
  const EK = ['imp', 'jack', 'coal', 'golem', 'yeti'];
  const HK = ['santa', 'elf', 'reindeer', 'gingerbread', 'nutcracker', 'ornament', 'snowman', 'penguin', 'candycane'];
  const GK = ['gifts', 'heroes', 'combo', 'time'];
  const r = Math.round;
  const num = (v, lo, hi, d = lo) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; };
  const X = v => num(v, 600, 2880), Y = v => num(v, 0, 1400), S = (v, lo = 10, hi = 420) => num(v, lo, hi, 60);

  function packIt(it) {
    switch (it.t) {
      case 'block': return [0, M.indexOf(it.m), r(it.x), r(it.y), r(it.w), r(it.h)];
      case 'tri': return [1, M.indexOf(it.m), r(it.x), r(it.y), r(it.w), r(it.h), it.dir < 0 ? -1 : 1];
      case 'ball': return [2, M.indexOf(it.m), r(it.x), r(it.y), r(it.r)];
      case 'enemy': return [3, EK.indexOf(it.k), r(it.x), r(it.y)];
      case 'gift': return [4, r(it.x), r(it.y), r(it.s || 44)];
      case 'tnt': return [5, r(it.x), r(it.y)];
      case 'plat': return [6, r(it.x), r(it.y), r(it.w), r(it.h || 40)];
      case 'sleigh': return [7, r(it.x), r(it.y), r(it.w), r(it.range || 150), r((it.speed || 0.6) * 100), it.axis === 'y' ? 1 : 0];
      case 'bumper': return [8, r(it.x), r(it.y), r(it.r)];
      case 'icepatch': return [9, r(it.x), r(it.w)];
    }
  }
  function unpackIt(a) {
    if (!Array.isArray(a)) return null;
    const mat = i => M[num(i, 0, 2)];
    switch (a[0]) {
      case 0: return { t: 'block', m: mat(a[1]), x: X(a[2]), y: Y(a[3]), w: S(a[4]), h: S(a[5]) };
      case 1: return { t: 'tri', m: mat(a[1]), x: X(a[2]), y: Y(a[3]), w: S(a[4], 20, 300), h: S(a[5], 20, 300), dir: a[6] < 0 ? -1 : 1 };
      case 2: return { t: 'ball', m: mat(a[1]), x: X(a[2]), y: Y(a[3]), r: S(a[4], 12, 80) };
      case 3: return { t: 'enemy', k: EK[num(a[1], 0, EK.length - 1)], x: X(a[2]), y: Y(a[3]) };
      case 4: return { t: 'gift', x: X(a[1]), y: Y(a[2]), s: S(a[3], 24, 80) };
      case 5: return { t: 'tnt', x: X(a[1]), y: Y(a[2]) };
      case 6: return { t: 'plat', x: X(a[1]), y: Y(a[2]), w: S(a[3], 40, 600), h: S(a[4], 20, 120) };
      case 7: return { t: 'sleigh', x: X(a[1]), y: Y(a[2]), w: S(a[3], 80, 400), range: num(a[4], 0, 400), speed: num(a[5], 10, 200) / 100, axis: a[6] ? 'y' : 'x' };
      case 8: return { t: 'bumper', x: X(a[1]), y: Y(a[2]), r: S(a[3], 24, 80) };
      case 9: return { t: 'icepatch', x: X(a[1]), w: S(a[2], 100, 1600) };
    }
    return null;
  }
  function pack(L) {
    const g = L.goal ? [GK.indexOf(L.goal.k), L.goal.n || L.goal.s || 0] : 0;
    return [1, String(L.name || '').slice(0, 28), L.world | 0, r((L.wind || 0) * 1000), L.heroes.map(h => HK.indexOf(h)).filter(i => i >= 0), g, L.items.map(packIt).filter(Boolean)];
  }
  function clean(s) { return String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 28) || 'Untitled'; }
  function unpack(a) {
    if (!Array.isArray(a) || a[0] !== 1) throw new Error('Not a Merry Sling level code');
    const heroes = (Array.isArray(a[4]) ? a[4] : []).map(i => HK[num(i, 0, HK.length - 1)]).slice(0, 12);
    const items = (Array.isArray(a[6]) ? a[6] : []).slice(0, 160).map(unpackIt).filter(Boolean);
    let goal = null;
    if (Array.isArray(a[5])) { const k = GK[num(a[5][0], 0, 3)]; const v = num(a[5][1], 1, 99); goal = k === 'gifts' ? { k } : k === 'time' ? { k, s: v } : { k, n: v }; }
    return { world: num(a[2], 0, 3), name: clean(a[1]), heroes: heroes.length ? heroes : ['santa'], items, width: 2900, boss: null, tip: null, wind: num(a[3], -40, 40) / 1000, goal, custom: true };
  }
  const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
  async function encode(L) {
    const bytes = new TextEncoder().encode(JSON.stringify(pack(L)));
    if (typeof CompressionStream === 'function') return 'z' + b64u(await pipe(bytes, new CompressionStream('deflate')));
    return 'j' + b64u(bytes);
  }
  async function decode(code) {
    code = String(code || '').trim().replace(/^.*#L=/, '');
    if (code.length > 6000) throw new Error('Code is too long');
    let bytes = unb64u(code.slice(1));
    if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate'));
    else if (code[0] !== 'j') throw new Error('Not a Merry Sling level code');
    return unpack(JSON.parse(new TextDecoder().decode(bytes)));
  }
  // short stable id for a code (used as the leaderboard key for shared levels)
  function id(code) { let h = 0x811c9dc5; for (let i = 0; i < code.length; i++) { h ^= code.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0'); }
  const link = code => location.origin + location.pathname + '#L=' + code;
  return { encode, decode, pack, unpack, id, link, EK, HK, M };
})();

const Editor = (() => {
  const $ = id => document.getElementById(id);
  const G = () => Game.GROUND;
  const ZONE = 900;                       // nothing can be built closer to the slingshot than this
  const DRAFT = 'merrysling_draft_v1';
  const MATC = { ice: ['#c9f1ff', '#6cc6ee'], ginger: ['#e0a466', '#9a5a26'], candy: ['#ffb3c9', '#e0457a'] };
  let L = null, mat = 'ginger', tool = null, sel = null, hover = null, drag = null, pan = null, dirty = false, undo = [], redo = [], built = false;
  let mouse = { x: 0, y: 0, wx: 0, wy: 0, in: false }, ov, oc, spaceDown = false;
  let code = null, codeFor = '', testing = false, shared = null;

  const SHAPES = [
    { id: 'square', label: 'Block', it: { t: 'block', w: 60, h: 60 } },
    { id: 'crate', label: 'Crate', it: { t: 'block', w: 100, h: 100 } },
    { id: 'plank', label: 'Plank', it: { t: 'block', w: 170, h: 22 } },
    { id: 'long', label: 'Beam', it: { t: 'block', w: 260, h: 22 } },
    { id: 'post', label: 'Post', it: { t: 'block', w: 22, h: 110 } },
    { id: 'pillar', label: 'Pillar', it: { t: 'block', w: 22, h: 170 } },
    { id: 'ramp', label: 'Ramp', it: { t: 'tri', w: 100, h: 100, dir: 1 } },
    { id: 'ball', label: 'Ball', it: { t: 'ball', r: 30 } },
  ];
  const BADDIES = [['imp', 'Imp'], ['jack', 'Jack'], ['coal', 'Coal'], ['golem', 'Golem'], ['yeti', 'Yeti']];
  const EXTRAS = [
    { id: 'gift', label: 'Present', it: { t: 'gift', s: 44 }, ico: '🎁' },
    { id: 'tnt', label: 'TNT', it: { t: 'tnt' }, ico: '🧨' },
    { id: 'plat', label: 'Ledge', it: { t: 'plat', w: 220, h: 40 }, ico: '🧱' },
    { id: 'sleigh', label: 'Sleigh', it: { t: 'sleigh', w: 200, range: 150, speed: 0.6, axis: 'x' }, ico: '🛷' },
    { id: 'bumper', label: 'Bumper', it: { t: 'bumper', r: 42 }, ico: '🍬' },
    { id: 'icepatch', label: 'Ice', it: { t: 'icepatch', w: 500 }, ico: '🧊' },
  ];
  const TEMPLATES = [
    { id: 'citadel', ico: '🏰', label: 'Citadel', build: () => ({
      world: 0, name: 'Candy Citadel', heroes: ['santa', 'ornament', 'nutcracker', 'elf', 'reindeer'], width: 2900, wind: 0, goal: { k: 'gifts' }, custom: true, boss: null, tip: null,
      items: [
        { t: 'block', m: 'ginger', x: 1620, y: 0, w: 24, h: 120 }, { t: 'block', m: 'ginger', x: 1760, y: 0, w: 24, h: 120 }, { t: 'block', m: 'candy', x: 1690, y: 120, w: 180, h: 24 },
        { t: 'enemy', k: 'imp', x: 1690, y: 0 }, { t: 'gift', x: 1690, y: 144, s: 44 },
        { t: 'tnt', x: 1910, y: 0 },
        { t: 'block', m: 'candy', x: 2060, y: 0, w: 26, h: 140 }, { t: 'block', m: 'candy', x: 2220, y: 0, w: 26, h: 140 }, { t: 'block', m: 'candy', x: 2140, y: 140, w: 200, h: 24 },
        { t: 'enemy', k: 'golem', x: 2140, y: 0 },
        { t: 'block', m: 'ice', x: 2080, y: 164, w: 22, h: 110 }, { t: 'block', m: 'ice', x: 2200, y: 164, w: 22, h: 110 }, { t: 'block', m: 'ginger', x: 2140, y: 274, w: 160, h: 22 },
        { t: 'enemy', k: 'jack', x: 2140, y: 164 }, { t: 'gift', x: 2140, y: 296, s: 44 },
      ],
    }) },
    { id: 'convoy', ico: '🛷', label: 'Convoy', build: () => ({
      world: 1, name: 'Workshop Convoy', heroes: ['nutcracker', 'ornament', 'elf', 'reindeer', 'santa'], width: 2900, wind: 0, goal: { k: 'combo', n: 8 }, custom: true, boss: null, tip: null,
      items: [
        { t: 'plat', x: 1620, y: 0, w: 220, h: 90 },
        { t: 'block', m: 'ginger', x: 1550, y: 90, w: 24, h: 110 }, { t: 'block', m: 'ginger', x: 1690, y: 90, w: 24, h: 110 }, { t: 'block', m: 'ginger', x: 1620, y: 200, w: 180, h: 22 },
        { t: 'enemy', k: 'jack', x: 1620, y: 90 }, { t: 'tnt', x: 1620, y: 222 },
        { t: 'sleigh', x: 2060, y: 220, w: 210, range: 160, speed: 0.65, axis: 'x' },
        { t: 'block', m: 'ice', x: 1995, y: 254, w: 22, h: 100 }, { t: 'block', m: 'ice', x: 2125, y: 254, w: 22, h: 100 }, { t: 'block', m: 'candy', x: 2060, y: 354, w: 166, h: 22 },
        { t: 'enemy', k: 'imp', x: 2060, y: 254 }, { t: 'gift', x: 2060, y: 376, s: 44 },
        { t: 'block', m: 'ginger', x: 2350, y: 0, w: 100, h: 100 }, { t: 'enemy', k: 'yeti', x: 2350, y: 100 },
      ],
    }) },
    { id: 'glacier', ico: '🧊', label: 'Glacier', build: () => ({
      world: 2, name: 'Glacier Spire', heroes: ['penguin', 'snowman', 'ornament', 'reindeer', 'santa'], width: 2900, wind: 0.02, goal: { k: 'time', s: 30 }, custom: true, boss: null, tip: null,
      items: [
        { t: 'icepatch', x: 1980, w: 960 },
        { t: 'block', m: 'ice', x: 1620, y: 0, w: 60, h: 60 }, { t: 'block', m: 'ice', x: 1685, y: 0, w: 60, h: 60 }, { t: 'block', m: 'ice', x: 1652, y: 60, w: 60, h: 60 },
        { t: 'enemy', k: 'coal', x: 1810, y: 0 }, { t: 'enemy', k: 'coal', x: 1900, y: 0 },
        { t: 'block', m: 'ice', x: 2060, y: 0, w: 24, h: 160 }, { t: 'block', m: 'ice', x: 2240, y: 0, w: 24, h: 160 }, { t: 'block', m: 'candy', x: 2150, y: 160, w: 220, h: 24 },
        { t: 'enemy', k: 'golem', x: 2150, y: 0 }, { t: 'enemy', k: 'imp', x: 2150, y: 184 }, { t: 'tnt', x: 2360, y: 0 },
      ],
    }) },
    { id: 'pinball', ico: '🍭', label: 'Pinball', build: () => ({
      world: 3, name: 'Peppermint Pinball', heroes: ['candycane', 'ornament', 'gingerbread', 'elf', 'santa'], width: 2900, wind: 0, goal: { k: 'gifts' }, custom: true, boss: null, tip: null,
      items: [
        { t: 'bumper', x: 1620, y: 380, r: 44 }, { t: 'bumper', x: 1960, y: 450, r: 44 }, { t: 'bumper', x: 2280, y: 360, r: 42 },
        { t: 'block', m: 'ginger', x: 1740, y: 0, w: 24, h: 130 }, { t: 'block', m: 'ginger', x: 1900, y: 0, w: 24, h: 130 }, { t: 'block', m: 'ginger', x: 1820, y: 130, w: 200, h: 22 },
        { t: 'gift', x: 1790, y: 0, s: 44 }, { t: 'enemy', k: 'coal', x: 1855, y: 0 }, { t: 'enemy', k: 'imp', x: 1820, y: 152 },
        { t: 'block', m: 'candy', x: 2120, y: 0, w: 24, h: 130 }, { t: 'block', m: 'candy', x: 2280, y: 0, w: 24, h: 130 }, { t: 'block', m: 'candy', x: 2200, y: 130, w: 200, h: 22 },
        { t: 'enemy', k: 'jack', x: 2200, y: 0 }, { t: 'gift', x: 2200, y: 152, s: 44 },
      ],
    }) },
  ];
  const STATIC = { plat: 1, sleigh: 1, bumper: 1 };

  // ---------- geometry ----------
  function dims(it) {
    switch (it.t) {
      case 'block': case 'tri': return { w: it.w, h: it.h };
      case 'ball': return { w: it.r * 2, h: it.r * 2 };
      case 'enemy': { const r = Game.ENEMIES[it.k].r; return { w: r * 2, h: r * 2 }; }
      case 'gift': return { w: it.s, h: it.s };
      case 'tnt': return { w: 50, h: 50 };
      case 'plat': return { w: it.w, h: it.h };
      case 'sleigh': return { w: it.w, h: 34 };
      case 'bumper': return { w: it.r * 2, h: it.r * 2 };
      case 'icepatch': return { w: it.w, h: 10 };
    }
  }
  function box(it) { const d = dims(it), y = it.t === 'icepatch' ? 0 : it.y; return { x0: it.x - d.w / 2, x1: it.x + d.w / 2, b: y, t: y + d.h }; }
  // highest surface under [x0,x1] that is at or below height `below` (heights measured up from the ground)
  function support(x0, x1, below, skip) {
    let best = 0;
    for (const o of L.items) {
      if (o === skip) continue;
      const b = box(o); if (b.x1 <= x0 + 4 || b.x0 >= x1 - 4) continue;
      if (b.t <= below + 26 && b.t > best) best = b.t;
    }
    return best;
  }
  const snap = (v, s = 5) => Math.round(v / s) * s;
  function placeAt(it, wx, bottom) {
    const d = dims(it);
    it.x = Math.max(ZONE + d.w / 2, Math.min(L.width - 20 - d.w / 2, snap(wx)));
    if (it.t === 'icepatch') return;
    if (STATIC[it.t]) it.y = Math.max(0, snap(bottom));
    else it.y = support(it.x - d.w / 2, it.x + d.w / 2, bottom, it);
  }
  function pick(wx, wy) {
    const h = G() - wy, pad = 6 / Game.cam.zoom;
    const order = ['enemy', 'gift', 'tnt', 'block', 'tri', 'ball', 'bumper', 'sleigh', 'plat', 'icepatch'];
    let best = null, bi = 99;
    for (const it of L.items) {
      const b = box(it), top = it.t === 'icepatch' ? 30 : b.t;
      if (wx < b.x0 - pad || wx > b.x1 + pad || h < b.b - pad || h > top + pad) continue;
      const i = order.indexOf(it.t); if (i < bi) { bi = i; best = it; }
    }
    return best;
  }

  // ---------- state ----------
  const snapshot = () => JSON.stringify(Codec.pack(L));
  function commit() { undo.push(snapshot()); if (undo.length > 80) undo.shift(); redo = []; }
  function restore(s) { const n = Codec.unpack(JSON.parse(s)); Object.assign(L, n); sel = null; syncForm(); dirty = true; }
  function doUndo() { if (!undo.length) return; redo.push(snapshot()); restore(undo.pop()); }
  function doRedo() { if (!redo.length) return; undo.push(snapshot()); restore(redo.pop()); }
  function save() { try { localStorage.setItem(DRAFT, snapshot()); } catch (e) { } }
  function starter() {
    const B = (m, x, y, w, h) => ({ t: 'block', m, x, y, w, h });
    return {
      world: 0, name: 'My Snow Fort', heroes: ['santa', 'elf', 'reindeer', 'gingerbread'], width: 2900, wind: 0, goal: null, custom: true, boss: null, tip: null, items: [
        B('ginger', 1640, 0, 22, 110), B('ginger', 1768, 0, 22, 110), B('ginger', 1704, 110, 166, 22), { t: 'enemy', k: 'imp', x: 1704, y: 0 },
        B('ice', 2040, 0, 22, 110), B('ice', 2168, 0, 22, 110), B('ice', 2104, 110, 166, 22), { t: 'enemy', k: 'jack', x: 2104, y: 132 }, { t: 'gift', x: 2104, y: 0, s: 44 },
      ],
    };
  }

  // ---------- open / build ----------
  function open(level) {
    if (level) L = level;
    else if (!L) { try { const d = localStorage.getItem(DRAFT); L = d ? Codec.unpack(JSON.parse(d)) : starter(); } catch (e) { L = starter(); } }
    Levels.list[Levels.CUSTOM] = L;
    testing = false; sel = null; tool = null; built = false;
    buildUI(); syncForm(); UI.show('editor');
    Game.load(Levels.CUSTOM, 'story', { edit: true });
    fitView(); built = true;
    Snd.music(BG.WORLDS[Levels.worlds[L.world].id].music);
    setTimeout(() => active() && UI.toast('Pick a piece, click to place · drag to move · R rotate · right-click removes', 4800), 400);
  }
  function fitView() {
    const { W, H } = Game.size, cam = Game.cam, left = 200, top = 70, bottom = 92;
    const x0 = ZONE - 120, z = Math.min((W - left - 20) / (L.width - x0), (H - top - bottom) / 950);
    cam.zoom = cam.baseZoom = z;
    cam.x = x0 - (left - W / 2) / z;
    cam.y = G() + 30 - (H - bottom - H / 2) / z;
  }
  function rebuild() { if (!dirty || !built) return; dirty = false; Game.load(Levels.CUSTOM, 'story', { edit: true, rebuild: true }); save(); code = null; }

  // ---------- UI ----------
  function buildUI() {
    if ($('ed-pal').childElementCount) { renderHeroes(); return; }
    const pal = $('ed-pal');
    const mats = `<div class="ed-h">MATERIAL</div><div class="ed-mats">${Codec.M.map(m => `<button class="ed-mat ${m === mat ? 'on' : ''}" data-mat="${m}" style="--a:${MATC[m][0]};--b:${MATC[m][1]}">${{ ice: 'Ice', ginger: 'Ginger', candy: 'Candy' }[m]}</button>`).join('')}</div>`;
    const shapeIco = s => { const d = s.it.t === 'ball' ? { w: 60, h: 60 } : s.it, k = 30 / Math.max(d.w, d.h); return `<i class="shp ${s.it.t}" style="width:${Math.max(5, d.w * k)}px;height:${Math.max(5, d.h * k)}px"></i>`; };
    pal.innerHTML = mats +
      `<div class="ed-h">SHAPES</div><div class="ed-grid">${SHAPES.map(s => `<button class="ed-tool" data-tool="${s.id}" title="${s.label}">${shapeIco(s)}<span>${s.label}</span></button>`).join('')}</div>` +
      `<div class="ed-h">BADDIES</div><div class="ed-grid">${BADDIES.map(([k, n]) => `<button class="ed-tool" data-tool="e:${k}" title="${n}"><i class="por" style="background-image:url(${Art.portrait(k, 64)})"></i><span>${n}</span></button>`).join('')}</div>` +
      `<div class="ed-h">EXTRAS</div><div class="ed-grid">${EXTRAS.map(s => `<button class="ed-tool" data-tool="${s.id}" title="${s.label}"><b>${s.ico}</b><span>${s.label}</span></button>`).join('')}</div>` +
      `<div class="ed-h">PRESETS</div><div class="ed-grid ed-tpls">${TEMPLATES.map(s => `<button class="ed-tool" data-tpl="${s.id}" title="Load ${s.label} template"><b>${s.ico}</b><span>${s.label}</span></button>`).join('')}</div>`;
    pal.addEventListener('click', e => {
      const tp = e.target.closest('[data-tpl]');
      if (tp) {
        const preset = TEMPLATES.find(x => x.id === tp.dataset.tpl);
        if (preset) { commit(); Object.assign(L, preset.build()); sel = null; setTool(null); syncForm(); dirty = true; rebuild(); Snd.music(BG.WORLDS[Levels.worlds[L.world].id].music); UI.toast(`Loaded preset: ${L.name}`); }
        return;
      }
      const m = e.target.closest('[data-mat]'); if (m) { mat = m.dataset.mat; pal.querySelectorAll('.ed-mat').forEach(b => b.classList.toggle('on', b === m)); if (sel && sel.m) { commit(); sel.m = mat; dirty = true; } Snd.play('click', { vol: 0.5 }); return; }
      const t = e.target.closest('[data-tool]'); if (!t) return;
      setTool(tool && tool.id === t.dataset.tool ? null : t.dataset.tool);
    });
    $('ed-heroes-add').innerHTML = Codec.HK.map(k => `<button class="ed-hadd" data-h="${k}" title="Add ${Game.HEROES[k].name}" style="background-image:url(${Art.portrait(k, 64)})"></button>`).join('');
    $('ed-heroes-add').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b || L.heroes.length >= 12) return; commit(); L.heroes.push(b.dataset.h); renderHeroes(); save(); code = null; Snd.play('click', { vol: 0.5 }); });
    $('ed-heroes').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || L.heroes.length <= 1) return; commit(); L.heroes.splice(+b.dataset.i, 1); renderHeroes(); save(); code = null; });
    $('ed-name').addEventListener('input', () => { L.name = $('ed-name').value.replace(/[<>]/g, '').slice(0, 28); save(); code = null; });
    $('ed-world').innerHTML = Levels.worlds.map((w, i) => `<option value="${i}">${w.name}</option>`).join('');
    $('ed-world').addEventListener('change', () => { commit(); L.world = +$('ed-world').value; dirty = true; rebuild(); Snd.music(BG.WORLDS[Levels.worlds[L.world].id].music); });
    $('ed-wind').addEventListener('input', () => { L.wind = +$('ed-wind').value / 1000; $('ed-wind-v').textContent = windLabel(); dirty = true; });
    $('ed-goal').addEventListener('change', () => { const v = $('ed-goal').value; L.goal = v === 'none' ? null : v === 'gifts' ? { k: 'gifts' } : v === 'time' ? { k: 'time', s: 30 } : v === 'combo' ? { k: 'combo', n: 8 } : { k: 'heroes', n: Math.max(1, L.heroes.length - 2) }; save(); code = null; });
    $('ed-insp').addEventListener('click', e => { const b = e.target.closest('[data-ed]'); if (b) inspect(b.dataset.ed); });
    ov = $('ed-ov'); oc = ov.getContext('2d');
    ov.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up);
    ov.addEventListener('pointerleave', () => { mouse.in = false; hover = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); const cam = Game.cam, before = Game.toWorld(e.clientX, e.clientY); cam.zoom = Math.max(0.18, Math.min(1.4, cam.zoom * Math.pow(1.0015, -e.deltaY))); const after = Game.toWorld(e.clientX, e.clientY); cam.x += before.x - after.x; cam.y += before.y - after.y; }, { passive: false });
    addEventListener('keydown', key); addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
    addEventListener('resize', () => { if (active()) setTimeout(fitView, 0); });
    renderHeroes();
  }
  const windLabel = () => !L.wind ? 'calm' : (L.wind > 0 ? '→ ' : '← ') + Math.round(Math.abs(L.wind) * 1000);
  function renderHeroes() { $('ed-heroes').innerHTML = L.heroes.map((k, i) => `<button class="ed-hq" data-i="${i}" title="Remove" style="background-image:url(${Art.portrait(k, 64)})"></button>`).join('') + `<span class="ed-hn">${L.heroes.length}/12</span>`; dirty = true; }
  function syncForm() {
    $('ed-name').value = L.name; $('ed-world').value = L.world; $('ed-wind').value = Math.round((L.wind || 0) * 1000); $('ed-wind-v').textContent = windLabel();
    $('ed-goal').value = L.goal ? L.goal.k : 'none'; renderHeroes(); inspector();
  }
  function setTool(id) {
    tool = null; sel = null;
    if (id) {
      if (id.startsWith('e:')) tool = { id, it: { t: 'enemy', k: id.slice(2) } };
      else { const s = SHAPES.find(s => s.id === id) || EXTRAS.find(s => s.id === id); if (s) tool = { id, it: { ...s.it } }; }
    }
    document.querySelectorAll('.ed-tool').forEach(b => b.classList.toggle('on', !!tool && b.dataset.tool === tool.id));
    inspector();
  }
  function inspector() {
    const el = $('ed-insp');
    if (!sel) { el.classList.remove('show'); return; }
    const t = sel.t, b = (a, l) => `<button class="btn small" data-ed="${a}">${l}</button>`;
    const name = { block: 'Block', tri: 'Ramp', ball: 'Ball', enemy: (Game.ENEMIES[sel.k] && sel.k.toUpperCase()) || 'Baddie', gift: 'Present', tnt: 'TNT', plat: 'Ledge', sleigh: 'Sleigh', bumper: 'Bumper', icepatch: 'Ice patch' }[t];
    let extra = '';
    if (t === 'block' || t === 'tri') extra += b('rot', '⟳ Rotate');
    if (t === 'plat' || t === 'sleigh' || t === 'icepatch' || t === 'bumper' || t === 'ball') extra += b('smaller', '− Size') + b('bigger', '+ Size');
    if (t === 'sleigh') extra += b('range-', '− Range') + b('range+', '+ Range') + b('axis', sel.axis === 'y' ? '↕ Up/down' : '↔ Sideways') + b('speed', '⚡ ' + Math.round(sel.speed * 10) / 10);
    el.innerHTML = `<b>${name}</b>${extra}${b('dup', '⧉ Copy')}${b('del', '🗑 Delete')}`;
    el.classList.add('show');
  }
  function inspect(a) {
    if (!sel) return; commit(); const it = sel;
    switch (a) {
      case 'rot': if (it.t === 'tri') it.dir = -it.dir; else { const w = it.w; it.w = it.h; it.h = w; placeAt(it, it.x, it.y + 0.01); } break;
      case 'bigger': case 'smaller': { const k = a === 'bigger' ? 1.2 : 1 / 1.2; if (it.r) it.r = Math.max(14, Math.min(80, Math.round(it.r * k))); else it.w = Math.max(80, Math.min(it.t === 'icepatch' ? 1600 : 600, Math.round(it.w * k / 5) * 5)); placeAt(it, it.x, it.y); break; }
      case 'range-': it.range = Math.max(0, it.range - 25); break;
      case 'range+': it.range = Math.min(400, it.range + 25); break;
      case 'axis': it.axis = it.axis === 'y' ? 'x' : 'y'; break;
      case 'speed': it.speed = it.speed >= 1.6 ? 0.3 : Math.round((it.speed + 0.3) * 10) / 10; break;
      case 'dup': { const c = JSON.parse(JSON.stringify(it)); placeAt(c, it.x + dims(it).w + 10, it.y + 0.01); L.items.push(c); sel = c; break; }
      case 'del': L.items.splice(L.items.indexOf(it), 1); sel = null; Snd.play('wood', { vol: 0.5 }); break;
    }
    dirty = true; inspector();
  }

  // ---------- pointer ----------
  function setMouse(e) { mouse.x = e.clientX; mouse.y = e.clientY; const w = Game.toWorld(e.clientX, e.clientY); mouse.wx = w.x; mouse.wy = w.y; }
  function down(e) {
    setMouse(e); mouse.in = true; ov.setPointerCapture?.(e.pointerId);
    if (e.button === 1 || spaceDown || (e.button === 0 && e.shiftKey)) { pan = { x: e.clientX, y: e.clientY, cx: Game.cam.x, cy: Game.cam.y }; return; }
    const hit = pick(mouse.wx, mouse.wy);
    if (e.button === 2) { if (hit) { commit(); L.items.splice(L.items.indexOf(hit), 1); if (sel === hit) sel = null; dirty = true; inspector(); Snd.play('wood', { vol: 0.5 }); } else setTool(null); return; }
    if (tool) {
      if (mouse.wx < ZONE - 40) { UI.toast('Too close to the slingshot: build further right'); return; }
      commit(); const it = { ...tool.it }; if (it.t === 'block' || it.t === 'tri' || it.t === 'ball') it.m = mat;
      placeAt(it, mouse.wx, G() - mouse.wy - dims(it).h / 2);
      L.items.push(it); dirty = true; Snd.play('click', { vol: 0.6 });
      if (L.items.length > 160) { L.items.pop(); UI.toast('That is a lot of fort: 160 pieces max'); }
      return;
    }
    sel = hit; inspector();
    if (hit) drag = { it: hit, dx: hit.x - mouse.wx, gy: (G() - mouse.wy) - (hit.t === 'icepatch' ? 0 : hit.y), moved: false, snap: snapshot() };
  }
  function move(e) {
    if (!active()) return;
    setMouse(e); mouse.in = e.target === ov || !!drag || !!pan;
    if (pan) { const z = Game.cam.zoom; Game.cam.x = pan.cx - (e.clientX - pan.x) / z; Game.cam.y = pan.cy - (e.clientY - pan.y) / z; return; }
    if (drag) {
      if (!drag.moved) { drag.moved = true; undo.push(drag.snap); redo = []; }
      placeAt(drag.it, mouse.wx + drag.dx, (G() - mouse.wy) - drag.gy); dirty = true; return;
    }
    hover = tool ? null : pick(mouse.wx, mouse.wy);
    ov.style.cursor = tool ? 'crosshair' : hover ? 'grab' : 'default';
  }
  function up() { pan = null; if (drag) { drag = null; inspector(); } }
  function key(e) {
    if (!active() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === 'Space') { spaceDown = true; e.preventDefault(); return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
    if (mod && e.code === 'KeyY') { e.preventDefault(); doRedo(); return; }
    if (e.code === 'Escape') { setTool(null); sel = null; inspector(); return; }
    if (!sel) return;
    if (e.code === 'Delete' || e.code === 'Backspace') inspect('del');
    else if (e.code === 'KeyR') inspect('rot');
    else if (mod && e.code === 'KeyD') { e.preventDefault(); inspect('dup'); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { commit(); placeAt(sel, sel.x + (e.code === 'ArrowLeft' ? -5 : 5), sel.t === 'icepatch' ? 0 : sel.y + 0.01); dirty = true; }
  }

  // ---------- per-frame ----------
  function frame() {
    rebuild();
    const { W, H } = Game.size, dpr = Game.dpr;
    if (ov.width !== Math.round(W * dpr) || ov.height !== Math.round(H * dpr)) { ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr); }
    const cam = Game.cam, z = cam.zoom, g = G(), c = oc;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-cam.x, -cam.y);
    // no-build zone near the slingshot
    c.fillStyle = 'rgba(10,20,50,.28)'; c.fillRect(-2000, g - 3000, ZONE + 2000, 3000);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([14 / z, 10 / z]); c.lineWidth = 2 / z; c.beginPath(); c.moveTo(ZONE, g); c.lineTo(ZONE, g - 1400); c.stroke(); c.setLineDash([]);
    // sleigh paths
    for (const it of L.items) if (it.t === 'sleigh') {
      const y = g - it.y - 17; c.strokeStyle = 'rgba(255,215,90,.8)'; c.lineWidth = 3 / z; c.setLineDash([10 / z, 8 / z]); c.beginPath();
      if (it.axis === 'y') { c.moveTo(it.x, y - it.range); c.lineTo(it.x, y + it.range); } else { c.moveTo(it.x - it.range, y); c.lineTo(it.x + it.range, y); }
      c.stroke(); c.setLineDash([]);
    }
    const outline = (it, col, w) => { const b = box(it), top = it.t === 'icepatch' ? 24 : b.t; c.strokeStyle = col; c.lineWidth = w / z; c.strokeRect(b.x0 - 4 / z, g - top - 4 / z, b.x1 - b.x0 + 8 / z, top - b.b + 8 / z); };
    if (hover && hover !== sel) outline(hover, 'rgba(255,255,255,.7)', 2);
    if (sel) { c.setLineDash([8 / z, 6 / z]); outline(sel, '#ffd84a', 3); c.setLineDash([]); }
    // placement ghost
    if (tool && mouse.in && !pan) {
      const it = { ...tool.it }; if (it.m === undefined && (it.t === 'block' || it.t === 'tri' || it.t === 'ball')) it.m = mat;
      placeAt(it, mouse.wx, g - mouse.wy - dims(it).h / 2);
      ghost(c, it, g, mouse.wx < ZONE - 40);
    }
    c.restore();
  }
  function ghost(c, it, g, bad) {
    const b = box(it), col = bad ? ['rgba(255,80,80,.35)', '#ff5a5a'] : it.m ? MATC[it.m] : { enemy: ['#9be27a', '#3c8a2a'], gift: ['#ff6a7a', '#b0202e'], tnt: ['#ff7a3a', '#8a2a00'], plat: ['#c8d3e8', '#6a7894'], sleigh: ['#ff5a5a', '#8a1a1a'], bumper: ['#fff', '#e0304a'], icepatch: ['#bff0ff', '#6cc6ee'] }[it.t];
    c.globalAlpha = 0.55; c.fillStyle = col[0]; c.strokeStyle = col[1]; c.lineWidth = 3;
    c.beginPath();
    if (it.t === 'tri') { const x0 = b.x0, x1 = b.x1, y0 = g - b.b, y1 = g - b.t; if (it.dir > 0) { c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x1, y1); } else { c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x0, y1); } c.closePath(); }
    else if (it.t === 'ball' || it.t === 'enemy' || it.t === 'bumper') { const r = (b.x1 - b.x0) / 2; c.arc(it.x, g - b.b - r, r, 0, Math.PI * 2); }
    else c.rect(b.x0, g - b.t, b.x1 - b.x0, b.t - b.b);
    c.fill(); c.stroke(); c.globalAlpha = 1;
    if (it.t === 'enemy') { const r = (b.x1 - b.x0) / 2; c.globalAlpha = 0.75; Art.draw(c, it.k, it.x, g - b.b - r, r, { t: 0 }); c.globalAlpha = 1; }
  }

  // ---------- actions ----------
  function check() {
    if (!L.items.some(i => i.t === 'enemy')) { UI.toast('Add at least one baddie to knock out!'); return false; }
    return true;
  }
  async function getCode() { const s = snapshot(); if (code && codeFor === s) return code; code = await Codec.encode(L); codeFor = s; return code; }
  async function share() {
    if (!check()) return;
    const c = await getCode();
    Share.level(L, Codec.link(c));
  }
  function test() { if (!check()) return false; save(); testing = true; setTool(null); return true; }
  function clear() { commit(); L.items = []; sel = null; dirty = true; inspector(); UI.toast('Cleared. Ctrl+Z to undo'); }
  async function importCode(text) {
    try { const n = await Codec.decode(text); commit(); Object.assign(L, n); sel = null; syncForm(); dirty = true; save(); UI.toast(`Loaded "${n.name}"`); return true; }
    catch (e) { UI.toast('That code did not work: ' + (e.message || 'invalid')); return false; }
  }
  // a level arriving from a share link: play it straight away
  async function fromHash() {
    const m = /#L=([A-Za-z0-9_-]+)/.exec(location.hash); if (!m) return null;
    try { const n = await Codec.decode(m[1]); if (!n.items.some(i => i.t === 'enemy')) throw new Error('empty'); shared = { level: n, code: m[1] }; return shared; }
    catch (e) { console.warn('bad level link', e); return null; }
  }
  function playShared() { if (!shared) return false; Levels.list[Levels.CUSTOM] = shared.level; testing = false; return true; }
  function remix() { const src = Levels.list[Levels.CUSTOM]; L = JSON.parse(JSON.stringify(src)); undo = []; redo = []; save(); open(L); }
  const active = () => UI.top === 'editor';

  return {
    open, frame, share, test, clear, importCode, fromHash, playShared, remix, getCode, undo: doUndo, redo: doRedo,
    get testing() { return testing; }, get shared() { return shared; }, get level() { return L; },
    leaderboardKey(level) { return level === (shared && shared.level) ? 'c-' + Codec.id(shared.code) : null; },
  };
})();
