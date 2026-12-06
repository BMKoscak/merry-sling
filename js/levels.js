// Level data. y values are "height above the ground" of the piece's bottom edge.
const Levels = (() => {
  const B = (m, x, y, w, h, a = 0) => ({ t: 'block', m, x, y, w, h, a });
  const TRI = (m, x, y, w, h, dir = 1) => ({ t: 'tri', m, x, y, w, h, dir });
  const BALL = (m, x, y, r) => ({ t: 'ball', m, x, y, r });
  const E = (k, x, y = 0) => ({ t: 'enemy', k, x, y });
  const GIFT = (x, y, s = 44) => ({ t: 'gift', x, y, s });
  const TNT = (x, y) => ({ t: 'tnt', x, y });
  const PLAT = (x, y, w, h = 40) => ({ t: 'plat', x, y, w, h });
  const SLEIGH = (x, y, w, o = {}) => ({ t: 'sleigh', x, y, w, ...o });   // moving platform
  const BUMPER = (x, y, r = 42) => ({ t: 'bumper', x, y, r });          // peppermint bouncer
  const ICE = (x, w) => ({ t: 'icepatch', x, w });                       // slippery ground

  // A frame: two posts and a lintel. Returns items; top = y + h + t
  function frame(x, y, w, h, m, t = 22) {
    return [B(m, x - w / 2 + t / 2, y, t, h), B(m, x + w / 2 - t / 2, y, t, h), B(m, x, y + h, w + 16, t)];
  }
  // stacked frames with an enemy in each floor (optional list of enemy kinds, null = empty)
  function tower(x, y, floors, mats, w = 150, h = 110, ens = []) {
    const out = []; let cy = y;
    for (let i = 0; i < floors; i++) {
      const m = Array.isArray(mats) ? mats[i % mats.length] : mats;
      out.push(...frame(x, cy, w, h, m));
      if (ens[i]) out.push(ens[i] === 'gift' ? GIFT(x, cy) : E(ens[i], x, cy));
      cy += h + 22;
    }
    return { items: out, top: cy };
  }
  function pyramid(x, y, rows, s, m) {
    const out = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i < rows - r; i++) out.push(B(m, x + (i - (rows - r - 1) / 2) * s, y + r * s, s, s));
    return out;
  }
  function wall(x, y, cols, rows, s, m) {
    const out = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) out.push(B(m, x + i * s, y + r * s, s, s));
    return out;
  }
  const flat = (...a) => a.flatMap(v => (v && v.items) ? v.items : v);

  const W = [
    { id: 'village', name: 'North Pole Village', sub: 'The heist begins', heroesIntro: ['santa', 'elf', 'reindeer', 'gingerbread'] },
    { id: 'workshop', name: "Santa's Workshop", sub: 'Toys gone rogue', heroesIntro: ['nutcracker', 'ornament'] },
    { id: 'forest', name: 'Frozen Pine Forest', sub: 'Into the blizzard', heroesIntro: ['snowman', 'penguin'] },
    { id: 'square', name: 'Town Square', sub: "Krampus's last stand", heroesIntro: ['candycane'] },
  ];

  const L = [];
  const add = (world, name, heroes, items, o = {}) => L.push({ world, name, heroes, items: flat(...items), width: o.width || 2900, boss: o.boss || null, tip: o.tip || null, wind: o.wind || 0, goal: o.goal || null });

  // ===================== WORLD 1: NORTH POLE VILLAGE =====================
  add(0, 'Snowball Warm-Up', ['santa', 'santa', 'santa'], [
    frame(1750, 0, 170, 120, 'ice'), E('imp', 1750, 0),
    frame(2050, 0, 170, 120, 'ice'), E('imp', 2050, 0), GIFT(2050, 142),
  ], { tip: 'Drag back from the slingshot and release!' });
  add(0, 'Elf Express', ['elf', 'santa', 'elf'], [
    tower(1650, 0, 2, 'ice', 150, 110, ['imp', null]),
    tower(1950, 0, 2, 'ice', 150, 110, ['imp', 'imp']),
    tower(2250, 0, 1, 'ginger', 150, 110, ['imp']),
  ], { tip: 'Elf: tap mid-air to split into three!' });
  add(0, 'Gingerbread Row', ['gingerbread', 'santa', 'elf', 'santa'], [
    B('ginger', 1600, 0, 30, 200), B('ginger', 1800, 0, 30, 200), B('ginger', 1700, 200, 260, 26),
    E('imp', 1700, 0), GIFT(1700, 226),
    B('ginger', 2000, 0, 30, 200), B('ginger', 2200, 0, 30, 200), B('ginger', 2100, 200, 260, 26),
    E('imp', 2100, 0), E('imp', 2100, 226),
    pyramid(2420, 0, 3, 50, 'ice'), E('imp', 2420, 150),
  ], { tip: 'Gingerbread: tap to crumble into cookie shrapnel!' });
  add(0, 'Reindeer Rush', ['reindeer', 'reindeer', 'santa', 'elf'], [
    PLAT(1500, 0, 160, 160), tower(1500, 160, 2, 'ice', 130, 100, ['imp', 'gift']),
    tower(1900, 0, 3, ['ginger', 'ice', 'ice'], 150, 110, ['imp', null, 'imp']),
    PLAT(2350, 0, 220, 260), tower(2350, 260, 2, 'ginger', 170, 110, ['imp', 'imp']),
  ], { tip: 'Reindeer: tap for a turbo dash!' });
  add(0, 'Chimney Tops', ['santa', 'gingerbread', 'reindeer', 'elf'], [
    tower(1600, 0, 4, ['ginger', 'ice'], 140, 100, [null, 'imp', null, 'imp']),
    TNT(1820, 0), wall(1880, 0, 3, 2, 50, 'ice'), E('imp', 1930, 100),
    tower(2250, 0, 4, ['ice', 'ginger'], 140, 100, ['imp', 'gift', 'imp', null]),
  ], { tip: 'Firework crates explode, use them!' });
  add(0, 'BOSS: The Abominable Yeti', ['santa', 'elf', 'reindeer', 'gingerbread', 'santa', 'elf'], [
    tower(1500, 0, 2, 'ice', 140, 100, ['imp', 'imp']),
    PLAT(2150, 0, 520, 90),
    B('ginger', 1930, 90, 34, 260), B('ginger', 2370, 90, 34, 260), B('candy', 2150, 350, 490, 30),
    E('yetiboss', 2150, 90),
    tower(2150, 380, 1, 'ice', 160, 100, ['imp']),
    TNT(2290, 90),
  ], { boss: { k: 'yetiboss', name: 'THE ABOMINABLE YETI' }, width: 3000 });

  // ===================== WORLD 2: SANTA'S WORKSHOP =====================
  add(1, 'Toy Line Trouble', ['nutcracker', 'santa', 'elf'], [
    tower(1650, 0, 2, 'ginger', 150, 110, ['jack', null]),
    tower(1950, 0, 3, ['ginger', 'ginger', 'ice'], 150, 110, ['imp', 'jack', null]),
    wall(2200, 0, 4, 2, 52, 'ginger'), E('imp', 2280, 104),
  ], { tip: 'Nutcracker: tap to CHOMP straight through gingerbread!' });
  add(1, 'Glass Bauble Blast', ['ornament', 'ornament', 'santa', 'reindeer'], [
    tower(1700, 0, 3, 'candy', 160, 110, ['jack', 'imp', null]),
    TNT(1900, 0),
    tower(2150, 0, 3, ['candy', 'ice'], 160, 110, ['imp', 'jack', 'imp']),
  ], { tip: 'Ornament: tap to EXPLODE!' });
  add(1, 'Conveyor Chaos', ['elf', 'nutcracker', 'ornament', 'santa', 'reindeer'], [
    PLAT(1600, 0, 260, 120), wall(1500, 120, 5, 1, 52, 'ginger'), E('jack', 1600, 172), E('jack', 1680, 172),
    SLEIGH(2050, 220, 200, { range: 130, speed: 0.55 }), tower(2050, 254, 2, 'ice', 130, 100, ['imp', 'gift']),
    tower(2400, 0, 3, ['ginger', 'ice'], 170, 110, ['imp', 'jack', 'imp']),
  ], { tip: 'Sleighs move! Time your shot.' });
  add(1, 'Wrapping Room', ['ornament', 'gingerbread', 'elf', 'nutcracker'], [
    GIFT(1500, 0, 60), GIFT(1560, 0, 50), GIFT(1530, 60, 44),
    tower(1800, 0, 2, 'ginger', 200, 120, ['jack', 'jack']),
    TNT(2000, 0), TNT(2000, 50),
    tower(2250, 0, 4, ['ice', 'candy'], 150, 100, ['imp', null, 'imp', 'gift']),
    GIFT(2500, 0, 60), E('imp', 2600, 0),
    SLEIGH(1700, 400, 170, { range: 160, speed: 0.7 }), E('imp', 1700, 434),
  ]);
  add(1, 'Rocking Horse Ridge', ['santa', 'reindeer', 'ornament', 'nutcracker', 'elf'], [
    PLAT(1450, 0, 140, 200), E('jack', 1450, 200),
    TRI('ginger', 1700, 0, 160, 120), TRI('ginger', 1860, 0, 160, 120, -1), B('candy', 1780, 120, 360, 24),
    tower(1780, 144, 2, 'ice', 150, 100, ['imp', 'jack']),
    tower(2250, 0, 4, ['candy', 'candy', 'ginger', 'ice'], 160, 100, ['jack', null, 'imp', 'imp']),
  ]);
  add(1, 'BOSS: The Toy King', ['ornament', 'nutcracker', 'santa', 'elf', 'ornament', 'reindeer'], [
    tower(1500, 0, 2, 'ginger', 150, 100, ['jack', 'imp']),
    PLAT(2150, 0, 600, 70),
    B('candy', 1900, 70, 36, 300), B('candy', 2400, 70, 36, 300), B('candy', 2150, 370, 560, 30),
    E('toyking', 2150, 70),
    TNT(1980, 70), TNT(2320, 70),
    tower(2150, 400, 1, 'ice', 200, 100, ['jack']),
  ], { boss: { k: 'toyking', name: 'THE TOY KING' }, width: 3000 });

  // ===================== WORLD 3: FROZEN PINE FOREST =====================
  add(2, 'Whiteout', ['snowman', 'snowman', 'santa', 'elf'], [
    tower(1650, 0, 3, 'candy', 160, 110, ['golem', null, 'imp']),
    tower(2050, 0, 3, 'candy', 160, 110, ['imp', 'golem', null]),
  ], { tip: 'Snowman: tap to FREEZE everything nearby. Mind the blizzard wind!', wind: 0.035 });
  add(2, 'Penguin Slide', ['penguin', 'penguin', 'snowman', 'reindeer'], [
    wall(1500, 0, 2, 2, 60, 'ice'), E('imp', 1700, 0), E('imp', 1800, 0),
    B('ice', 1950, 0, 26, 160), B('ice', 2150, 0, 26, 160), B('candy', 2050, 160, 240, 24), E('golem', 2050, 0),
    E('coal', 2350, 0), E('coal', 2450, 0), TNT(2550, 0), ICE(2050, 900),
  ], { tip: 'Penguin: tap to belly-slide at full speed! The ice is slippery.' });
  add(2, 'Coal Mine Clearing', ['ornament', 'snowman', 'penguin', 'ornament', 'santa'], [
    PLAT(1550, 0, 200, 140), E('coal', 1500, 140), E('coal', 1600, 140),
    tower(1900, 0, 3, ['ginger', 'ice', 'ice'], 150, 110, ['coal', 'imp', 'coal']),
    tower(2300, 0, 3, ['candy', 'ice'], 150, 110, ['golem', 'coal', 'imp']),
  ], { tip: 'Coal sprites explode when they pop, chain them!' });
  add(2, 'Frost Fortress', ['snowman', 'nutcracker', 'penguin', 'ornament', 'santa', 'snowman'], [
    PLAT(1700, 0, 500, 60),
    tower(1530, 60, 3, 'ice', 130, 100, ['imp', 'imp', 'gift']),
    tower(1870, 60, 3, 'ice', 130, 100, ['golem', 'imp', 'imp']),
    B('candy', 1700, 60, 30, 340), B('ice', 1700, 400, 500, 26),
    tower(2350, 0, 2, 'candy', 180, 120, ['yeti', 'coal']),
  ]);
  add(2, 'Avalanche Run', ['ornament', 'penguin', 'reindeer', 'snowman', 'elf', 'ornament'], [
    PLAT(1500, 0, 260, 240), BALL('ice', 1420, 240, 40), BALL('ice', 1510, 240, 40), BALL('ice', 1590, 240, 36),
    tower(1900, 0, 2, 'ice', 150, 110, ['imp', 'golem']),
    tower(2200, 0, 3, ['ginger', 'candy'], 150, 110, ['coal', 'imp', 'yeti']),
    E('imp', 2450, 0), E('imp', 2520, 0),
  ], { wind: -0.03, tip: 'Headwind! Aim a little further.' });
  add(2, 'BOSS: The Frost Giant', ['snowman', 'ornament', 'penguin', 'nutcracker', 'santa', 'snowman'], [
    PLAT(1450, 0, 200, 220), tower(1450, 220, 1, 'ice', 140, 100, ['coal']),
    PLAT(2200, 0, 600, 60),
    B('ice', 1930, 60, 40, 360), B('ice', 2470, 60, 40, 360), B('ice', 2200, 420, 620, 34),
    E('frostgiant', 2200, 60),
    tower(2050, 454, 1, 'candy', 140, 100, ['golem']), tower(2350, 454, 1, 'candy', 140, 100, ['imp']),
  ], { boss: { k: 'frostgiant', name: 'THE FROST GIANT' }, width: 3000 });

  // ===================== WORLD 4: TOWN SQUARE =====================
  add(3, 'Lamplight Lane', ['candycane', 'candycane', 'santa', 'elf', 'ornament', 'santa'], [
    B('candy', 1700, 0, 30, 320), E('imp', 1780, 0),
    tower(1950, 0, 3, ['ginger', 'ice'], 150, 100, ['imp', 'jack', null]),
    B('candy', 2200, 0, 30, 320), tower(2350, 0, 2, ['ginger', 'ice'], 150, 110, ['golem', 'imp']),
  ], { tip: 'Candy Cane: tap to HOOK back the other way, hit them from behind!' });
  add(3, 'Market Stalls', ['ornament', 'candycane', 'gingerbread', 'penguin', 'reindeer'], [
    frame(1550, 0, 220, 130, 'ginger'), GIFT(1500, 0), GIFT(1600, 0), E('imp', 1550, 152),
    frame(1850, 0, 220, 130, 'ginger'), E('coal', 1810, 0), E('coal', 1890, 0), E('jack', 1850, 152),
    frame(2150, 0, 220, 130, 'candy'), E('golem', 2150, 0), TNT(2150, 152),
    frame(2450, 0, 220, 130, 'ice'), E('imp', 2420, 0), E('imp', 2480, 0),
    BUMPER(1700, 430, 44), BUMPER(2300, 400, 40),
  ], { tip: 'Bounce off the peppermints for bonus points!' });
  add(3, 'Carolers\' Clocktower', ['santa', 'snowman', 'candycane', 'nutcracker', 'ornament'], [
    PLAT(2000, 0, 260, 100),
    tower(2000, 100, 5, ['candy', 'ice', 'ginger'], 170, 100, ['golem', 'imp', 'coal', 'jack', 'imp']),
    tower(1600, 0, 2, 'ice', 140, 100, ['imp', 'gift']),
    tower(2400, 0, 2, 'ice', 140, 100, ['imp', 'coal']),
  ]);
  add(3, 'Ice Rink Rumble', ['penguin', 'penguin', 'candycane', 'reindeer', 'snowman'], [
    PLAT(2000, 0, 1100, 24),
    E('imp', 1550, 24), E('imp', 1650, 24), E('coal', 1750, 24),
    pyramid(1950, 24, 4, 46, 'ice'), E('golem', 1950, 208),
    tower(2300, 24, 2, 'candy', 160, 110, ['yeti', 'imp']),
    E('imp', 2500, 24), TNT(2420, 24), BUMPER(2150, 470, 46),
  ]);
  add(3, 'The Great Tree', ['ornament', 'candycane', 'snowman', 'nutcracker', 'santa', 'elf'], [
    TRI('ginger', 1850, 0, 300, 200), TRI('ginger', 2150, 0, 300, 200, -1),
    B('candy', 2000, 200, 640, 26),
    tower(2000, 226, 4, ['ice', 'candy', 'ice', 'ginger'], 170, 100, ['golem', 'jack', 'coal', 'imp']),
    GIFT(2000, 714, 50),
    tower(1600, 0, 2, 'ginger', 140, 100, ['imp', 'imp']),
    tower(2450, 0, 2, 'ginger', 140, 100, ['coal', 'imp']),
  ]);
  add(3, 'FINAL BOSS: Krampus', ['santa', 'ornament', 'candycane', 'snowman', 'nutcracker', 'reindeer', 'penguin', 'elf'], [
    tower(1450, 0, 2, 'ice', 140, 100, ['imp', 'coal']),
    PLAT(2200, 0, 640, 80),
    B('candy', 1920, 80, 40, 360), B('candy', 2480, 80, 40, 360), B('candy', 2200, 440, 660, 34),
    E('krampus', 2200, 80),
    TNT(2010, 80), TNT(2390, 80),
    tower(2050, 474, 1, 'ginger', 150, 100, ['jack']), tower(2350, 474, 1, 'ginger', 150, 100, ['coal']),
  ], { boss: { k: 'krampus', name: 'KRAMPUS' }, width: 3100 });

  // ===================== ADVENT CALENDAR: 24 generated daily levels (indices 24-47) =====================
  // Seeded so every player gets the same fort on the same day. SALT lets a single day be re-rolled
  // if testing shows it unstable or unwinnable.
  const SALT = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
  const DAY_NAMES = ['Frosty Start', 'Cocoa Corner', 'Tinsel Towers', 'Sleigh Bells', 'Mistletoe Mess', 'Candle Light', 'Snow Angel Alley',
    'Peppermint Pass', 'Holly Hollow', 'Stocking Stuffers', 'Jingle Junction', 'Halfway Home', 'Nutmeg Nook', 'Wreath Ridge',
    'Gumdrop Gorge', 'Yule Log Yard', 'Bauble Bay', 'Twinkle Trail', 'Sugarplum Square', 'Frostbite Fort', 'Cracker Crunch',
    'Eggnog Edge', 'Midnight Sleigh', 'Christmas Eve'];
  const deep = (...a) => a.flatMap(v => Array.isArray(v) ? deep(...v) : (v && v.items) ? deep(...v.items) : [v]);
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function genDay(d) {
    const r = mulberry(2026 * 97 + d * 7919 + SALT[d - 1] * 104729), pick = a => a[(r() * a.length) | 0];
    const world = (d - 1) % 4, k = (d - 1) / 23;
    const mats = [['ginger', 'ice'], ['ginger', 'candy'], ['ice', 'candy'], ['candy', 'ginger', 'ice']][world];
    const foes = [['imp'], ['imp', 'jack'], ['imp', 'golem', 'coal'], ['imp', 'coal', 'jack', 'golem']][world];
    const foe = () => r() < 0.12 + k * 0.2 && world > 0 ? pick(foes) : (r() < 0.7 ? 'imp' : pick(foes));
    const mat = () => pick(mats);
    const items = []; let opts = {};
    const pieces = [
      x => tower(x, 0, 2 + ((r() * (1 + k * 2.2)) | 0), [mat(), mat()], 140 + ((r() * 30) | 0), 100 + ((r() * 15) | 0), [foe(), r() < 0.5 ? foe() : (r() < 0.4 ? 'gift' : null), foe(), null]),
      x => { const h = 120 + ((r() * 140) | 0); return [PLAT(x, 0, 180, h), tower(x, h, 1 + (r() < 0.5 ? 1 : 0), mat(), 150, 100, [foe(), foe()])]; },
      x => { const rows = 3 + (r() < k ? 1 : 0); return [pyramid(x, 0, rows, 48, mat()), E(foe(), x, rows * 48)]; },
      x => [wall(x - 50, 0, 3, 2, 50, mat()), TNT(x + 110, 0), E(foe(), x + 50, 100), E('imp', x + 170, 0)],
      x => [SLEIGH(x, 200 + ((r() * 90) | 0), 200, { range: 90 + ((r() * 50) | 0), speed: 0.45 + r() * 0.35, ph: r() * 6 }), E(foe(), x - 40, 0), E(foe(), x + 40, 0)],
      x => [TRI(mat(), x - 80, 0, 160, 110), TRI(mat(), x + 80, 0, 160, 110, -1), B('candy', x, 110, 340, 24), tower(x, 134, 1 + (r() < k ? 1 : 0), mat(), 150, 100, [foe(), foe()])],
    ];
    const n = 2 + (r() < 0.35 + k * 0.5 ? 1 : 0), xs = n === 2 ? [1700, 2250] : [1550, 1950, 2350];
    let usedSleigh = false;
    xs.forEach((x, i) => {
      let pi = (r() * pieces.length) | 0;
      if (pi === 4 && (usedSleigh || world === 0 && d < 5)) pi = 0;
      if (pi === 4) usedSleigh = true;
      items.push(pieces[pi](x + ((r() * 40 - 20) | 0)));
    });
    if (r() < 0.55) items.push(GIFT(xs[0] - 140, 0, 44 + ((r() * 14) | 0)));
    if (r() < 0.3 + k * 0.3) items.push(BUMPER(1100 + ((r() * 300) | 0), 560 + ((r() * 120) | 0), 38 + ((r() * 10) | 0)));
    if (world === 2 && r() < 0.6) opts.wind = (r() < 0.5 ? -1 : 1) * (0.015 + r() * 0.018);
    else if (r() < 0.15) opts.wind = 0.015;
    if ((world === 2 || world === 3) && r() < 0.3) items.push(ICE(xs[xs.length - 1], 520));
    let heroes = ['santa', 'elf', 'reindeer', 'gingerbread', 'nutcracker', 'ornament', 'snowman', 'penguin', 'candycane'];
    const pool = heroes.filter(() => true), out = [];
    const cnt = 4 + n - 2 + (r() < 0.6 ? 1 : 0);
    for (let i = 0; i < cnt; i++) out.push(pool.splice((r() * pool.length) | 0, 1)[0]);
    if (!out.includes('santa') && !out.includes('ornament')) out[out.length - 1] = 'santa';
    if (d === 24) {
      // Christmas Eve: Krampus is back for one last try
      return { world: 3, name: 'Day 24: Christmas Eve', heroes: ['santa', 'ornament', 'candycane', 'snowman', 'reindeer', 'nutcracker', 'penguin', 'elf', 'santa'], width: 3100, advent: 24,
        items: deep(tower(1450, 0, 2, 'ice', 140, 100, ['imp', 'coal']), PLAT(2200, 0, 600, 80), B('candy', 1940, 80, 40, 340), B('candy', 2460, 80, 40, 340), B('candy', 2200, 420, 620, 34),
          E('krampus', 2200, 80), TNT(2030, 80), TNT(2370, 80), BUMPER(1150, 600, 46), GIFT(1600, 0, 52), GIFT(2700, 0, 52)),
        boss: { k: 'krampus', name: 'KRAMPUS RETURNS' }, tip: 'Christmas Eve! Krampus has one last trick...', wind: 0, goal: null };
    }
    return { world, name: `Day ${d}: ${DAY_NAMES[d - 1]}`, heroes: out, items: deep(...items), width: 2900, boss: null, tip: null, wind: opts.wind || 0, goal: null, advent: d };
  }
  for (let d = 1; d <= 24; d++) L.push(genDay(d));
  // slot 48: the custom level being edited, tested or played from a share link
  const CUSTOM = L.length;
  L.push({ world: 0, name: 'My Level', heroes: ['santa', 'elf', 'reindeer'], items: [], width: 2900, boss: null, tip: null, wind: 0, goal: null, custom: true });

  return { list: L, worlds: W, ADVENT0: 24, CUSTOM };
})();
