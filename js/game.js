// Core gameplay: physics world, slingshots, heroes & specials, enemies & bosses, scoring, camera.
const Game = (() => {
  const { Engine, Bodies, Body, Composite, Events, Vector } = Phys;
  const GROUND = 1000, MAXPULL = 150, VMAX = 27, GSTEP = 0.001 * Math.pow(1000 / 60, 2);
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const settings = { music: 0.6, sfx: 0.85, shake: true, aim: false };

  // ---------- definitions ----------
  const HEROES = {
    santa: { name: 'Santa', r: 30, dens: 0.006, rest: 0.25, desc: 'Tap: HO-HO-SLAM straight down with a shockwave' },
    elf: { name: 'Elf', r: 22, dens: 0.004, rest: 0.3, desc: 'Tap: split into three elves' },
    reindeer: { name: 'Reindeer', r: 26, dens: 0.0045, rest: 0.3, desc: 'Tap: turbo dash forward' },
    gingerbread: { name: 'Gingerbread', r: 24, dens: 0.004, rest: 0.65, desc: 'Bouncy. Tap: cookie shrapnel burst' },
    nutcracker: { name: 'Nutcracker', r: 27, dens: 0.007, rest: 0.15, desc: 'Tap: CHOMP through gingerbread & ice' },
    ornament: { name: 'Ornament', r: 28, dens: 0.005, rest: 0.3, desc: 'Tap: KABOOM! (also blows on impact)' },
    snowman: { name: 'Snowman', r: 30, dens: 0.005, rest: 0.2, desc: 'Tap: FREEZE nearby, frozen stuff shatters' },
    penguin: { name: 'Penguin', r: 26, dens: 0.005, rest: 0.2, desc: 'Tap: belly-slide at full speed' },
    candycane: { name: 'Candy Cane', r: 24, dens: 0.0045, rest: 0.3, desc: 'Tap: HOOK back the other way' },
  };
  const ENEMIES = {
    imp: { art: 'imp', r: 30, hp: 40, pts: 5000 },
    jack: { art: 'jack', r: 34, hp: 75, pts: 6000 },
    coal: { art: 'coal', r: 30, hp: 40, pts: 6000, boom: 170 },
    golem: { art: 'golem', r: 38, hp: 170, pts: 9000 },
    yeti: { art: 'yeti', r: 44, hp: 220, pts: 12000 },
    yetiboss: { art: 'yetiboss', r: 92, hp: 1700, pts: 50000, boss: true },
    toyking: { art: 'toyking', r: 86, hp: 2100, pts: 60000, boss: true },
    frostgiant: { art: 'frostgiant', r: 96, hp: 2500, pts: 70000, boss: true },
    krampus: { art: 'krampus', r: 96, hp: 3000, pts: 100000, boss: true },
  };
  const MATS = {
    ice: { hp: 55, dens: 0.0012, fric: 0.35, pts: 500, snd: 'ice' },
    ginger: { hp: 110, dens: 0.0018, fric: 0.7, pts: 800, snd: 'wood' },
    candy: { hp: 260, dens: 0.0028, fric: 0.6, pts: 1200, snd: 'candy' },
    gift: { hp: 30, dens: 0.0009, fric: 0.6, pts: 3000, snd: 'gift' },
    tnt: { hp: 25, dens: 0.0015, fric: 0.6, pts: 2000, snd: 'boom' },
  };
  const CHEERS = ['SANTA-STIC!', 'SLEIGH-TACULAR!', 'SNOW WAY!', 'JOLLY GOOD!', 'MERRY MAYHEM!', 'TINSEL-TASTIC!', 'HO HO HOLY!', 'YULE LOVE IT!'];

  // ---------- state ----------
  let cv, c, W = 1, H = 1, dpr = 1;
  let engine, ents = [], players = [], level = null, levelIdx = 0, mode = 'story';
  let state = 'idle', time = 0, levelTime = 0, acc = 0, hitStop = 0, slowmo = 0;
  let score = 0, combo = { n: 0, t: 0 }, vsScores = [0, 0], turn = 0, lastShooter = 0;
  let cam = { x: 1500, y: 600, zoom: 0.5, levelW: 3000, baseZoom: 0.5, tx: 1500, tzoom: 0.5, focusT: 0, fx: 0, fy: 0 };
  let comboShow = { n: 0, t: 0, bump: 0 };
  let ghosts = [];
  let decals = [], cineK = 0, cineCls = false;
  let endTimer = 0, outcome = null, loseReason = null, bossEnt = null, portalX = 0, bossStartX = 0, cheerCrowd = 0, gaspCrowd = 0, shotKills = 0, aimDots = [];
  let goalHudT = 0, simT = 0, wind = 0, raidWind = 0, raidWindT = 0, windStreaks = [], goal = null, shotsUsed = 0, maxCombo = 0, giftsTotal = 0, goalShown = false;
  let raiders = [], raidTimer = 8, raidCount = 0, getaway = null, fastFwd = false, bossUiT = 0;
  const lastTrail = [[], []];
  let pointerOwner = null, mouseHeroOwner = 0;
  let timers = [];
  const later = (sec, fn) => timers.push({ t: sec, fn });
  function runTimers(dt) { for (const tm of timers) tm.t -= dt; const due = timers.filter(tm => tm.t <= 0); timers = timers.filter(tm => tm.t > 0); due.forEach(tm => tm.fn()); }
  let onEnd = null;

  function init(canvas) {
    cv = canvas; c = cv.getContext('2d', { alpha: false }); // opaque: cheaper compositing and upload
    resize(); addEventListener('resize', resize);
  }
  // Dynamic resolution: if frames run long, render the 2D canvas at a lower internal resolution
  // (post-processing upscales it); creep back up once there is headroom again.
  let resScale = 1, resT = 0, emaDt = 1 / 60, calmT = 0, trial = null, blockT = 0;
  function adaptRes(dt) {
    if (!(dt > 0.002 && dt < 0.049)) return;           // ignore hitches (level loads, tab switches)
    emaDt = emaDt * 0.95 + dt * 0.05; resT += dt; blockT -= dt;
    calmT = emaDt < 1 / 57 ? calmT + dt : 0;
    if (trial && resT > 2) {
      // keep the lower resolution only if it actually bought frame time; otherwise put it back
      if (emaDt > trial.before * 0.88) { resScale = trial.prev; resize(); blockT = 45; }
      trial = null; resT = 0; return;
    }
    if (!trial && blockT <= 0 && resT > 2 && emaDt > 1 / 52 && resScale > 0.7) {
      trial = { prev: resScale, before: emaDt }; resScale = Math.max(0.7, resScale - 0.15); resT = 0; calmT = 0; resize();
    } else if (!trial && resT > 2 && calmT > 8 && resScale < 1) { resScale = Math.min(1, resScale + 0.15); resT = 0; calmT = 0; resize(); }
  }
  function resize() {
    dpr = Math.min(Post.enabled ? 1.5 : 2, devicePixelRatio || 1) * (Post.enabled ? resScale : Math.max(0.75, resScale));
    W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
    if (level) fitCamera(true);
  }

  // ---------- build ----------
  function makeEnt(body, o) { const e = { body, born: time, flash: 0, hitShake: 0, cracks: [], ...o }; body.plugin = { ent: e }; ents.push(e); Composite.add(engine.world, body); return e; }
  function addBlock(it) {
    const m = MATS[it.m] || MATS.ginger, cx = it.x, cy = GROUND - it.y - it.h / 2;
    const b = Bodies.rectangle(cx, cy, it.w, it.h, { density: m.dens, friction: m.fric, frictionStatic: 1.2, restitution: 0.05, angle: it.a || 0, slop: 0.02 });
    const hp = m.hp * Math.max(0.6, Math.sqrt(it.w * it.h / 3000));
    return makeEnt(b, { type: 'block', mat: it.m, hp, maxHp: hp, w: it.w, h: it.h, seed: (it.x * 7.13 + it.y * 3.7) % 1000 });
  }
  function addTri(it) {
    const m = MATS[it.m], bx = it.x - it.w / 2, by = GROUND - it.y;
    const v = it.dir > 0 ? [{ x: bx, y: by }, { x: bx + it.w, y: by }, { x: bx + it.w, y: by - it.h }] : [{ x: bx, y: by }, { x: bx + it.w, y: by }, { x: bx, y: by - it.h }];
    const cx = (v[0].x + v[1].x + v[2].x) / 3, cy = (v[0].y + v[1].y + v[2].y) / 3;
    const b = Bodies.fromVertices(cx, cy, [v], { density: m.dens, friction: m.fric, frictionStatic: 1.2, restitution: 0.05 });
    const hp = m.hp * 1.4;
    return makeEnt(b, { type: 'block', mat: it.m, hp, maxHp: hp, tri: v.map(p => ({ x: p.x - cx, y: p.y - cy })), seed: Math.random() * 1000 });
  }
  function addBall(it) {
    const m = MATS[it.m];
    const b = Bodies.circle(it.x, GROUND - it.y - it.r, it.r, { density: m.dens * 1.5, friction: 0.3, restitution: 0.2 });
    return makeEnt(b, { type: 'block', mat: it.m, ball: true, r: it.r, hp: m.hp * 1.3, maxHp: m.hp * 1.3, seed: Math.random() * 1000 });
  }
  function addEnemy(k, x, ybottom) {
    const d = ENEMIES[k];
    const b = Bodies.circle(x, GROUND - ybottom - d.r, d.r, { density: d.boss ? 0.01 : 0.002, friction: 0.8, frictionStatic: 1, restitution: 0.15, frictionAir: d.boss ? 0.02 : 0.005 });
    if (d.boss) Body.setInertia(b, Infinity);
    const e = makeEnt(b, { type: 'enemy', k, def: d, hp: d.hp, maxHp: d.hp, r: d.r, blinkT: rnd(1, 4), blink: 0, talk: 0, bob: rnd(0, TAU), frozen: 0 });
    if (d.boss) { bossEnt = e; e.nextAct = 0; }
    return e;
  }
  function addGift(it) {
    const b = Bodies.rectangle(it.x, GROUND - it.y - it.s / 2, it.s, it.s, { density: MATS.gift.dens, friction: 0.6, restitution: 0.1 });
    return makeEnt(b, { type: 'block', mat: 'gift', w: it.s, h: it.s, hp: MATS.gift.hp, maxHp: MATS.gift.hp, color: ['gift_red', 'gift_green', 'gift_blue'][Math.abs(Math.round(it.x / 13 + it.y / 7)) % 3] });
  }
  function addTnt(it) {
    const b = Bodies.rectangle(it.x, GROUND - it.y - 25, 50, 50, { density: MATS.tnt.dens, friction: 0.6, restitution: 0.05 });
    return makeEnt(b, { type: 'block', mat: 'tnt', w: 50, h: 50, hp: MATS.tnt.hp, maxHp: MATS.tnt.hp });
  }
  // moving sleigh platform (kinematic: carries whatever stands on it)
  function addSleigh(it) {
    const h = it.h || 34, y0 = GROUND - it.y - h / 2;
    const b = Bodies.rectangle(it.x, y0, it.w, h, { isStatic: true, kinematic: true, friction: 1 });
    return makeEnt(b, { type: 'plat', sleigh: { x0: it.x, y0, range: it.range || 200, speed: it.speed || 0.6, ph: it.ph || 0, axis: it.axis || 'x' }, w: it.w, h, hp: Infinity });
  }
  // peppermint bumper: heroes bounce off it with extra speed
  function addBumper(it) {
    const b = Bodies.circle(it.x, GROUND - it.y - it.r, it.r, { isStatic: true, restitution: 1, friction: 0 });
    return makeEnt(b, { type: 'bumper', r: it.r, hp: Infinity, pulse: 0, spin: Math.random() * TAU });
  }
  // slippery ice sheet on the ground
  function addIcePatch(it) {
    const b = Bodies.rectangle(it.x, GROUND - 5, it.w, 10, { isStatic: true, friction: 0.02 });
    return makeEnt(b, { type: 'plat', ice: true, w: it.w, h: 10, hp: Infinity });
  }
  function addPlat(it) {
    const b = Bodies.rectangle(it.x, GROUND - it.y - it.h / 2, it.w, it.h, { isStatic: true, friction: 0.9 });
    return makeEnt(b, { type: 'plat', w: it.w, h: it.h, hp: Infinity });
  }

  function load(idx, m, opts = {}) {
    Replay.reset();
    levelIdx = idx; mode = m || mode; level = Levels.list[idx];
    if (engine) Engine.free(engine);
    engine = Engine.create({ velocityIterations: 8 });
    engine.gravity.y = 1;
    ents = []; bossEnt = null; portalX = 0; bossStartX = 0; raiders = []; getaway = null; loseReason = null; raidWind = 0; raidWindT = 0; fastFwd = false;
    document.getElementById('boss-bar')?.classList.remove('show', 'danger');
    document.getElementById('btn-ff')?.classList.remove('on');
    if (typeof Post !== 'undefined' && Post.setUrgency) Post.setUrgency(0);
    FX.clear(); pendingRemove = []; timers = []; debris = []; rubble = []; ghosts = [];
    document.getElementById('skip').classList.remove('show');
    const ground = Bodies.rectangle(level.width / 2, GROUND + 250, level.width + 8000, 500, { isStatic: true, friction: 0.9, label: 'ground' });
    ground.plugin = { ent: { type: 'ground', hp: Infinity } }; Composite.add(engine.world, ground);
    for (const it of level.items) {
      if (it.t === 'block') addBlock(it); else if (it.t === 'tri') addTri(it); else if (it.t === 'ball') addBall(it);
      else if (it.t === 'enemy') addEnemy(it.k, it.x, it.y); else if (it.t === 'gift') addGift(it);
      else if (it.t === 'tnt') addTnt(it); else if (it.t === 'plat') addPlat(it);
      else if (it.t === 'sleigh') addSleigh(it); else if (it.t === 'bumper') addBumper(it); else if (it.t === 'icepatch') addIcePatch(it);
    }
    Events.on(engine, 'collisionStart', onCollide);
    const world = Levels.worlds[level.world];
    if (!opts.rebuild || BG.world !== world.id) BG.setWorld(world.id, level.width);
    // players & slingshots
    const coop = mode === 'coop', vs = mode === 'versus';
    players = [];
    const mk = (i, x) => ({ i, sling: { x, y: GROUND - 175 }, queue: level.heroes.slice(), loaded: null, loadT: 0, aim: { a: -0.6, p: 0.75 }, pull: null, aiming: false, kbAim: false, last: null, cooldown: 0, color: i ? '#3fa0ff' : '#ff4a5a', active: true });
    players.push(mk(0, 330));
    if (coop) players.push(mk(1, 150));
    if (vs) { players.push(mk(1, 330)); players[1].sling = players[0].sling; }
    turn = 0; lastShooter = 0; vsScores = [0, 0];
    simT = 0; wind = level.wind || 0; windStreaks = []; shotsUsed = 0; maxCombo = 0; goalShown = false;
    giftsTotal = ents.filter(e => e.mat === 'gift').length; goal = mode === 'versus' ? null : goalFor(idx, level, giftsTotal);
    decals = []; cineK = 0; rockets = [];
    score = 0; combo = { n: 0, t: 0 }; comboShow = { n: 0, t: 0, bump: 0 }; time = 0; levelTime = 0; acc = 0; hitStop = 0; slowmo = 0; endTimer = 0; outcome = null; cheerCrowd = 0; gaspCrowd = 0; shotKills = 0;
    raidCount = 0; raidTimer = level.boss ? 8.0 : rnd(6.5, 9.5);
    lastTrail[0] = []; lastTrail[1] = [];
    for (const p of players) p.loadT = 0.6;
    if (opts.edit) { if (!opts.rebuild) fitCamera(true); { let x0 = 1e9, x1 = -1e9; for (const e of ents) if (e.body && !e.ice) { x0 = Math.min(x0, e.body.bounds.min.x); x1 = Math.max(x1, e.body.bounds.max.x); } if (x1 > x0) Scenery.setClear(x0 - 60, x1 + 60); } state = 'edit'; UI.hud(false); return; }
    if (level.boss && bossEnt) {
      bossStartX = bossEnt.body.position.x;
      portalX = level.width - 135;
      bossEnt.marchPause = 2.2; bossEnt.staggerT = 0; bossEnt.staggerAcc = 0; bossEnt.surgeT = 0; bossEnt.warned = false;
      UI.boss(1, level.boss.name, 0, '🏃 ESCAPING TO PORTAL');
    }
    fitCamera(true);
    { let x0 = 1e9, x1 = -1e9; for (const e of ents) if (e.type !== 'hero' && e.body) { x0 = Math.min(x0, e.body.bounds.min.x); x1 = Math.max(x1, e.body.bounds.max.x); } if (level.boss) x1 = Math.max(x1, portalX + 90); Scenery.setClear(x0 - 60, x1 + 60); fortX0 = x0; fortX1 = x1; camIntro = 1.3; punch = null; watchT = 9; cam.ty = null; }
    state = 'play';
    Snd.music(baseMusicForLevel());
    if (level.boss) { later(0.7, () => { if (state === 'play' && bossEnt) { Snd.play('roar', { vol: Snd.voice(level.boss.k + '_intro', { prio: 3, minGap: 0, delay: 0.25 }) ? 0.5 : 1 }); FX.addShake(18); bossEnt.talkUntil = time + 4; FX.banner(level.boss.name, { size: 80, color: '#ff6a6a', dur: 2.2, sub: 'STOP THE PORTAL ESCAPE!' }); bossEnt.talk = 4; } }); }
    else if (level.tip) later(0.9, () => state === 'play' && UI.toast(level.tip, 4200));
    if (!level.boss && ents.some(e => e.type === 'enemy' && e.def.art === 'imp') && Math.random() < 0.6) later(1.8, () => state === 'play' && Snd.voice('imp_laugh', { prio: 0, minGap: 20 }));
    UI.hud(true); UI.updateHud();
    if (mode !== 'versus') later(0.35, () => state === 'play' && UI.introCard(idx));
  }

  function baseMusicForLevel() {
    if (!level) return 'title';
    if (level.boss) return level.boss.k === 'krampus' ? 'krampus' : level.boss.k === 'toyking' ? 'workshop2' : 'boss';
    const base = BG.WORLDS[Levels.worlds[level.world].id].music;
    return (levelIdx % 2 === 1 && Assets.audioBuf['m_' + base + '2']) ? base + '2' : base;
  }

  function fitCamera(snap) {
    let top = GROUND - 700;
    for (const e of ents) if (e.body.bounds.min.y < top) top = e.body.bounds.min.y;
    let maxX = 0; for (const e of ents) maxX = Math.max(maxX, e.body.bounds.max.x);
    if (level && level.boss) maxX = Math.max(maxX, level.width - 60);
    const reqH = (GROUND - top) + 260, reqW = Math.min(level.width, maxX + 260);
    const z = Math.min(W / reqW, (H * 0.92) / reqH);
    cam.baseZoom = z; cam.levelW = level.width;
    cam.levelW = reqW + 40;
    if (snap) { cam.zoom = z; cam.x = (reqW + 40) / 2; }
  }
  const toScreen = (x, y) => ({ x: (x - cam.x) * cam.zoom + W / 2, y: (y - cam.y) * cam.zoom + H / 2 });
  const toWorld = (x, y) => ({ x: (x - W / 2) / cam.zoom + cam.x, y: (y - H / 2) / cam.zoom + cam.y });

  // ---------- damage ----------
  function entOf(b) { return (b.parent || b).plugin?.ent; }
  // ---------- bonus goals ----------
  function goalFor(idx, L, gifts) {
    if (L.goal) return { ...L.goal };
    if (L.custom) return null;
    const n = L.heroes.length, w = L.world;
    if (L.boss) return { k: 'heroes', n: Math.max(2, n - 2) };
    switch (idx % 4) {
      case 0: return gifts ? { k: 'gifts' } : { k: 'heroes', n: Math.max(1, Math.ceil(n * 0.5)) };
      case 1: return { k: 'heroes', n: Math.max(1, n - 2) };
      case 2: return { k: 'combo', n: 6 + w * 2 };
      default: return { k: 'time', s: 28 + w * 6 };
    }
  }
  function goalText(g) {
    if (!g) return '';
    return g.k === 'gifts' ? 'Pop every present' : g.k === 'heroes' ? `Win using ${g.n} hero${g.n > 1 ? 'es' : ''} or fewer` : g.k === 'combo' ? `Hit a ×${g.n} combo` : `Clear it in under ${g.s}s`;
  }
  function giftsLeft() { return ents.filter(e => e.mat === 'gift' && !e.removed && !e.dead).length; }
  function goalProgress(g) {
    if (!g) return '';
    return g.k === 'gifts' ? `${giftsTotal - giftsLeft()}/${giftsTotal}` : g.k === 'heroes' ? `${shotsUsed}/${g.n}` : g.k === 'combo' ? `best ×${maxCombo}` : `${Math.floor(levelTime)}s`;
  }
  function goalDone(g) {
    if (!g) return false;
    return g.k === 'gifts' ? giftsLeft() === 0 : g.k === 'heroes' ? shotsUsed <= g.n : g.k === 'combo' ? maxCombo >= g.n : levelTime <= g.s;
  }
  function goalLive(g) { // can it still be achieved?
    if (!g) return false;
    return g.k === 'heroes' ? shotsUsed <= g.n : g.k === 'time' ? levelTime <= g.s : true;
  }
  function updateGoalHud() {
    const el = document.getElementById('goal'); if (!el) return;
    if (!goal || state !== 'play') { el.classList.remove('show'); return; }
    el.classList.add('show');
    const live = goalLive(goal), done = goal.k === 'gifts' || goal.k === 'combo' ? goalDone(goal) : false;
    el.classList.toggle('done', done); el.classList.toggle('lost', !live);
    el.innerHTML = `<b>🎁 BONUS</b> ${goalText(goal)} <i>${done ? '✓' : live ? goalProgress(goal) : '✗'}</i>`;
    if (done && !goalShown) { goalShown = true; Snd.play('jingle', { vol: 0.6 }); FX.popup(cam.x, cam.y - 160 / cam.zoom, 'BONUS GOAL!', { color: '#ffd84a', size: 54, dur: 1.6 }); }
  }

  function onCollide(ev) {
    if (levelTime < 1.4) return; // let stacks settle
    for (const p of ev.pairs) {
      const A = entOf(p.bodyA), B = entOf(p.bodyB); if (!A || !B) continue;
      if ((A.type === 'bumper' && B.type !== 'bumper') || (B.type === 'bumper' && A.type !== 'bumper')) {
        const bump = A.type === 'bumper' ? A : B, o = bump === A ? B : A;
        if (o.body && !o.body.isStatic) {
          const d = Vector.normalise(Vector.sub(o.body.position, bump.body.position)), sp = Math.max(Vector.magnitude(o.body.velocity) * 1.2, o.type === 'hero' ? 17 : 9);
          Body.setVelocity(o.body, Vector.mult(d, sp)); bump.pulse = 1;
          Snd.play('candy', { vol: 0.9, rate: 1.3 }); FX.ring && FX.ring(bump.body.position.x, bump.body.position.y, bump.r * 1.6, '#ff5a6a');
          if (o.type === 'hero') { Meta.ev('bounce'); addScore(250, { x: bump.body.position.x, y: bump.body.position.y - bump.r }, '#ff8a9a'); Input.rumbleAll(0.3, 80); }
        }
        continue;
      }
      const a = p.bodyA.parent || p.bodyA, b = p.bodyB.parent || p.bodyB;
      const rv = Vector.magnitude(Vector.sub(a.velocity, b.velocity));
      if (rv < 1.6) continue;
      hit(A, B, rv, a, b); hit(B, A, rv, b, a);
      // impact sounds/fx
      if (rv > 4) {
        const pt = p.collision.supports[0] || a.position;
        const pan = clamp((pt.x - cam.x) * cam.zoom / (W / 2), -1, 1);
        if (A.type === 'hero' || B.type === 'hero') {
          const hero = A.type === 'hero' ? A : B;
          if (!hero.firstHit) { hero.firstHit = true; camImpact(hero.body.position.x, hero.body.position.y); }
          Snd.play('thud', { vol: Math.min(1, rv / 18), pan, minGap: 0.06 });
          const indoorHit = BG.WORLDS[BG.world]?.indoors;
          FX.burst(pt.x, pt.y, indoorHit ? 'crumb' : 'snow', Math.min(14, rv | 0), { max: rv * 0.4, colors: indoorHit ? ['#ffd99a', '#d99b52', '#fff3d0'] : undefined, color: '#fff' });
          if (rv > 12) {
            FX.addShake(rv * 0.35); Input.rumble(hero.owner ?? 0, Math.min(1, rv / 25), 100);
            // heavy hit: radial punch blur, a brief lens kick and a puff of dust at the contact point
            const sp = toScreen(pt.x, pt.y); Post.zoomBlur(sp.x, sp.y, Math.min(0.7, (rv - 12) / 14)); Post.kick(Math.min(0.3, rv / 60));
            FX.burst(pt.x, pt.y, 'smoke', 4, { color: indoorHit ? '#e8c9a0' : '#eef4ff', max: 2.5, g: -0.02, lmin: 0.7, lmax: 1.3, smin: 12, smax: 22 });
            if (pt.y > GROUND - 30) { addDecal(pt.x, GROUND, Math.min(70, 20 + rv * 2.2), 'dent'); FX.burst(pt.x, GROUND - 4, indoorHit ? 'crumb' : 'snow', 10, { max: rv * 0.5, up: rv * 0.35, colors: indoorHit ? ['#ffd99a', '#d99b52'] : undefined, color: '#fff' }); }
          }
          if (hero.k === 'santa' && hero.slam && !hero.slammed) { hero.slammed = true; shockwave(hero.body.position.x, hero.body.position.y, 220, 230); }
          if (hero.k === 'ornament' && !hero.exploded && rv > 7) { hero.exploded = true; later(0.04, () => detonate(hero, 230, 260)); }
        } else if (rv > 6) {
          const m = (A.mat || B.mat); if (m && MATS[m] && Math.random() < 0.6) Snd.play(MATS[m].snd === 'boom' ? 'wood' : MATS[m].snd, { vol: Math.min(0.6, rv / 20), pan, minGap: 0.08 });
        }
      }
    }
  }
  function hit(T, S, rv, tb, sb) {
    if (T.type !== 'block' && T.type !== 'enemy') return;
    if (T.dead) return;
    const sm = sb.isStatic ? 14 : Math.min(30, sb.mass);
    let dmg = (rv - 1.6) * Math.sqrt(sm) * 4.2;
    if (S.type === 'hero') {
      dmg *= 1.6;
      if (S.k === 'nutcracker' && (T.mat === 'ginger')) dmg *= 3;
      if (S.k === 'santa' && S.slam) dmg *= 1.8;
      if (S.k === 'penguin' && T.mat === 'ice') dmg *= 2;
      if (S.k === 'nutcracker' && S.chomp && (T.mat === 'ginger' || T.mat === 'ice' || T.mat === 'gift')) { T.pierced = true; dmg = 9999; S.pierceVel = S.pierceVel || { ...S.body.velocity }; }
    }
    if (T.frozen > 0) dmg *= 2.5;
    if (T.type === 'enemy' && T.def.boss) dmg *= S.type === 'hero' ? 1.2 : 0.6;
    damage(T, dmg);
  }
  function bossEscFrac(e) {
    if (!e || !portalX) return 0;
    return clamp((e.body.position.x - bossStartX) / Math.max(200, portalX - 62 - bossStartX), 0, 1);
  }
  function bossEscLabel(e, frac) {
    if (!e) return '';
    return e.staggerT > 0 ? '⬅ STAGGERED!' : e.frozen > 0 ? '❄️ FROZEN!' : frac > 0.66 ? '⚠️ NEARING PORTAL!' : '🏃 ESCAPING TO PORTAL';
  }
  function damage(T, dmg, src) {
    if (T.dead || dmg <= 0 || !isFinite(T.hp)) return;
    const before = T.hp;
    T.hp -= dmg; T.flash = 1; T.hitShake = Math.min(1, dmg / 60);
    const pts = Math.round(Math.min(before, dmg) / 10) * 10;
    if (pts >= 10) addScore(pts, null);
    if (T.type === 'enemy') {
      T.talk = 0.6;
      if (T.def.boss) {
        if (T.hp > 0) {
          T.staggerAcc = (T.staggerAcc || 0) + dmg;
          if (dmg >= 60 || T.staggerAcc >= 130) {
            T.staggerAcc = 0; T.staggerT = Math.max(T.staggerT || 0, 2.3); T.surgeT = 0;
            const push = clamp(dmg * 0.42, 34, 115);
            const nx = Math.max(1520, T.body.position.x - push);
            Body.setPosition(T.body, { x: nx, y: T.body.position.y - 5 });
            Body.setVelocity(T.body, { x: -3.2, y: -2.6 });
            FX.popup(nx, T.body.position.y - T.r - 58, '⬅ STAGGERED!', { color: '#7af0ff', size: 34, dur: 1.1 });
          }
        }
        const ef = bossEscFrac(T);
        UI.boss(T.hp / T.maxHp, level.boss.name, ef, bossEscLabel(T, ef));
        if (dmg > 60) {
          const hurtKey = { krampus: 'krampus_hurt', toyking: 'toyking_hurt', frostgiant: 'frostgiant_hurt', yetiboss: 'yetiboss_hurt' }[level.boss.k];
          if (hurtKey && T.hp > 0) Snd.voice(hurtKey, { prio: 2, minGap: 7 });
          FX.popup(T.body.position.x, T.body.position.y - T.r - 20, '-' + Math.round(dmg), { color: '#ff8a8a', size: 40 });
          Snd.play('roar', { vol: 0.35, rate: 1.3, minGap: 0.6 });
        }
      }
    }
    // cracks
    if (T.type === 'block' && T.hp > 0 && T.hp / T.maxHp < 0.75 && T.cracks.length < 4) {
      const n = Math.ceil((1 - T.hp / T.maxHp) * 4); while (T.cracks.length < n) T.cracks.push(makeCrack(T));
    }
    if (T.hp <= 0) kill(T);
  }
  function makeCrack(T) {
    const w = T.w || (T.r || 40) * 2, h = T.h || (T.r || 40) * 2; const pts = []; let x = rnd(-w / 3, w / 3), y = rnd(-h / 3, h / 3);
    for (let i = 0; i < 5; i++) { pts.push([x, y]); x += rnd(-w / 4, w / 4); y += rnd(-h / 4, h / 4); x = clamp(x, -w / 2, w / 2); y = clamp(y, -h / 2, h / 2); }
    return pts;
  }
  function kill(T) {
    if (T.dead) return; T.dead = true;
    const p = T.body.position, pan = clamp((p.x - cam.x) * cam.zoom / (W / 2), -1, 1);
    combo.n++; combo.t = 1.3; maxCombo = Math.max(maxCombo, combo.n); if (combo.n >= 10) Meta.ev('combo', combo.n);
    const mult = 1 + (combo.n - 1) * 0.25;
    if (T.type === 'enemy') {
      const pts = Math.round(T.def.pts * mult / 10) * 10;
      addScore(pts, p, '#ffd84a');
      Snd.play('pop', { pan, vol: 1 }); Snd.play('jingle', { pan, vol: 0.4 });
      FX.burst(p.x, p.y, 'smoke', 10, { color: '#efe6ff', max: 3, g: 0, smin: 10, smax: 22 });
      FX.burst(p.x, p.y, 'star', 10, { colors: FX.PALETTE.gold, max: 10, up: 3, smin: 6, smax: 14 });
      FX.burst(p.x, p.y, 'confetti', 24, { colors: FX.PALETTE.confetti, max: 10, up: 5, lmax: 2.2, g: 0.2 });
      FX.ring(p.x, p.y, T.r * 3, '#fff', 12, 0.4);
      ghosts.push({ k: T.def.art, x: p.x, y: p.y, r: T.r, t: 0, vx: rnd(-1.5, 1.5), spin: rnd(-6, 6), rot0: rnd(0, TAU) });
      FX.light(p.x, p.y, T.r * 5, 'rgba(255,232,170,A)', 0.28);
      if (T.def.art === 'imp' && Math.random() < 0.3) Snd.voice('imp_hurt', { prio: 0, minGap: 6 });
      Meta.ev('kill'); shotKills++; cheerCrowd = 1.8; gaspCrowd = 0; Scenery.react(p.x, p.y, T.def.boss ? 1.4 : 0.35);
      if (getaway && getaway.ent === T) {
        addScore(5000, { x: getaway.x, y: getaway.y }, '#7dff9a');
        FX.popup(getaway.x, getaway.y - 36, '🎈 GETAWAY FOILED! +5,000', { color: '#7dff9a', size: 34, dur: 1.3 });
        FX.explode(getaway.x, getaway.y, 100);
        getaway = null;
        if (Post.setUrgency && !bossEnt) Post.setUrgency(0);
      }
      hitStop = Math.max(hitStop, 0.05);
      if (T.def.boom) later(0.06, () => detonate(T, T.def.boom, 160));
      if (T.def.boss) { bossDefeated(T); }
      else if (enemiesLeft() === 0) { slowmo = 1.4; cam.focus = { x: p.x, y: p.y }; cam.focusT = 1.6; }
    } else {
      const m = MATS[T.mat]; Meta.ev(T.mat === 'gift' ? 'gift' : 'block');
      const pts = Math.round(m.pts * mult / 10) * 10;
      addScore(pts, (combo.n <= 2 || T.mat === 'gift' || combo.n % 4 === 0) ? p : null, T.mat === 'gift' ? '#7dff9a' : '#fff');
      Snd.play(m.snd, { pan, vol: 0.8 });
      FX.breakFx(p.x, p.y, T.mat, Math.sqrt(((T.w || 60) * (T.h || 60)) / 3000));
      spawnDebris(T);
      if (T.mat === 'gift') { Snd.play('jingle', { pan, vol: 0.5 }); cheerCrowd = 1; }
      if (T.mat === 'tnt') later(0.03, () => detonate(T, 240, 300));
    }
    if (combo.n >= 3) {
      comboShow = { n: combo.n, t: 1.6, bump: 1 };
      Snd.play('combo', { n: combo.n, rate: Math.pow(2, Math.min(combo.n - 3, 12) / 12), vol: 0.7, minGap: 0.05 });
      if (combo.n >= 4 && Scenery.comboSurge) Scenery.comboSurge(combo.n);
    }
    if (combo.n === 6 || combo.n === 10 || combo.n === 15) {
      const cheerTxt = combo.n === 6 ? 'TINSEL-TASTIC!' : combo.n === 10 ? 'SLEIGH-TACULAR!' : CHEERS[(Math.random() * CHEERS.length) | 0];
      FX.banner(cheerTxt, { size: 96 }); Snd.play('cheer', { vol: 0.8 });
      Snd.voice(combo.n === 6 ? 'combo1' : 'combo2', { prio: 2, minGap: 3 });
      if (BG.celebrate) BG.celebrate(combo.n >= 10 ? 1.35 : 0.85);
      Input.rumbleAll(0.6, 220);
    }
    removeEnt(T);
  }
  let pendingRemove = [];
  // Physical debris: broken blocks shed real chunks that tumble, bounce off the ground and fade.
  // They live in their own collision group (ground + each other) so they never knock forts over.
  const DEBRIS_COL = { ice: ['#dff6ff', '#9fd8f2'], ginger: ['#d98a45', '#a2561e'], candy: ['#ffffff', '#d6293a'], gift: ['#d6293a', '#ffc93c'], tnt: ['#b8202e', '#5a0a10'] };
  let debris = [];
  function spawnDebris(T) {
    if (debris.length > 140) return;
    const p = T.body.position, v = T.body.velocity, w = T.w || (T.r || 30) * 2, h = T.h || (T.r || 30) * 2;
    const n = Math.max(3, Math.min(7, Math.round(Math.sqrt(w * h) / 22)));
    const cols = DEBRIS_COL[T.mat] || DEBRIS_COL.ginger;
    for (let i = 0; i < n; i++) {
      const s = rnd(8, Math.min(26, Math.max(w, h) / 3));
      const b = Bodies.rectangle(p.x + rnd(-w / 3, w / 3), p.y + rnd(-h / 3, h / 3), s, s * rnd(0.5, 1), { density: 0.002, friction: 0.5, restitution: 0.35, debris: true, angle: rnd(0, TAU) });
      Composite.add(engine.world, b);
      b.plugin = { ent: { type: 'debris' } };
      Body.setVelocity(b, { x: v.x * 0.6 + rnd(-5, 5), y: v.y * 0.6 + rnd(-8, 1) });
      Body.setAngularVelocity(b, rnd(-0.3, 0.3));
      debris.push({ b, w: s, life: rnd(2.2, 3.4), t: 0, col: cols[i % cols.length], mat: T.mat });
    }
  }
  let rubble = [];
  function updateDebris(dt) {
    for (const d of debris) {
      d.t += dt; if (!d.b) continue;
      // a chunk resting on the floor when its time is up becomes static rubble (no physics cost) instead of vanishing
      if (d.t > d.life - 0.6 && !d.rest) {
        const b = d.b, sp = Math.hypot(b.velocity.x, b.velocity.y);
        if (sp < 1.2 && b.position.y > GROUND - 40) {
          rubble.push({ x: b.position.x, y: b.position.y, a: b.angle, w: b.shape.w, h: b.shape.h, col: d.col, mat: d.mat, t: 0 });
          if (rubble.length > 160) rubble.shift();
          Composite.remove(engine.world, b); d.b = null; continue;
        }
        d.rest = true;
      }
      if (d.t > d.life) { Composite.remove(engine.world, d.b); d.b = null; }
    }
    debris = debris.filter(d => d.b);
  }
  function drawRubble() {
    for (const r of rubble) {
      r.t += 1 / 60;
      const k = r.t > 40 ? Math.max(0, 1 - (r.t - 40) / 4) : 1; if (k <= 0) continue;
      c.save(); c.translate(r.x, r.y); c.rotate(r.a); c.globalAlpha = k;
      const hw = r.w / 2, hh = r.h / 2;
      c.fillStyle = r.col; c.beginPath();
      if (r.mat === 'ice') { c.moveTo(-hw, hh); c.lineTo(-r.w * 0.15, -hh); c.lineTo(hw, -r.h * 0.1); c.lineTo(r.w * 0.35, hh); }
      else c.rect(-hw, -hh, r.w, r.h);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(-hw, hh * 0.3, r.w, hh * 0.7);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-hw, -hh, r.w, Math.min(3, r.h * 0.25));
      c.restore();
    }
    if (rubble.length && rubble[0].t > 44) rubble = rubble.filter(r => r.t <= 44);
  }
  // mirror-like floors (the frozen lake) reflect whatever stands near the ground
  const REFLECT = { forest: 0.34 };
  function drawReflections() {
    const ra = REFLECT[BG.world]; if (!ra) return;
    const R = 110;
    c.save();
    c.beginPath(); c.rect(cam.x - 1e4, GROUND + 1, 2e4, R); c.clip();
    c.translate(0, 2 * GROUND + 2); c.scale(1, -1);
    c.globalAlpha = ra;
    for (const e of ents) if (e.type === 'block' && !e.removed && e.body.bounds.max.y > GROUND - R) drawBlock(e);
    for (const e of ents) if (e.type === 'enemy' && !e.dead && !e.removed && e.body.bounds.max.y > GROUND - R) Art.draw(c, e.def.art, e.body.position.x, e.body.position.y, e.r, { t: time });
    for (const e of ents) if (e.type === 'hero' && !e.removed && e.body.bounds.max.y > GROUND - R) Art.draw(c, e.k, e.body.position.x, e.body.position.y, e.r, { t: time });
    c.restore();
    // the reflection dissolves with depth into the frosted ice
    c.save();
    const g = c.createLinearGradient(0, GROUND, 0, GROUND + R);
    g.addColorStop(0, 'rgba(214,236,250,0.05)'); g.addColorStop(0.6, 'rgba(214,236,250,0.55)'); g.addColorStop(1, 'rgba(214,236,250,0.85)');
    c.globalAlpha = 0.9; c.fillStyle = g; c.fillRect(cam.x - 1e4, GROUND + 1, 2e4, R);
    c.restore();
  }
  function drawDebris() {
    for (const d of debris) {
      const p = d.b.position, a = d.b.angle, k = Math.min(1, (d.life - d.t) / 0.6);
      const bb = d.b.shape;
      if (p.y > GROUND - 36) {
        const sk = Math.max(0, 1 - (GROUND - p.y) / 36) * k * 0.22;
        c.fillStyle = `rgba(10,18,38,${sk.toFixed(3)})`;
        c.beginPath(); c.ellipse(p.x, GROUND + 1, bb.w * 0.55, 3.5, 0, 0, TAU); c.fill();
      }
      c.save(); c.translate(p.x, p.y); c.rotate(a); c.globalAlpha = k;
      if (d.mat === 'ice') {
        c.globalAlpha = k * 0.88;
        const g = c.createLinearGradient(-bb.w / 2, -bb.h / 2, bb.w / 2, bb.h / 2);
        g.addColorStop(0, '#f0fcff'); g.addColorStop(1, '#7fc8eb');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(-bb.w / 2, bb.h / 2); c.lineTo(-bb.w * 0.15, -bb.h / 2); c.lineTo(bb.w / 2, -bb.h * 0.1); c.lineTo(bb.w * 0.35, bb.h / 2); c.closePath();
        c.fill(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.8; c.stroke();
      } else {
        const tim = texImg(d.mat === 'candy' ? 'tex_candy' : d.mat === 'ginger' ? 'tex_ginger' : null);
        c.beginPath(); c.roundRect(-bb.w / 2, -bb.h / 2, bb.w, bb.h, 3);
        if (tim) { c.save(); c.clip(); texTiles(tim, 0.38, 0, 0, -bb.w / 2, -bb.h / 2, bb.w / 2, bb.h / 2); c.restore(); }
        else { c.fillStyle = d.col; c.fill(); }
        c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-bb.w / 2, bb.h / 4, bb.w, bb.h / 4);
      }
      c.restore();
    }
  }
  function removeEnt(T) { if (T.removed) return; T.removed = true; pendingRemove.push(T.body); }
  function flushRemove() { for (const b of pendingRemove) Composite.remove(engine.world, b); pendingRemove = []; }
  function enemiesLeft() { return ents.filter(e => e.type === 'enemy' && !e.dead).length; }
  function addScore(pts, p, color) {
    if (mode === 'versus') vsScores[lastShooter] += pts; else score += pts;
    if (p) FX.popup(p.x, p.y - 30, pts.toLocaleString(), { color: color || '#fff', size: pts >= 5000 ? 44 : 30 });
    if (p && Replay.recording) { const s = toScreen(p.x, p.y); Replay.hit(s.x / W, s.y / H); }
    UI.updateHud(true);
  }
  // ---- victory celebration: fireworks over the fort outdoors, confetti cannons from the rafters indoors ----
  const FW_COLS = [['#ff3b3b', '#ff8a5a'], ['#ffc21a', '#ff8a1a'], ['#2ee0ff', '#4a8cff'], ['#6dff4a', '#1fd38a'], ['#ff4ae0', '#a24aff']];
  let rockets = [];
  function celebrate() {
    if (mode === 'versus') return;
    const n = level.boss ? 9 : 5, indoor = !!BG.WORLDS[BG.world]?.indoors;
    for (let i = 0; i < n; i++) rockets.push({ wait: 0.05 + i * (level.boss ? 0.2 : 0.24) + Math.random() * 0.1, fire: () => {
      const vw = W / cam.zoom, vh = H / cam.zoom, x = cam.x + (Math.random() - 0.5) * vw * 0.75;
      const cols = FW_COLS[(Math.random() * FW_COLS.length) | 0];
      if (indoor) { FX.burst(x, cam.y - vh * 0.48, 'confetti', 36, { colors: FX.PALETTE.confetti, angle: Math.PI / 2, spread: 0.9, min: 3, max: 9, lmax: 2.6, g: 0.12 }); return; }
      const ty = cam.y - vh * (0.18 + Math.random() * 0.22), dist = Math.max(200, GROUND - ty);
      rockets.push({ x, y: GROUND, vx: (Math.random() - 0.5) * 1.5, vy: -Math.sqrt(2 * 0.3 * dist), cols, hk: 0.22 + Math.random() * 0.2 });
    } });
  }
  function updateRockets() {
    for (const r of rockets.slice()) {
      if (r.fire) { r.wait -= 1 / 60; if (r.wait <= 0) { r.done = true; r.fire(); } continue; }
      r.x += r.vx; r.y += r.vy; r.vy += 0.3;
      FX.burst(r.x, r.y, 'spark', 1, { colors: ['#ffe9b0', '#fff'], max: 1.2, lmin: 0.25, lmax: 0.45, g: 0.04, smin: 3, smax: 5 });
      // burst in the upper part of whatever the camera shows right now (it keeps moving during the finale)
      if (r.vy > -0.6 || r.y < cam.y - H / 2 / cam.zoom * (1 - r.hk * 2) + 40) {
        r.done = true;
        FX.burst(r.x, r.y, 'spark', 56, { colors: r.cols, min: 6, max: 13, g: 0.07, drag: 0.955, lmin: 1.0, lmax: 1.8, smin: 4, smax: 7 });
        FX.burst(r.x, r.y, 'star', 10, { colors: r.cols, min: 2, max: 6, g: 0.05, lmin: 1.2, lmax: 2, smin: 5, smax: 9 });
        FX.burst(r.x, r.y, 'glow', 1, { color: r.cols[0], max: 0.2, g: 0, smin: 26, smax: 34, lmin: 0.25, lmax: 0.35 });
        const m = r.cols[0].match(/#(..)(..)(..)/); FX.light(r.x, r.y, 140, `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},A)`, 0.7);
        FX.ring(r.x, r.y, 120, r.cols[0], 2.5, 0.45);
      }
    }
    rockets = rockets.filter(r => !r.done);
  }
  function addDecal(x, y, r, kind) {
    const h = Math.max(0, GROUND - y), reach = r * 2.4;
    if (h > reach) return;                                  // only blasts reasonably close to the ground leave a mark
    decals.push({ x, r: r * (0.4 + 0.6 * (1 - h / reach)), kind, t: 0, seed: Math.random() * 99 });
    if (decals.length > 24) decals.shift();
  }
  function detonate(src, r, power) {
    const p = src.body.position;
    addDecal(p.x, p.y, r * 0.7, 'scorch');
    FX.explode(p.x, p.y, r); Scenery.react(p.x, p.y, Math.min(1.6, r / 200)); Snd.play('boom', { vol: 1, pan: clamp((p.x - cam.x) * cam.zoom / (W / 2), -1, 1) });
    Input.rumbleAll(0.9, 300); hitStop = Math.max(hitStop, 0.07);
    if (src.type === 'hero') { removeEnt(src); src.done = true; src.dead = true; }
    for (const e of ents) {
      if (e.removed || e === src || e.type === 'plat') continue;
      const d = Vector.sub(e.body.position, p), dist = Vector.magnitude(d);
      if (dist > r) continue;
      const k = 1 - dist / r, dir = Vector.normalise(dist < 1 ? { x: 0, y: -1 } : d);
      if (!e.body.isStatic) Body.setVelocity(e.body, Vector.add(e.body.velocity, Vector.mult(dir, k * 16 * (e.type === 'enemy' && e.def.boss ? 0.1 : 1))));
      if (e.type !== 'hero') damage(e, power * k * (e.frozen > 0 ? 2 : 1));
    }
    damageRaidersInRadius(p.x, p.y, r + 40);
  }
  function shockwave(x, y, r, power) {
    FX.ring(x, y, r, '#ffffff', 30, 0.5); FX.ring(x, y, r * 0.6, '#ffd84a', 18, 0.6);
    FX.burst(x, y, 'snow', 40, { max: 14, up: 3, smin: 5, smax: 12 }); FX.addShake(20); Snd.play('boom', { vol: 0.7, rate: 0.7 }); Snd.play('hoho', { vol: 0.9 });
    for (const e of ents) {
      if (e.removed || e.type === 'plat' || e.type === 'hero') continue;
      const d = Vector.sub(e.body.position, { x, y }), dist = Vector.magnitude(d); if (dist > r) continue;
      const k = 1 - dist / r; Body.setVelocity(e.body, Vector.add(e.body.velocity, { x: Math.sign(d.x) * k * 10, y: -k * 9 }));
      damage(e, power * k);
    }
    damageRaidersInRadius(x, y, r + 30);
  }

  // ---------- heroes ----------
  function spawnHero(k, x, y, owner, vel) {
    const d = HEROES[k];
    const b = Bodies.circle(x, y, d.r, { density: d.dens, restitution: d.rest, friction: k === 'penguin' ? 0.05 : 0.6, frictionAir: 0 });
    const e = makeEnt(b, { type: 'hero', k, r: d.r, owner, flight: 0, still: 0, used: false, trail: [] });
    if (vel) Body.setVelocity(b, vel);
    return e;
  }
  function launch(p) {
    if (!p.loaded || !p.pull) return;
    const pull = p.pull, mag = Vector.magnitude(pull);
    if (mag < 22) { p.pull = null; return; }
    const v = Vector.mult(pull, -VMAX / MAXPULL);
    const a = anchor(p);
    const h = spawnHero(p.loaded, a.x, a.y, p.i, v);
    h.squash = 1;
    const quick = levelTime - (p.loadedAt || 0) <= 5.5;
    p.prevPull = { x: pull.x, y: pull.y };
    p.last = h; p.loaded = null; p.pull = null; p.aiming = false; p.cooldown = mode === 'coop' ? 1.6 : 0;
    lastShooter = p.i; combo.n = 0; shotKills = 0; shotsUsed++; Meta.ev('launch'); Meta.launchBurst(a.x, a.y, v);
    if (mode !== 'edit' && !Replay.recording) Replay.shotStart({ score: totalScore(), level: (level.custom ? '' : level.advent ? 'Advent ' : (level.world + 1) + '-' + (levelIdx % 6 + 1) + ' ') + (level.name || '') });
    lastTrail[p.i] = [];
    if (quick) {
      addScore(1500, null);
      FX.popup(a.x + 20, a.y - 72, '⚡ QUICK SLING +1,500', { color: '#ffe26a', size: 28, dur: 0.95 });
      FX.burst(a.x, a.y, 'star', 7, { colors: FX.PALETTE.gold, max: 7 });
    }
    Snd.play('launch', { vol: 0.9 }); Snd.play('whoosh', { vol: 0.5 });
    if (!(Math.random() < 0.85 && Snd.voice([h.k, h.k + '_2'], { prio: 1, minGap: 5.5, group: 'hero_launch', delay: 0.05 })) && h.k === 'santa') later(0.15, () => Snd.play('hoho', { vol: 0.7 }));
    Input.rumble(p.i, 0.4, 90);
    FX.burst(a.x, a.y, 'snow', 12, { max: 6 });
    // release punch: a burst of sparks along the shot, a little shake and the band snapping back
    const pk = mag / MAXPULL, ang = Math.atan2(v.y, v.x);
    FX.burst(a.x, a.y, 'spark', Math.round(6 + pk * 10), { colors: FX.PALETTE.gold, angle: ang, spread: 0.45, min: 6, max: 16 * pk + 6, lmax: 0.35, g: 0.05 });
    FX.ring(a.x, a.y, 50 + pk * 40, '#fff6c8', 8, 0.28);
    FX.addShake(3 + pk * 5); Post.kick(0.08 + pk * 0.12);
    p.twang = 1;
    UI.updateHud();
  }
  function ability(h) {
    if (!h || h.used || h.dead || h.removed || h.done) return false;
    if (h.firstHit && h.k !== 'penguin') return false;
    h.used = true; h.usedAt = h.flight;
    const b = h.body, p = b.position, v = b.velocity;
    Snd.play('ability', { vol: 0.8 }); FX.ring(p.x, p.y, 90, '#fff6c8', 10, 0.35); FX.burst(p.x, p.y, 'spark', 16, { colors: FX.PALETTE.gold, max: 8 });
    const abVoice = { santa: 'santa_slam', elf: 'elf_split', reindeer: 'reindeer_dash', gingerbread: 'gingerbread_burst', nutcracker: 'nutcracker_chomp', ornament: 'ornament_2', snowman: 'snowman_freeze', penguin: 'penguin_2', candycane: 'candycane_hook' }[h.k];
    if (abVoice && Math.random() < 0.72) Snd.voice(abVoice, { prio: 2, minGap: 4.5, group: 'hero_abil' });
    switch (h.k) {
      case 'santa': h.slam = true; Body.setVelocity(b, { x: v.x * 0.25, y: 26 }); Body.setDensity(b, 0.02); Snd.play('hoho', { vol: 1 }); break;
      case 'elf': {
        for (const da of [-0.22, 0.22]) {
          const ang = Math.atan2(v.y, v.x) + da, sp = Vector.magnitude(v) * 1.05;
          const e = spawnHero('elf', p.x, p.y, h.owner, { x: Math.cos(ang) * sp, y: Math.sin(ang) * sp }); e.used = true; e.child = true;
        }
        FX.burst(p.x, p.y, 'confetti', 20, { colors: FX.PALETTE.confetti, max: 7 }); break;
      }
      case 'reindeer': { const n = Vector.normalise(v); Body.setVelocity(b, Vector.mult(n, 34)); h.dash = 0.6; Snd.play('jingle', { vol: 0.7 }); FX.light(p.x, p.y, 200, 'rgba(255,220,120,A)', 0.4); break; }
      case 'gingerbread': {
        for (let i = 0; i < 7; i++) {
          const ang = Math.atan2(v.y, v.x) + rnd(-0.6, 0.6), sp = Vector.magnitude(v) * rnd(0.9, 1.3);
          const cb = Bodies.circle(p.x, p.y, 11, { density: 0.012, restitution: 0.4 });
          const ce = makeEnt(cb, { type: 'hero', k: 'crumb', r: 11, owner: h.owner, used: true, child: true, flight: 0, still: 0, trail: [] });
          Body.setVelocity(cb, { x: Math.cos(ang) * sp, y: Math.sin(ang) * sp });
        }
        FX.breakFx(p.x, p.y, 'ginger', 1.5); removeEnt(h); h.done = true; h.dead = true; break;
      }
      case 'nutcracker': h.chomp = 1.6; Body.setVelocity(b, Vector.mult(v, 1.35)); Snd.play('candy', { vol: 1 }); break;
      case 'ornament': h.exploded = true; detonate(h, 250, 300); break;
      case 'snowman': {
        Snd.play('freeze', { vol: 1 }); FX.ring(p.x, p.y, 300, '#bfe9ff', 26, 0.7); FX.burst(p.x, p.y, 'shard', 40, { colors: FX.PALETTE.ice, max: 14 });
        FX.light(p.x, p.y, 360, 'rgba(150,220,255,A)', 0.8);
        for (const e of ents) { if (e.removed || (e.type !== 'block' && e.type !== 'enemy')) continue; if (Vector.magnitude(Vector.sub(e.body.position, p)) < 300) { e.frozen = 8; damage(e, e.type === 'enemy' && e.def.boss ? 120 : 15); } }
        damageRaidersInRadius(p.x, p.y, 300);
        Body.setVelocity(b, { x: v.x * 0.6, y: Math.max(v.y, 12) }); break;
      }
      case 'penguin': { const dir = Math.sign(v.x) || 1; Body.setVelocity(b, { x: dir * 30, y: Math.max(4, v.y) }); h.slide = 2.5; Body.setDensity(b, 0.012); break; }
      case 'candycane': Body.setVelocity(b, { x: -v.x * 1.35, y: Math.min(v.y, -3) }); h.hook = 1; FX.burst(p.x, p.y, 'candy', 16, { colors: FX.PALETTE.candy, max: 8 }); break;
    }
    return true;
  }
  const anchor = p => ({ x: p.sling.x, y: p.sling.y - 6 });

  // ---------- turns ----------
  function heroesInPlay() { return ents.filter(e => e.type === 'hero' && !e.removed); }
  function totalScore() { return mode === 'versus' ? vsScores[0] + vsScores[1] : score; }
  function nextShooterVs() { const p = players[turn % 2]; if (!p) return players[0]; if (!p.queue.length && !p.loaded) return players[(turn + 1) % 2] || p; return p; }
  function reload(dt) {
    for (const p of players) {
      if (mode === 'versus' && p !== nextShooterVs()) { p.loaded = null; continue; }
      if (p.loaded || !p.queue.length) continue;
      if (mode !== 'coop') { // wait until the shot settles
        if (heroesInPlay().some(h => !h.done)) continue;
      }
      p.cooldown -= dt; if (p.cooldown > 0) continue;
      p.loadT -= dt;
      if (p.loadT <= 0) { p.loaded = p.queue.shift(); p.loadAnim = 1; p.loadT = 0.5; p.loadedAt = levelTime; Snd.play('click', { vol: 0.6 }); UI.updateHud(); }
    }
  }

  const effWind = () => wind + (raidWindT > 0 ? raidWind : 0);
  function toggleFastFwd() {
    fastFwd = !fastFwd;
    document.getElementById('btn-ff')?.classList.toggle('on', fastFwd);
    return fastFwd;
  }
  function triggerActiveAbility() {
    for (const p of players) {
      if (p.last && !p.last.done && !p.last.used && (!p.last.firstHit || p.last.k === 'penguin')) {
        if (ability(p.last)) return true;
      }
    }
    return false;
  }

  // ---------- update ----------
  function update(dt) {
    if (state === 'edit') { time += dt; BG.update(dt); FX.update(dt); for (const e of ents) if (e.type === 'enemy') { e.blinkT -= dt; if (e.blinkT < 0) { e.blink = 1; e.blinkT = rnd(2, 5); } e.blink = Math.max(0, e.blink - dt * 8); e.bob += dt * 3; } return; }
    if (state !== 'play') { BG.update(dt); FX.update(dt); return; }
    if (Replay.recording) Replay.tick(heroesInPlay().every(h => h.done), totalScore(), shotKills);
    const shiftFF = Input.keys['ShiftLeft'] || Input.keys['ShiftRight'];
    const ff = ((fastFwd || shiftFF) && !pointerOwner && hitStop <= 0 && slowmo <= 0 && !outcome) ? 2.1 : 1;
    const sdt = dt * ff;
    time += sdt; levelTime += sdt;
    if (raidWindT > 0) { raidWindT -= sdt; if (raidWindT <= 0) raidWind = 0; }
    if ((goalHudT = (typeof goalHudT === 'number' ? goalHudT : 0) - dt) <= 0) { goalHudT = 0.18; updateGoalHud(); if (UI.updateHeroHint) UI.updateHeroHint(); }
    BG.update(sdt);
    handleInput(dt);
    runTimers(sdt);
    // physics fixed step with hit-stop and slow-mo
    let scale = 1;
    if (hitStop > 0) { hitStop -= dt; scale = 0.05; }
    else if (slowmo > 0) { slowmo -= dt; scale = 0.28; }
    acc += sdt * scale;
    let steps = 0, maxSteps = ff > 1 ? 8 : 4;
    const wNow = effWind();
    while (acc >= 1 / 60 && steps < maxSteps) {
      const pre = ents.filter(e => e.type === 'hero' && e.chomp > 0 && !e.removed).map(e => [e, { ...e.body.velocity }]);
      simT += 1 / 60;
      for (const e of ents) if (e.sleigh) { const m = e.sleigh, o = Math.sin(simT * m.speed + m.ph) * m.range; Body.setNextPos(e.body, m.axis === 'x' ? m.x0 + o : m.x0, m.axis === 'y' ? m.y0 + o : m.y0); }
      if (wNow) { const gust = 0.75 + 0.35 * Math.sin(simT * 0.9) + 0.15 * Math.sin(simT * 2.7); for (const e of ents) if (e.type === 'hero' && !e.firstHit && !e.done && e.body) { const v = e.body.velocity; Body.setVelocity(e.body, { x: v.x + wNow * gust, y: v.y }); } }
      Engine.update(engine, 1000 / 60);
      flushRemove();
      for (const [e, v] of pre) { if (e.pierceVel) { Body.setVelocity(e.body, Vector.mult(v, 0.92)); e.pierceVel = null; } }
      acc -= 1 / 60; steps++;
    }
    if (steps === maxSteps) acc = 0;
    updateEnts(sdt * scale, sdt);
    updateDebris(sdt * scale);
    updateRaiders(sdt * scale);
    updateGetaway(sdt * scale);
    reload(sdt);
    if (combo.t > 0) { combo.t -= dt; if (combo.t <= 0) combo.n = 0; }
    if (cheerCrowd > 0) cheerCrowd -= dt;
    if (gaspCrowd > 0) gaspCrowd -= dt;
    if (comboShow.t > 0) { comboShow.t -= dt; comboShow.bump = Math.max(0, comboShow.bump - dt * 4); }
    updateCamera(dt);
    FX.update(sdt * Math.max(scale, 0.35));
    checkEnd(sdt);
  }

  function updateEnts(dt, realDt) {
    for (const e of ents) {
      if (e.removed) continue;
      e.flash = Math.max(0, e.flash - realDt * 5); e.hitShake = Math.max(0, e.hitShake - realDt * 4);
      if (e.frozen > 0) e.frozen -= dt;
      const p = e.body.position;
      if (p.y > GROUND + 300 || p.x < -800 || p.x > level.width + 800) {
        if (e.type === 'enemy') kill(e); else if (e.type === 'hero') { e.done = true; removeEnt(e); } else removeEnt(e);
        continue;
      }
      if (e.type === 'enemy') {
        e.blinkT -= realDt; if (e.blinkT < 0) { e.blink = 1; e.blinkT = rnd(2, 5); }
        e.blink = Math.max(0, e.blink - realDt * 8); e.talk = Math.max(0, e.talk - realDt); e.bob += realDt * 3;
        if (e.def.boss) bossThink(e, realDt);
      }
      if (e.type === 'hero') {
        e.flight += dt;
        const sp = Vector.magnitude(e.body.velocity);
        if (!e.firstHit && e.k !== 'crumb') { e.trail.push({ x: p.x, y: p.y }); if (e.trail.length % 3 === 0) lastTrail[e.owner]?.push({ x: p.x, y: p.y }); }
        if (e.chomp > 0) { e.chomp -= dt; FX.burst(p.x, p.y, 'spark', 1, { colors: FX.PALETTE.gold, max: 2, lmax: 0.3 }); }
        if (e.dash > 0) { e.dash -= dt; FX.burst(p.x, p.y, 'glow', 2, { color: '#ffd27a', max: 1, g: 0, smin: 14, smax: 24, lmax: 0.4 }); }
        if (e.slide > 0) { e.slide -= dt; if (p.y > GROUND - e.r - 6) { Body.setVelocity(e.body, { x: Math.sign(e.body.velocity.x || 1) * Math.max(Math.abs(e.body.velocity.x), 18), y: e.body.velocity.y }); FX.burst(p.x, p.y + e.r, 'snow', 2, { max: 3, up: 2 }); } }
        if (!e.firstHit && sp > 8 && Math.random() < 0.5) FX.burst(p.x, p.y, 'snow', 1, { max: 1, g: 0.05, smin: 3, smax: 6, lmax: 0.5 });
        if (sp < 0.35) e.still += dt; else e.still = 0;
        if (!e.done && (e.still > 1.0 || e.flight > 11 || (e.k === 'crumb' && e.flight > 3))) {
          e.done = true; e.fade = 0.5;
        }
        if (e.done && e.fade != null) {
          e.fade -= dt;
          if (e.fade <= 0 && !e.removed) { FX.burst(p.x, p.y, 'smoke', 8, { color: '#fff', max: 2, g: 0, smin: 8, smax: 16 }); FX.burst(p.x, p.y, 'star', 4, { colors: FX.PALETTE.gold, max: 4 }); removeEnt(e); onHeroDone(e); }
        }
      }
    }
    flushRemove();
    ents = ents.filter(e => !e.removed);
  }
  function onHeroDone(h) {
    if (h.child) return;
    if (shotKills === 0 && enemiesLeft() > 0) gaspCrowd = 1.25;
    // enemies taunt if survived
    if (enemiesLeft() > 0 && Math.random() < 0.7) { for (const e of ents) if (e.type === 'enemy') e.talk = 1; Snd.play('laugh', { vol: 0.5 }); }
    if (mode === 'versus') { turn++; players[turn % 2].loadT = 0.6; UI.toast(`PLAYER ${(turn % 2) + 1}'S TURN`, 1400); }
    if (bossEnt && !bossEnt.dead && !outcome) {
      bossEnt.nextAct = 0.55;
      // Boss surges toward the Escape Portal between shots and drops a barricade behind!
      if ((bossEnt.staggerT || 0) <= 0.25) {
        bossEnt.surgeT = 0.9;
        const bp = bossEnt.body.position;
        const nearBlocks = ents.filter(x => x.type === 'block' && !x.dead && Math.abs(x.body.position.x - bp.x) < 280).length;
        if (nearBlocks < 16 && bp.x > 1650) {
          const mat = (bossEnt.k === 'frostgiant' || bossEnt.k === 'yetiboss') ? 'ice' : 'ginger';
          const bx = bp.x - bossEnt.r - 48;
          addBlock({ m: mat, x: bx, y: Math.max(0, GROUND - (bp.y + bossEnt.r)), w: 34, h: 128 });
          FX.burst(bx, bp.y, 'smoke', 10, { color: mat === 'ice' ? '#bfe9ff' : '#ffd89a', max: 4, g: 0 });
        }
      }
    }
  }
  function bossThink(e, dt) {
    if (e.dead || outcome) return;
    const p = e.body.position;
    if (e.marchPause > 0) e.marchPause -= dt;
    if (e.staggerT > 0) e.staggerT = Math.max(0, e.staggerT - dt);
    if (e.surgeT > 0) e.surgeT = Math.max(0, e.surgeT - dt);

    // Steady Boss Escape March toward the shadow Escape Portal!
    if (portalX > 0 && e.marchPause <= 0 && e.staggerT <= 0) {
      const enrage = 1 + (1 - e.hp / e.maxHp) * 0.45;
      const spd = 24 * enrage * (e.frozen > 0 ? 0.22 : 1) * (e.surgeT > 0 ? 2.8 : 1);
      Body.setPosition(e.body, { x: p.x + spd * dt, y: p.y });
      if (e.body.velocity.x < spd / 60) Body.setVelocity(e.body, { x: spd / 60, y: e.body.velocity.y });
      if (Math.sin(time * 7.5) > 0.92 && Math.abs(e.body.velocity.y) < 0.6) {
        Body.setVelocity(e.body, { x: Math.max(e.body.velocity.x, spd / 60), y: -2.6 });
        FX.burst(p.x - e.r * 0.3, p.y + e.r * 0.9, 'snow', 3, { max: 3, up: 1.5 });
      }
      // Smash through fort blocks blocking the escape path (and punt TNT out of the way!)
      for (const blk of ents) {
        if (blk.type !== 'block' || blk.dead || blk.removed) continue;
        const bp = blk.body.position, dx = bp.x - p.x, dy = Math.abs(bp.y - p.y);
        if (dx > 10 && dx < e.r + (blk.w || 50) * 0.5 + 26 && dy < e.r + (blk.h || 50) * 0.5 + 20) {
          if (blk.mat === 'tnt') {
            Body.setPosition(blk.body, { x: p.x - e.r - 40, y: bp.y - 24 });
            Body.setVelocity(blk.body, { x: -6, y: -7 });
          } else {
            damage(blk, 260 * dt);
            Body.setVelocity(blk.body, { x: 6, y: -3 });
          }
        }
      }
    }

    const ef = bossEscFrac(e);
    if ((bossUiT -= dt) <= 0) {
      bossUiT = 0.1;
      UI.boss(e.hp / e.maxHp, level.boss.name, ef, bossEscLabel(e, ef));
    }
    if (Post.setUrgency) Post.setUrgency(ef > 0.50 ? clamp((ef - 0.50) / 0.44, 0, 1) : 0);
    if (ef > 0.56 && Snd.current !== 'urgency') Snd.music('urgency');
    else if (ef < 0.44 && Snd.current === 'urgency') Snd.music(baseMusicForLevel());
    if (ef > 0.58 && !e.warned) {
      e.warned = true;
      UI.toast(`⚠️ ${level.boss.name} is marching for the Escape Portal! Hit hard to knock back!`, 3800);
      Snd.play('roar', { vol: 0.55, rate: 1.15 });
      const pVoice = { krampus: 'krampus_portal', toyking: 'toyking_portal', frostgiant: 'frostgiant_portal', yetiboss: 'yetiboss_portal' }[level.boss.k];
      if (pVoice) Snd.voice(pVoice, { prio: 3, minGap: 2 });
    }
    if (ef > 0.76) {
      e.alarmT = (e.alarmT || 0) - dt;
      if (e.alarmT <= 0) { e.alarmT = 1.25; Snd.play('candy', { vol: 0.35, rate: 0.7 }); }
    }

    // Reached Escape Portal -> Boss escapes with Christmas!
    if (portalX > 0 && e.body.position.x >= portalX - 60 && e.hp > 0) {
      outcome = 'lose'; loseReason = 'boss_escaped'; endTimer = 1.8;
      if (Post.setUrgency) Post.setUrgency(0);
      FX.ring(portalX, GROUND - 135, 240, '#c86aff', 18, 0.7);
      FX.burst(portalX, GROUND - 135, 'dark', 36, { colors: ['#c86aff', '#ff5a8a', '#ffd84a'], max: 12 });
      FX.banner('BOSS ESCAPED!', { size: 92, color: '#ff5a7a', dur: 2.0, sub: 'SLIPPED THROUGH THE PORTAL!' });
      Snd.play('laugh', { vol: 1 }); Snd.voice('boss_escaped', { prio: 4, minGap: 0, delay: 0.25 });
      removeEnt(e);
      return;
    }

    if (e.nextAct > 0) {
      e.nextAct -= dt;
      if (e.nextAct <= 0) {
        e.talk = 1.4; Snd.play('roar', { vol: 0.8 }); FX.addShake(14);
        const minions = ents.filter(x => x.type === 'enemy' && !x.def.boss && !x.dead).length;
        if (minions < 3) {
          const kinds = { yetiboss: 'imp', toyking: 'jack', frostgiant: 'golem', krampus: Math.random() < 0.5 ? 'coal' : 'imp' };
          const x = clamp(e.body.position.x + rnd(-240, 120), 1350, level.width - 240);
          const m = addEnemy(kinds[e.k], x, 900); Body.setVelocity(m.body, { x: 0, y: 2 });
          FX.burst(x, GROUND - 900, 'smoke', 14, { color: '#c8a0ff', max: 4, g: 0 });
          FX.popup(e.body.position.x, e.body.position.y - e.r - 40, 'MINIONS!', { color: '#ff8a8a', size: 38 });
        }
      }
    }
  }
  function bossDefeated(T) {
    Meta.ev('boss', level.boss.k);
    if (Post.setUrgency) Post.setUrgency(0);
    if (level.boss.k === 'krampus') Snd.voice('krampus_defeat', { prio: 4, minGap: 0 });
    UI.boss(0, level.boss.name, bossEscFrac(T), '★ DEFEATED!');
    if (portalX > 0) {
      FX.ring(portalX, GROUND - 135, 220, '#ffd84a', 14, 0.6);
      FX.burst(portalX, GROUND - 135, 'star', 24, { colors: FX.PALETTE.gold, max: 11 });
    }
    slowmo = 2.2; cam.focus = { x: T.body.position.x, y: T.body.position.y }; cam.focusT = 2.6;
    for (let i = 0; i < 6; i++) later(i * 0.18, () => { const p = T.body.position; FX.explode(p.x + rnd(-120, 120), p.y + rnd(-120, 60), 160); Snd.play('boom', { vol: 0.8 }); });
    FX.banner('BOSS DEFEATED!', { size: 110, dur: 2.6 }); Snd.play('cheer', { vol: 1 });
    if (BG.celebrate) BG.celebrate(1.6);
    Input.rumbleAll(1, 600);
    // finish remaining minions in a burst of confetti
    later(0.9, () => { for (const e of ents) if (e.type === 'enemy' && !e.dead) kill(e); });
  }

  // ---------- Krampus & Helper Raiders + Last-Minion Getaway ----------
  let raiderTipShown = false, sleighTipShown = false, getawayTipShown = false;
  function spawnRaider(forceKind) {
    if (!level || state !== 'play') return null;
    const allowSleigh = level.world >= 1 || level.advent >= 5 || level.boss;
    const kind = forceKind || ((allowSleigh && raidCount > 0 && raidCount % 2 === 1 && !raiders.some(r => r.kind === 'sleigh')) ? 'sleigh' : 'balloon');
    raidCount++;
    if (kind === 'sleigh') {
      const r = {
        kind: 'sleigh', x: level.width + 220, y: GROUND - rnd(510, 580), vx: -225, vy: 0,
        r: 78, t: 0, dropped: false, foiled: false, dropX: clamp((fortX0 + fortX1) * 0.5 + rnd(-140, 140), 1500, level.width - 360),
      };
      raiders.push(r);
      Snd.play('sleigh', { vol: 0.75 }); Snd.play('laugh', { vol: 0.65, rate: 0.75 });
      Snd.voice('krampus_raid', { prio: 2, minGap: 9, delay: 0.15 });
      if (!sleighTipShown) { sleighTipShown = true; UI.toast('🛷 KRAMPUS RAID! Snipe his sleigh mid-air for bonus presents!', 3600); }
      return r;
    }
    // Saboteur Balloon Imp: either snatches an unpopped gift or reinforces the fort!
    const gifts = ents.filter(e => e.mat === 'gift' && !e.dead && !e.removed);
    const foes = ents.filter(e => e.type === 'enemy' && !e.dead && !e.removed);
    const snatch = gifts.length > 0 && Math.random() < 0.5;
    const target = snatch ? gifts[(Math.random() * gifts.length) | 0] : (foes[(Math.random() * foes.length) | 0] || null);
    const tx = target ? target.body.position.x : clamp((fortX0 + fortX1) * 0.5, 1550, level.width - 350);
    const ty = target ? Math.min(GROUND - 330, target.body.position.y - 195) : GROUND - 460;
    const r = {
      kind: 'balloon', role: snatch ? 'snatch' : 'sabotage', target,
      x: level.width + 130, y: ty - 40, tx, ty, r: 58, t: 0, phase: 'in', workT: 0, workDur: snatch ? 7.5 : 3.0, stolenColor: null,
    };
    raiders.push(r);
    Snd.play('laugh', { vol: 0.45, rate: 1.25 });
    Snd.voice(['imp_raid', 'imp_laugh'], { prio: 1, minGap: 8, delay: 0.1 });
    if (!raiderTipShown) { raiderTipShown = true; UI.toast('🎈 Krampus\'s Balloon Imps are raiding! Shoot them down for explosive loot!', 3800); }
    return r;
  }

  function foilRaider(r) {
    if (!r || r.foiled) return;
    r.foiled = true;
    combo.n++; combo.t = 1.5; maxCombo = Math.max(maxCombo, combo.n); cheerCrowd = 1.8;
    if (BG.celebrate) BG.celebrate(0.95);
    if (r.kind === 'sleigh') {
      addScore(12000, { x: r.x, y: r.y }, '#ffd84a');
      FX.popup(r.x, r.y - 60, '🛷 KRAMPUS WINGED! +12,000', { color: '#ffd84a', size: 42, dur: 1.5 });
      FX.explode(r.x, r.y, 165);
      Snd.voice(['krampus_winged', 'krampus_hurt'], { prio: 3, minGap: 2 }); Snd.play('cheer', { vol: 0.8 });
      raidWind = 0; raidWindT = 0;
      for (const dx of [-45, 45]) {
        const gy = clamp(GROUND - (r.y + 50), 60, 760);
        addGift({ x: clamp(r.x + dx, 900, level.width - 160), y: gy, s: 46 });
      }
      r.phase = 'flee'; r.vx = 280; r.vy = -190;
      return;
    }
    addScore(7500, { x: r.x, y: r.y }, '#7dff9a');
    FX.popup(r.x, r.y - 52, '🎈 RAID FOILED! +7,500', { color: '#7dff9a', size: 38, dur: 1.4 });
    FX.explode(r.x, r.y, 130);
    Snd.play('pop', { vol: 1 }); Snd.play('cheer', { vol: 0.65 });
    Snd.voice('imp_foiled', { prio: 2, minGap: 3 });
    if (Math.random() < 0.55) later(2.1, () => state === 'play' && !outcome && Snd.voice('raid_foiled', { prio: 1, minGap: 10 }));
    ghosts.push({ k: 'imp', x: r.x, y: r.y + 34, r: 30, t: 0, vx: rnd(-2, 2), spin: 5.5 });
    const dropY = clamp(GROUND - (r.y + 60), 50, 760), dropX = clamp(r.x, 900, level.width - 150);
    if (r.stolenColor) addGift({ x: dropX, y: dropY, s: 48 });
    else addTnt({ x: dropX, y: dropY });
    r.dead = true;
  }

  function damageRaidersInRadius(x, y, rad) {
    for (const r of raiders) {
      if (!r.foiled && !r.dead && Math.hypot(r.x - x, r.y - y) <= rad + r.r) foilRaider(r);
    }
    if (getaway && Math.hypot(getaway.x - x, getaway.y - y) <= rad + 58) {
      addScore(5000, { x: getaway.x, y: getaway.y }, '#7dff9a');
      FX.popup(getaway.x, getaway.y - 40, '🎈 GETAWAY FOILED! +5,000', { color: '#7dff9a', size: 36, dur: 1.3 });
      FX.explode(getaway.x, getaway.y, 115);
      getaway = null;
      if (Post.setUrgency && !bossEnt) Post.setUrgency(0);
    }
  }

  function updateRaiders(dt) {
    const canRaid = level && !level.custom && mode !== 'versus' && levelIdx >= 2 && !outcome && enemiesLeft() > 0;
    if (canRaid && raiders.length < (level.boss ? 2 : 1) && raidCount < (level.boss ? 6 : 3)) {
      raidTimer -= dt;
      if (raidTimer <= 0) {
        spawnRaider();
        raidTimer = level.boss ? rnd(12, 16) : rnd(13, 18);
      }
    }
    for (let i = raiders.length - 1; i >= 0; i--) {
      const r = raiders[i];
      r.t += dt;
      if (r.kind === 'sleigh') {
        r.x += r.vx * dt;
        r.y += (r.vy || Math.sin(r.t * 3.0) * 26) * dt;
        if (Math.random() < dt * 20) FX.burst(r.x + 55, r.y + 10, 'dark', 1, { colors: ['#b86bff', '#ff5a7a', '#ffd84a'], max: 3 });
        if (!r.foiled && !r.dropped && r.x <= r.dropX) {
          r.dropped = true;
          const dy = clamp(GROUND - (r.y + 70), 120, 760);
          addBlock({ m: level.world === 2 ? 'ice' : 'candy', x: r.x - 24, y: dy, w: 84, h: 30 });
          if (enemiesLeft() < 5) addEnemy('coal', r.x + 28, dy + 36);
          raidWind = (Math.random() < 0.5 ? -1 : 1) * 0.028; raidWindT = 9.0;
          FX.burst(r.x, r.y + 45, 'smoke', 14, { color: '#c890ff', max: 5, g: 0 });
          FX.popup(r.x, r.y + 50, '🛷 KRAMPUS DROP!', { color: '#ff7a9a', size: 32, dur: 1.2 });
          Snd.play('boom', { vol: 0.45, rate: 1.3 });
        }
        if (r.x < -300 || r.x > level.width + 420 || r.y < -400) r.dead = true;
      } else {
        // Saboteur Balloon Imp state machine
        if (r.phase === 'in') {
          if (r.target && (r.target.dead || r.target.removed)) {
            r.role = 'sabotage'; r.target = null;
          } else if (r.target) {
            r.tx = r.target.body.position.x;
            r.ty = Math.min(GROUND - 310, r.target.body.position.y - 195);
          }
          const dx = r.tx - r.x, dy = r.ty - r.y, dist = Math.hypot(dx, dy);
          if (dist < 18) { r.phase = 'work'; r.workT = 0; }
          else { const sp = 165; r.x += (dx / dist) * sp * dt; r.y += (dy / dist) * sp * dt + Math.sin(r.t * 3.5) * 14 * dt; }
        } else if (r.phase === 'work') {
          r.y += Math.sin(r.t * 4) * 12 * dt;
          if (r.role === 'snatch') {
            if (!r.target || r.target.dead || r.target.removed) { r.phase = 'out'; }
            else {
              r.tx = r.target.body.position.x;
              r.x += (r.tx - r.x) * Math.min(1, dt * 4);
              r.workT += dt;
              if (r.workT >= r.workDur) {
                r.stolenColor = r.target.color || 'gift_red';
                removeEnt(r.target); r.target.dead = true;
                FX.popup(r.x, r.y + 80, '😈 GIFT SNATCHED!', { color: '#ff7a8a', size: 32, dur: 1.3 });
                Snd.play('laugh', { vol: 0.7, rate: 1.3 });
                updateGoalHud();
                r.phase = 'out';
              }
            }
          } else {
            r.workT += dt;
            if (r.workT >= r.workDur) {
              const dy = clamp(GROUND - (r.y + 85), 90, 740);
              if (r.target && !r.target.dead && r.target.type === 'enemy') r.target.frozen = Math.max(r.target.frozen, 0); // shield block above enemy
              addBlock({ m: level.world === 2 ? 'ice' : 'candy', x: r.x, y: dy, w: 92, h: 30 });
              if (enemiesLeft() < 4 && Math.random() < 0.55) addEnemy(level.world === 1 ? 'jack' : 'imp', r.x, dy + 34);
              FX.burst(r.x, r.y + 65, 'smoke', 12, { color: '#d8b4ff', max: 4, g: 0 });
              FX.popup(r.x, r.y + 55, '🛡️ FORT REINFORCED!', { color: '#ffb07a', size: 30, dur: 1.2 });
              Snd.play('wood', { vol: 0.6 });
              r.phase = 'out';
            }
          }
        } else if (r.phase === 'out') {
          r.x += 135 * dt; r.y -= 115 * dt;
          if (r.y < GROUND - 1050 || r.x > level.width + 260) r.dead = true;
        }
      }

      // Check direct hits from flying heroes or fast fort debris!
      if (!r.foiled && !r.dead) {
        for (const e of ents) {
          if (e.removed || e.dead || !e.body) continue;
          if (e.type === 'hero') {
            if (Math.hypot(e.body.position.x - r.x, e.body.position.y - r.y) < r.r + e.r + 10) {
              foilRaider(r); break;
            }
          } else if (e.type === 'block' && Vector.magnitude(e.body.velocity) > 8.5) {
            if (Math.hypot(e.body.position.x - r.x, e.body.position.y - r.y) < r.r + 24) {
              foilRaider(r); break;
            }
          }
        }
      }
      if (r.dead) { raiders.splice(i, 1); }
    }
  }

  function updateGetaway(dt) {
    if (!level || level.boss || level.custom || mode === 'versus' || levelIdx < 3 || outcome) {
      if (getaway) { getaway = null; if (Post.setUrgency && !bossEnt) Post.setUrgency(0); }
      return;
    }
    const alive = ents.filter(e => e.type === 'enemy' && !e.dead && !e.removed);
    if (shotsUsed >= 2 && alive.length === 1) {
      const target = alive[0];
      if (!getaway || getaway.ent !== target) {
        const tp = target.body.position;
        getaway = { ent: target, x: tp.x, y: tp.y - 380, t: 0, dur: 16.0 };
        if (!getawayTipShown) { getawayTipShown = true; UI.toast('🎈 GETAWAY BALLOON! Pop the last minion or shoot the balloon before extraction!', 3800); }
        Snd.play('laugh', { vol: 0.5, rate: 1.2 });
        Snd.voice('imp_getaway', { prio: 2, minGap: 8, delay: 0.1 });
      }
      const tp = target.body.position;
      const desiredY = Math.min(GROUND - 230, tp.y - 190);
      getaway.x += (tp.x - getaway.x) * Math.min(1, dt * 4.5);
      getaway.y += (desiredY - getaway.y) * Math.min(1, dt * 2.6);
      const actionBusy = heroesInPlay().some(h => !h.done) || ents.some(e => !e.body.isStatic && Vector.magnitude(e.body.velocity) > 2.2);
      getaway.t += dt * (actionBusy ? 0.25 : 1);
      const gk = clamp(getaway.t / getaway.dur, 0, 1);
      if (Post.setUrgency) Post.setUrgency(gk > 0.62 ? (gk - 0.62) / 0.38 * 0.6 : 0);
      if (gk > 0.55 && Snd.current !== 'urgency') Snd.music('urgency');

      // Check if a hero hits the getaway balloon directly
      for (const h of ents) {
        if (h.type === 'hero' && !h.removed && Math.hypot(h.body.position.x - getaway.x, h.body.position.y - getaway.y) < 62 + h.r) {
          addScore(5000, { x: getaway.x, y: getaway.y }, '#7dff9a');
          FX.popup(getaway.x, getaway.y - 40, '🎈 GETAWAY FOILED! +5,000', { color: '#7dff9a', size: 36, dur: 1.4 });
          FX.explode(getaway.x, getaway.y, 115);
          Snd.play('pop', { vol: 1 }); Snd.voice('imp_foiled', { prio: 2, minGap: 2 });
          if (Snd.current === 'urgency') Snd.music(baseMusicForLevel());
          getaway = null; shotsUsed = 0; // prevent instant respawn on same turn
          if (Post.setUrgency) Post.setUrgency(0);
          return;
        }
      }

      if (gk >= 1 && !target.dead) {
        outcome = 'lose'; loseReason = 'minion_escaped'; endTimer = 1.6;
        if (Post.setUrgency) Post.setUrgency(0);
        FX.burst(tp.x, tp.y, 'smoke', 16, { color: '#d8b4ff', max: 5, g: 0 });
        FX.banner('MINION ESCAPED!', { size: 84, color: '#ff6a7a', dur: 1.9, sub: 'AIRLIFTED BY KRAMPUS!' });
        Snd.play('laugh', { vol: 0.9 }); Snd.voice('boss_escaped', { prio: 3, minGap: 0, delay: 0.25 });
        removeEnt(target); getaway = null;
      }
    } else if (getaway) {
      getaway = null;
      if (Post.setUrgency && !bossEnt) Post.setUrgency(0);
    }
  }

  function checkEnd(dt) {
    if (outcome) { endTimer -= dt; if (endTimer <= 0) finish(); return; }
    if (enemiesLeft() === 0) { celebrate(); outcome = 'win'; endTimer = level.boss ? 3.2 : 1.8; Scenery.cheer(); later(level.boss ? 2.4 : 0.5, () => Snd.voice('win', { prio: 3, minGap: 0 })); return; }
    const out = players.every(p => !p.queue.length && !p.loaded);
    if (out && heroesInPlay().length === 0) {
      // wait for the world to settle so late collapses still count
      const moving = ents.some(e => !e.body.isStatic && Vector.magnitude(e.body.velocity) > 0.6);
      endTimer += dt;
      if (!moving || endTimer > 4) { outcome = 'lose'; endTimer = 1.2; Snd.voice('lose', { prio: 3, minGap: 0, delay: 0.3 }); }
    }
  }
  function finish() {
    Replay.end();
    state = 'done'; document.getElementById('goal')?.classList.remove('show');
    const win = outcome === 'win' || (mode === 'versus');
    if (outcome === 'win') {
      // spare heroes bonus
      let spare = 0; for (const p of players) { spare += p.queue.length + (p.loaded ? 1 : 0); }
      const bonus = [];
      for (const p of players) { const n = p.queue.length + (p.loaded ? 1 : 0); bonus.push(n); if (mode === 'versus') vsScores[p.i] += n * 10000; }
      if (mode !== 'versus') score += spare * 10000;
      const gDone = goalDone(goal); if (gDone) score += 20000;
      onEnd && onEnd({ win: true, score, spare, vsScores: vsScores.slice(), stars: starsFor(score), goal: goal && { text: goalText(goal), done: gDone } });
    } else {
      onEnd && onEnd({ win: mode === 'versus', score, vsScores: vsScores.slice(), stars: 0, lose: outcome !== 'win', reason: loseReason });
    }
  }
  function potential() {
    let enemyPts = 0, blockPts = 0;
    for (const it of level.items) {
      if (it.t === 'enemy') enemyPts += ENEMIES[it.k].pts;
      else if (it.t === 'block' || it.t === 'tri' || it.t === 'ball') blockPts += MATS[it.m].pts + (MATS[it.m].hp);
      else if (it.t === 'gift') blockPts += MATS.gift.pts;
      else if (it.t === 'tnt') blockPts += MATS.tnt.pts;
    }
    return { enemyPts, blockPts };
  }
  // score needed for 2 and 3 stars (1 star is simply clearing the level); used by the HUD meter, pause and results
  function starTargets() {
    if (!level || level.custom) return null;
    const { enemyPts, blockPts } = potential(), n = level.heroes.length;
    return [Math.round(enemyPts * 1.1 + blockPts * 0.55 + 10000 * Math.floor(n / 3)), Math.round(enemyPts * 1.35 + blockPts * 0.85 + 10000 * Math.ceil(n / 2))];
  }
  function starsFor(s) {
    const { enemyPts, blockPts } = potential(), n = level.heroes.length;
    // 2★: clear it with a decent chunk of the fort smashed. 3★: big combos and heroes to spare.
    const s2 = enemyPts * 1.1 + blockPts * 0.55 + 10000 * Math.floor(n / 3);
    const s3 = enemyPts * 1.35 + blockPts * 0.85 + 10000 * Math.ceil(n / 2);
    return s >= s3 ? 3 : s >= s2 ? 2 : 1;
  }

  // ---------- input ----------
  function handleInput(dt) {
    const ptr = Input.pointer;
    if (ptr.cancel && pointerOwner) { pointerOwner.pull = null; pointerOwner.aiming = false; pointerOwner = null; }
    const wp = toWorld(ptr.x, ptr.y);
    // pointer: grab nearest loaded sling
    if (ptr.pressed) {
      let best = null, bd = 170;
      for (const p of players) { if (!p.loaded) continue; if (mode === 'versus' && p !== nextShooterVs()) continue; const d = Math.hypot(wp.x - p.sling.x, wp.y - p.sling.y); if (d < bd) { bd = d; best = p; } }
      if (best) { if (fastFwd) { fastFwd = false; document.getElementById('btn-ff')?.classList.remove('on'); } pointerOwner = best; best.aiming = true; best.kbAim = false; Snd.play('stretch', { vol: 0.5 }); }
      else {
        // ability for the most recent mouse-launched hero
        const owner = mode === 'versus' ? (players.find(p => p.last && !p.last.done && !p.last.used) || players[0]) : players[mouseHeroOwner] || players[0];
        const h = owner?.last; if (h && !h.done) ability(h);
      }
    }
    if (pointerOwner) {
      const p = pointerOwner, a = anchor(p);
      let d = Vector.sub(wp, a); const m = Vector.magnitude(d);
      if (m > MAXPULL) d = Vector.mult(d, MAXPULL / m);
      if (p.pull) { const dm = Vector.magnitude(d) - Vector.magnitude(p.pull); if (dm > 12) Snd.play('stretch', { vol: 0.25, rate: 0.8 + Vector.magnitude(d) / MAXPULL, minGap: 0.12 }); }
      p.pull = d;
      if (ptr.released || !ptr.down) { mouseHeroOwner = p.i; launch(p); pointerOwner = null; p.aiming = false; }
    }
    // keyboard + gamepads
    const kbMaps = [{ l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', fire: 'Space' }, { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', fire: 'KeyF' }];
    players.forEach((p, idx) => {
      // which control slot drives this player: in versus both players' devices control whoever's turn it is
      const slots = mode === 'versus' ? [0, 1] : [idx];
      for (const s of slots) {
        if (mode === 'versus' && p !== nextShooterVs() && !(p.last && !p.last.done)) continue;
        const km = kbMaps[s], K = Input.keys;
        let used = false;
        if (K[km.l]) { p.aim.a -= dt * 1.2; used = true; } if (K[km.r]) { p.aim.a += dt * 1.2; used = true; }
        if (K[km.u]) { p.aim.p += dt * 0.7; used = true; } if (K[km.d]) { p.aim.p -= dt * 0.7; used = true; }
        p.aim.a = clamp(p.aim.a, -1.45, 0.9); p.aim.p = clamp(p.aim.p, 0.2, 1);
        const pad = Input.pads[s];
        if (pad && pad.connected && (Math.abs(pad.lx) > 0.2 || Math.abs(pad.ly) > 0.2)) {
          // stick = pull direction (pull back-left to launch up-right), like drawing a real sling
          const m = Math.min(1, Math.hypot(pad.lx, pad.ly));
          const launchAng = Math.atan2(-pad.ly, -pad.lx);
          p.aim.a = clamp(launchAng, -1.45, 0.9); p.aim.p = clamp(m, 0.2, 1); used = true;
        }
        if (used && p.loaded && mode !== 'versus' || used && p.loaded && p === nextShooterVs()) { p.kbAim = true; p.pull = Vector.mult({ x: Math.cos(p.aim.a), y: Math.sin(p.aim.a) }, -p.aim.p * MAXPULL); }
        const fire = Input.keyPressed(km.fire) || Input.padPressed(s, 'A') || Input.padPressed(s, 'RT');
        const abil = Input.padPressed(s, 'X');
        const h = p.last;
        if ((fire || abil) && h && !h.done && !h.used && (!h.firstHit || h.k === 'penguin')) { if (ability(h)) continue; }
        if (abil) continue;
        if (fire && p.loaded && (mode !== 'versus' || p === nextShooterVs())) {
          if (!p.kbAim) { p.kbAim = true; p.pull = Vector.mult({ x: Math.cos(p.aim.a), y: Math.sin(p.aim.a) }, -p.aim.p * MAXPULL); Snd.play('stretch', { vol: 0.4 }); }
          else launch(p);
        }
      }
    });
    if (Input.keyPressed('Escape') || Input.keyPressed('KeyP') || [0, 1, 2, 3].some(i => Input.padPressed(i, 'START'))) UI.pause();
    if (Input.keyPressed('KeyR')) restart();
  }

  // ---------- camera ----------
  // Cinematic camera. States: intro overview -> aim framing (sling + where the shot is heading) ->
  // flight follow -> impact punch-in -> watch the collapse -> back to aim. The last enemy gets a
  // slow-mo close-up. The player can zoom (wheel / pinch / - = / right stick) or hold Tab for overview.
  let fortX0 = 1200, fortX1 = 2400, camIntro = 0, punch = null, watchT = 0, userZoom = 1, lastImpact = null;
  const ZMAX = () => Math.min(1.35, cam.baseZoom * 2.6);
  function shotLanding(p) {
    const a = anchor(p); let v = p.pull ? Vector.mult(p.pull, -VMAX / MAXPULL) : null;
    if (!v) return null;
    let x = a.x, y = a.y, vx = v.x, vy = v.y, top = y;
    const wNow = effWind();
    for (let i = 0; i < 400; i++) { x += vx; y += vy; vy += GSTEP; vx += wNow * 0.75; top = Math.min(top, y); if (y > GROUND || x > fortX1 + 300 || x < -300) break; }
    return { x, top };
  }
  function frameBox(x0, x1, top, zmin, zmax) {
    const w = Math.max(400, x1 - x0), h = Math.max(300, GROUND - top + 160);
    const z = clamp(Math.min(W / (w * 1.12), (H * 0.86) / h), zmin, zmax);
    return { x: (x0 + x1) / 2, z, top };
  }
  function updateCamera(dt) {
    const k = 1 - Math.pow(0.04, dt);
    const base = cam.baseZoom, zmax = ZMAX();
    // manual zoom input
    if (Input.keys['Equal'] || Input.keys['NumpadAdd']) userZoom *= 1 + dt * 1.2;
    if (Input.keys['Minus'] || Input.keys['NumpadSubtract']) userZoom /= 1 + dt * 1.2;
    for (let i = 0; i < 4; i++) { const pd = Input.pads[i]; if (pd && pd.connected && pd.ry) userZoom *= 1 - pd.ry * dt * 1.2; }
    if (Input.wheel) { userZoom *= Math.pow(1.0015, -Input.wheel); Input.wheel = 0; }
    if (Input.pinch) { userZoom *= Input.pinch; Input.pinch = 1; }
    userZoom = clamp(userZoom, 0.55, 1.6);
    const overview = Input.keys['Tab'];
    let tx, tz, ty = null, rate = 0.55;
    const flying = ents.filter(e => e.type === 'hero' && !e.firstHit && !e.done && e.body);
    const moving = ents.filter(e => (e.type === 'block' || e.type === 'enemy') && e.body && !e.body.isStatic && Math.hypot(e.body.velocity.x, e.body.velocity.y) > 1.2);
    if (camIntro > 0) { camIntro -= dt; tx = cam.levelW / 2; tz = base; rate = 0.9; }
    else if (cam.focusT > 0) { cam.focusT -= dt; tz = Math.min(zmax * 1.05, base * 2.4); tx = cam.focus.x; ty = cam.focus.y; rate = 0.9; }
    else if (punch && punch.t > 0) { punch.t -= dt; tz = Math.min(zmax, base * 2.1); tx = punch.x; ty = punch.y; rate = 1.4; }
    else if (flying.length) {
      // follow the hero(es) with a lead in the direction of travel
      let x0 = 1e9, x1 = -1e9, top = GROUND;
      for (const h of flying) { const p = h.body.position, v = h.body.velocity; x0 = Math.min(x0, p.x + Math.min(0, v.x * 12) - 220); x1 = Math.max(x1, p.x + Math.max(0, v.x * 22) + 260); top = Math.min(top, p.y - 120); }
      const f = frameBox(x0, x1, top, base, Math.min(zmax, base * 1.9)); tx = f.x; tz = f.z; rate = 0.75;
      watchT = 0;
    } else if (moving.length && watchT < 2.6) {
      // watch the collapse: frame everything still tumbling
      watchT += dt;
      let x0 = 1e9, x1 = -1e9, top = GROUND;
      for (const e of moving) { const b = e.body.bounds; x0 = Math.min(x0, b.min.x - 160); x1 = Math.max(x1, b.max.x + 160); top = Math.min(top, b.min.y - 80); }
      const f = frameBox(x0, x1, top, base, Math.min(zmax, base * 1.7)); tx = f.x; tz = f.z; rate = 0.5;
    } else {
      // aim framing: sling plus where the shot (or the fort) is
      let x0 = 1e9, x1 = -1e9, top = GROUND - 420;
      const shooters = players.filter(p => p.loaded || p.loadT > 0);
      for (const p of (shooters.length ? shooters : players)) {
        x0 = Math.min(x0, p.sling.x - 230); top = Math.min(top, p.sling.y - 260);
        const land = shotLanding(p);
        x1 = Math.max(x1, land ? Math.max(land.x + 220, p.sling.x + 700) : Math.min(fortX0 + 380, p.sling.x + 1500));
        if (land) top = Math.min(top, land.top - 80);
      }
      const f = frameBox(x0, x1, top, base, Math.min(zmax, base * 2)); tx = f.x; tz = f.z; rate = 0.45;
      if (pointerOwner) { tx = cam.x; tz = cam.zoom; } // hold still while dragging so the sling doesn't jitter
    }
    if (overview) { tx = cam.levelW / 2; tz = base; ty = null; rate = 1.2; }
    else tz *= userZoom;
    tz = clamp(tz, base * 0.75, 1.6);
    cam.zoom += (tz - cam.zoom) * Math.min(1, k * rate);
    const halfW = W / (2 * cam.zoom);
    tx = clamp(tx, halfW - 300, Math.max(halfW - 300, level.width + 300 - halfW));
    cam.x += (tx - cam.x) * Math.min(1, k * rate * 1.3);
    // vertical: keep the ground low on screen, rise to keep high flyers / focus points in view
    const groundCam = GROUND - (H * 0.4) / cam.zoom;
    let want = groundCam;
    for (const h of flying) want = Math.min(want, h.body.position.y + (H * 0.28) / cam.zoom);
    if (ty != null) want = Math.min(want, ty + (H * 0.12) / cam.zoom);
    cam.ty = cam.ty == null ? want : cam.ty + (want - cam.ty) * Math.min(1, k * 1.1);
    cam.y = cam.ty;
  }
  function camImpact(x, y) { if (!punch || punch.t <= 0) punch = { x, y, t: 0.4 }; }

  // ---------- render ----------
  function render() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (!level) return;
    if (Replay.recording) { const h = ents.find(e => e.type === 'hero' && !e.done && !e.removed); if (h) { const s = toScreen(h.body.position.x, h.body.position.y); Replay.mark(s.x / W, s.y / H); } }
    BG.drawFar(c, W, H, cam);
    const sh = FX.shakeOffset();
    c.save();
    // gentle "handheld" drift: a couple of pixels of slow sway so the scene never sits dead still
    const hx = settings.shake ? Math.sin(time * 0.53) * 1.6 + Math.sin(time * 1.21 + 1.3) * 0.7 : 0, hy = settings.shake ? Math.sin(time * 0.71 + 2.1) * 1.2 + Math.sin(time * 1.37) * 0.5 : 0;
    c.translate(W / 2 + sh.x + hx, H / 2 + sh.y + hy); if (sh.r) c.rotate(sh.r); c.scale(cam.zoom, cam.zoom); c.translate(-cam.x, -cam.y);
    BG.drawWorldBack(c, cam, level.width);
    BG.drawGround(c, cam, level.width);
    updateRockets();
    drawReflections();
    drawDecals();
    drawRubble();
    drawGroundShadows();
    drawEscapePortal();
    drawCrowd();
    for (const p of players) drawSlingBack(p);
    drawTrails();
    for (const e of ents) if (e.type === 'plat') drawPlat(e);
    for (const e of ents) if (e.type === 'bumper') drawBumper(e);
    for (const e of ents) if (e.type === 'block') drawBlock(e);
    for (const e of ents) if (e.type === 'enemy') drawEnemy(e);
    drawRaiders();
    drawGetaway();
    drawDebris();
    for (const g of ghosts) {
      g.t += 1 / 60; const k = g.t / 0.9, pop = k < 0.15 ? 1 + k / 0.15 * 0.35 : 1.35 - (k - 0.15) * 0.6;
      // comic "pow" burst behind the knocked-out enemy for the first few frames
      if (k < 0.28) {
        const bk = k / 0.28, R = g.r * (1.4 + bk * 1.6), gx = g.x, gy = g.y;
        c.save(); c.translate(gx, gy); c.rotate(g.rot0 + bk * 0.4); c.globalAlpha = 1 - bk;
        c.beginPath(); for (let q = 0; q < 18; q++) { const rr = q % 2 ? R * 0.55 : R * (0.9 + ((q * 37) % 7) / 20); c.lineTo(Math.cos(q * TAU / 18) * rr, Math.sin(q * TAU / 18) * rr); } c.closePath();
        c.fillStyle = '#fff2b0'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#ff9a3c'; c.stroke();
        c.restore();
      }
      Art.draw(c, g.k, g.x + g.vx * g.t * 60, g.y - g.t * 160 + g.t * g.t * 120, g.r * pop, { t: time, pose: 'defeated', rot: g.spin * g.t * 0.4, alpha: Math.max(0, 1 - k * k), flash: Math.max(0, 1 - k * 7) });
    }
    ghosts = ghosts.filter(g => g.t < 0.9);
    for (const e of ents) if (e.type === 'hero') drawHero(e);
    for (const p of players) drawQueueAndSling(p);
    FX.drawWorld(c);
    BG.drawWorldFront(c, cam, level.width);
    c.restore();
    BG.drawOverlay(c, W, H);
    // slow-motion finishers get cinematic letterbox bars and the focus pulled to the target
    const bossIntro = !!(level.boss && bossEnt && levelTime > 0.5 && levelTime < 3.6 && state === 'play');
    const cineWant = (slowmo > 0 && state === 'play') || bossIntro;
    cineK += ((cineWant ? 1 : 0) - cineK) * Math.min(1, (cineWant ? 6 : 3) / 60);
    const cineOn = cineK > 0.4; if (cineOn !== cineCls) { cineCls = cineOn; document.body.classList.toggle('cine', cineOn); }
    if (cineK > 0.01) {
      const bh = H * 0.085 * (1 - Math.pow(1 - cineK, 3));
      c.fillStyle = '#05070c'; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh);
      const fp = cam.focus || (bossIntro && bossEnt && bossEnt.body.position);
      if (Post.enabled && fp) { const fs = toScreen(fp.x, fp.y); Post.focus(fs.x, fs.y, cineK * (bossIntro ? 0.7 : 1)); }
    }
    emitPostFx();
    drawPlayerTags();
    drawCombo();
    drawWind();
    FX.drawScreen(c, W, H);
  }

  // Feed the GPU compositor: dynamic lights and shockwaves in screen space
  function emitPostFx() {
    if (!Post.enabled) return;
    const z = cam.zoom, t = time;
    for (const l of FX.lightList) {
      const s = toScreen(l.x, l.y), k = 1 - l.t / l.dur;
      const m = l.color.match(/rgba\((\d+),(\d+),(\d+)/);
      const col = m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [1, 0.85, 0.6];
      Post.light(s.x, s.y, l.r * z * 1.1, col, 1.6 * k);
    }
    for (const r of FX.ringList) {
      if (r.r < 140) continue;
      const s = toScreen(r.x, r.y), k = r.t / r.dur;
      Post.shock(s.x, s.y, r.r * z * (1 - Math.pow(1 - k, 3)), (1 - k) * 0.9);
      if (r.r >= 150 && k < 0.35) Post.zoomBlur(s.x, s.y, 0.9 * (1 - k / 0.35));
    }
    for (const e of ents) {
      const p = e.body.position, s = toScreen(p.x, p.y);
      if (e.type === 'enemy' && e.k === 'coal') Post.light(s.x, s.y - e.r * z * 0.6, 150 * z, [1, 0.45, 0.1], 0.9 + Math.sin(t * 17 + e.body.id) * 0.25);
      else if (e.type === 'enemy' && e.def.boss && e.talk > 0) Post.light(s.x, s.y, e.r * 2.6 * z, [1, 0.2, 0.15], 0.7 * Math.min(1, e.talk));
      else if (e.type === 'enemy' && e.frozen > 0) Post.light(s.x, s.y, e.r * 2.2 * z, [0.5, 0.85, 1], 0.5);
      else if (e.mat === 'tnt') Post.light(s.x, s.y - 30 * z, 90 * z, [1, 0.8, 0.3], 0.55 + Math.random() * 0.35);
      else if (e.mat === 'gift') Post.light(s.x, s.y, 70 * z, [1, 0.95, 0.7], 0.25 + Math.sin(t * 3 + e.body.id) * 0.12);
      else if (e.type === 'hero' && !e.done && e.k !== 'crumb') {
        const col = { ornament: [0.3, 0.95, 1], reindeer: [1, 0.8, 0.4], santa: [1, 0.4, 0.35], snowman: [0.6, 0.9, 1], nutcracker: [1, 0.85, 0.3] }[e.k] || [1, 0.95, 0.85];
        const boost = (e.dash > 0 || e.chomp > 0 || e.slam) ? 1.3 : 0.45;
        Post.light(s.x, s.y, e.r * 4 * z, col, boost);
      }
    }
    if (level && level.boss && portalX > 0 && outcome !== 'win') {
      const ps = toScreen(portalX, GROUND - 140);
      Post.light(ps.x, ps.y, 290 * z, [0.76, 0.25, 1.0], 0.85 + Math.sin(t * 5) * 0.2);
    }
    for (const r of raiders) {
      const rs = toScreen(r.x, r.y);
      Post.light(rs.x, rs.y, (r.kind === 'sleigh' ? 210 : 135) * z, r.kind === 'sleigh' ? [0.85, 0.3, 1.0] : [1.0, 0.65, 0.25], 0.65);
    }
  }
  function drawDecals() {
    const indoor = !!BG.WORLDS[BG.world]?.indoors;
    for (const d of decals) {
      d.t += 1 / 60;
      const a = Math.min(1, d.t * 6) * (d.t > 25 ? Math.max(0, 1 - (d.t - 25) / 5) : 1);
      if (a <= 0) continue;
      c.save(); c.translate(d.x, GROUND + 3); c.scale(1, 0.2);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, d.r);
      if (d.kind === 'dent' && indoor) { g.addColorStop(0, `rgba(40,18,6,${0.3 * a})`); g.addColorStop(1, 'rgba(40,18,6,0)'); }
      else if (d.kind === 'dent') { g.addColorStop(0, `rgba(60,80,120,${0.32 * a})`); g.addColorStop(0.6, `rgba(90,110,150,${0.16 * a})`); g.addColorStop(0.85, `rgba(255,255,255,${0.35 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); }
      else if (indoor) { g.addColorStop(0, `rgba(18,8,2,${0.72 * a})`); g.addColorStop(0.55, `rgba(40,16,4,${0.45 * a})`); g.addColorStop(1, 'rgba(40,16,4,0)'); }
      else { g.addColorStop(0, `rgba(30,22,26,${0.62 * a})`); g.addColorStop(0.45, `rgba(70,60,70,${0.35 * a})`); g.addColorStop(0.75, `rgba(190,210,235,${0.18 * a})`); g.addColorStop(1, 'rgba(190,210,235,0)'); }
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, d.r, 0, TAU); c.fill();
      // embers glowing in the scorch for a few seconds
      if (d.t < 6 && d.kind !== 'dent') {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 7; i++) {
          const ex = Math.sin(d.seed + i * 2.3) * d.r * 0.5, ey = Math.cos(d.seed * 1.7 + i * 1.9) * d.r * 0.4;
          const fl = (0.5 + 0.5 * Math.sin(time * (7 + i) + i)) * (1 - d.t / 6) * a;
          c.fillStyle = `rgba(255,${120 + i * 12},40,${(0.6 * fl).toFixed(3)})`; c.beginPath(); c.arc(ex, ey, 6 + (i % 3) * 3, 0, TAU); c.fill();
        }
      }
      c.restore();
    }
  }
  function drawGroundShadows() {
    const shRgb = { village: '12,28,68', workshop: '26,10,3', forest: '8,30,58', square: '22,14,44' }[BG.world] || '12,24,54';
    const shadow = (x, w, h, a) => {
      if (a <= 0.01 || w <= 1) return;
      const g = c.createRadialGradient(x, GROUND + 2, w * 0.08, x, GROUND + 2, w);
      g.addColorStop(0, `rgba(${shRgb},${Math.min(0.46, a).toFixed(3)})`);
      g.addColorStop(0.65, `rgba(${shRgb},${Math.min(0.24, a * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(${shRgb},0)`);
      c.save(); c.translate(x, GROUND + 2); c.scale(1, h / w);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, w, 0, TAU); c.fill();
      c.restore();
    };
    // Slingshot pedestals, waiting hero queues, and cheering spectators
    for (const p of players) {
      shadow(p.sling.x, 72, 14, 0.38);
      p.queue.forEach((k, i) => {
        if (mode === 'versus' && p.i === 1 && players[0].sling === p.sling) return;
        const x = p.sling.x - 70 - i * 52, hr = HEROES[k].r * 0.85;
        const hop = Math.max(0, Math.sin(time * 3 + i * 1.3)) * 10;
        shadow(x, hr * (1.05 - hop * 0.012), 7, 0.28 * (1 - hop / 45));
      });
    }
    [-60, -10, 40, 470, 520, 575].forEach(x => shadow(x, 22, 5.5, 0.24));
    // Physics entities near the stage ground + warm floor light pools for glowing items
    for (const e of ents) {
      if (e.removed || !e.body || e.ice) continue;
      const bd = e.body.bounds, bot = bd.max.y, dist = GROUND - bot;
      if (dist > -28 && dist < 150) {
        const k = Math.max(0, 1 - Math.max(0, dist) / 150);
        const hw = Math.max(18, (bd.max.x - bd.min.x) * (0.56 + (1 - k) * 0.18));
        const cx = (bd.min.x + bd.max.x) / 2;
        shadow(cx, hw, Math.min(18, Math.max(6, hw * 0.16)), (e.def?.boss ? 0.44 : e.type === 'plat' ? 0.36 : 0.32) * k * k);
        if ((e.k === 'coal' || e.mat === 'tnt' || e.mat === 'gift') && k > 0.35) {
          c.save(); c.globalCompositeOperation = 'lighter';
          const col = e.k === 'coal' ? '255,120,30' : e.mat === 'tnt' ? '255,195,70' : '255,230,130';
          const lg = c.createRadialGradient(cx, GROUND + 2, 4, cx, GROUND + 2, hw * 1.6);
          lg.addColorStop(0, `rgba(${col},${(0.22 * k).toFixed(3)})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
          c.translate(cx, GROUND + 2); c.scale(1, 0.24);
          c.fillStyle = lg; c.beginPath(); c.arc(0, 0, hw * 1.6, 0, TAU); c.fill();
          c.restore();
        }
      }
    }
  }
  function drawTrails() {
    for (let i = 0; i < 2; i++) Meta.drawTrail(c, lastTrail[i], i, time);
  }
  function drawEscapePortal() {
    if (!level || !level.boss || !portalX || outcome === 'win') return;
    const py = GROUND - 148;
    const im = Assets.img.escape_portal;
    c.save();
    // Glowing purple ground shadow pool
    c.globalCompositeOperation = 'lighter';
    const pg = c.createRadialGradient(portalX, GROUND + 2, 10, portalX, GROUND + 2, 145);
    pg.addColorStop(0, 'rgba(195,85,255,0.42)'); pg.addColorStop(1, 'rgba(90,10,160,0)');
    c.save(); c.translate(portalX, GROUND + 2); c.scale(1, 0.22);
    c.fillStyle = pg; c.beginPath(); c.arc(0, 0, 145, 0, TAU); c.fill(); c.restore();

    // Swirling outer vortex halo
    const vg = c.createRadialGradient(portalX, py, 16, portalX, py, 175);
    vg.addColorStop(0, 'rgba(210,115,255,0.55)'); vg.addColorStop(0.6, 'rgba(115,25,190,0.22)'); vg.addColorStop(1, 'rgba(30,0,60,0)');
    c.fillStyle = vg; c.beginPath(); c.arc(portalX, py, 175, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';

    // Spinning arcane rings
    c.strokeStyle = 'rgba(220,145,255,0.65)'; c.lineWidth = 3.5;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(portalX, py, 82 + i * 22, time * (2.4 - i * 0.8) + i, time * (2.4 - i * 0.8) + i + 2.2);
      c.stroke();
    }
    if (im) {
      const h = 305 * (1 + Math.sin(time * 3.6) * 0.024), w = h * im.width / im.height;
      c.drawImage(im, portalX - w / 2, GROUND + 12 - h, w, h);
    }
    // Floating "ESCAPE PORTAL" directional callout
    if (bossEnt && !bossEnt.dead) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 6);
      c.globalAlpha = pulse;
      c.font = '22px "Lilita One", Impact'; c.textAlign = 'center';
      c.strokeStyle = '#1b062e'; c.lineWidth = 5;
      c.strokeText('🌀 ESCAPE PORTAL', portalX, GROUND - 312);
      c.fillStyle = '#e5a8ff';
      c.fillText('🌀 ESCAPE PORTAL', portalX, GROUND - 312);
    }
    c.restore();
  }

  function drawRaiders() {
    for (const r of raiders) {
      c.save();
      if (r.kind === 'sleigh') {
        const im = Assets.img.krampus_sleigh;
        c.translate(r.x, r.y);
        c.rotate(r.foiled ? r.t * 7 : Math.sin(r.t * 3) * 0.06);
        if (r.vx < 0) c.scale(-1, 1); // face leftward when flying right-to-left
        if (im) {
          const h = 150, w = h * im.width / im.height;
          c.drawImage(im, -w / 2, -h / 2, w, h);
        } else {
          Art.draw(c, 'krampus', 0, 0, 56, { t: time, pose: 'laugh' });
        }
        c.restore();
        if (!r.foiled) {
          c.save(); c.font = '22px "Lilita One"'; c.textAlign = 'center';
          c.strokeStyle = '#1a0628'; c.lineWidth = 5;
          c.strokeText('🎯 SHOOT SLEIGH!', r.x, r.y - 86);
          c.fillStyle = '#ffd84a'; c.fillText('🎯 SHOOT SLEIGH!', r.x, r.y - 86);
          c.restore();
        }
      } else {
        // Rope & hook while snatching a present
        if (r.phase === 'work' && r.role === 'snatch' && r.target && !r.target.dead) {
          const tp = r.target.body.position;
          c.strokeStyle = '#d8b07a'; c.lineWidth = 3.5;
          c.beginPath(); c.moveTo(r.x, r.y + 52); c.lineTo(tp.x, tp.y - 16); c.stroke();
          // Countdown progress ring around the gift
          const k = clamp(r.workT / r.workDur, 0, 1);
          c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.45)';
          c.beginPath(); c.arc(tp.x, tp.y, 38, 0, TAU); c.stroke();
          c.strokeStyle = k > 0.65 ? '#ff4a6a' : '#ffd84a';
          c.beginPath(); c.arc(tp.x, tp.y, 38, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
        } else if (r.phase === 'work' && r.role === 'sabotage') {
          const k = clamp(r.workT / r.workDur, 0, 1);
          c.lineWidth = 5; c.strokeStyle = '#ff6a6a';
          c.beginPath(); c.arc(r.x, r.y + 10, 64, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
        }
        // Carried stolen present under basket
        if (r.stolenColor) {
          const gim = Assets.img[r.stolenColor];
          if (gim) c.drawImage(gim, r.x - 24, r.y + 62, 48, 48);
        }
        const im = Assets.img.imp_balloon;
        c.translate(r.x, r.y);
        c.rotate(Math.sin(r.t * 2.6) * 0.07);
        if (im) {
          const h = 168, w = h * im.width / im.height;
          c.drawImage(im, -w / 2, -h / 2, w, h);
        } else {
          Art.draw(c, 'imp', 0, 20, 32, { t: time, pose: 'laugh' });
        }
        c.restore();
      }
    }
  }

  function drawGetaway() {
    if (!getaway || !getaway.ent || getaway.ent.dead) return;
    const tp = getaway.ent.body.position, bx = getaway.x, by = getaway.y;
    const k = clamp(getaway.t / getaway.dur, 0, 1);
    c.save();
    // Extraction cable
    c.strokeStyle = '#e8c488'; c.lineWidth = 3.5; c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(bx, by + 58); c.lineTo(tp.x, tp.y - getaway.ent.r); c.stroke();
    c.setLineDash([]);
    // Balloon sprite
    const im = Assets.img.imp_balloon;
    c.save(); c.translate(bx, by); c.rotate(Math.sin(time * 3) * 0.07);
    if (im) { const h = 160, w = h * im.width / im.height; c.drawImage(im, -w / 2, -h / 2, w, h); }
    c.restore();
    // Urgent radial timer around last enemy
    const rad = getaway.ent.r + 18;
    c.lineWidth = 7; c.strokeStyle = 'rgba(10,16,36,0.6)';
    c.beginPath(); c.arc(tp.x, tp.y, rad, 0, TAU); c.stroke();
    c.strokeStyle = k > 0.65 ? '#ff4a6a' : '#ffc93c';
    c.beginPath(); c.arc(tp.x, tp.y, rad, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
    c.font = '22px "Lilita One", Impact'; c.textAlign = 'center';
    c.strokeStyle = '#120824'; c.lineWidth = 5;
    const rem = Math.max(1, Math.ceil(getaway.dur - getaway.t));
    const lbl = `🎈 GETAWAY ${rem}s`;
    c.strokeText(lbl, bx, by - 90);
    c.fillStyle = k > 0.65 ? '#ff7a8a' : '#ffe066';
    c.fillText(lbl, bx, by - 90);
    c.restore();
  }

  function drawCrowd() {
    // Expressive penguin & elf spectators behind the slingshots: lean back during pull, track flyers, wave pennants & gasp on misses!
    const xs = [-60, -10, 40, 470, 520, 575];
    const p0 = players[0], pullK = p0 && p0.pull ? Vector.magnitude(p0.pull) / MAXPULL : 0;
    const flyer = ents.find(e => e.type === 'hero' && !e.done && !e.firstHit);
    xs.forEach((x, i) => {
      const jump = cheerCrowd > 0 ? Math.abs(Math.sin(time * 12 + i)) * 42 * Math.min(1, cheerCrowd) : Math.abs(Math.sin(time * 2.2 + i)) * 3.5;
      let lx = 1, ly = -0.25;
      if (flyer) {
        const dx = flyer.body.position.x - x, dy = flyer.body.position.y - (GROUND - 22), m = Math.hypot(dx, dy) || 1;
        lx = dx / m; ly = dy / m;
      }
      const lean = pullK > 0.05 ? -pullK * 0.22 : 0;
      const pose = cheerCrowd > 0 ? 'cheer' : gaspCrowd > 0 ? 'dizzy' : undefined;
      const sy = GROUND - 22 - jump;
      Art.draw(c, i % 2 ? 'elf' : 'penguin', x, sy, 20, {
        t: time, pose, rot: lean, blink: (Math.sin(time * 0.7 + i * 3) > 0.98) ? 1 : 0,
        look: { x: lx, y: ly }, squash: { x: 1 + (jump > 10 ? -0.08 : 0.05), y: 1 + (jump > 10 ? 0.1 : -0.05) },
      });
      if (cheerCrowd > 0 && i % 2 === 0) {
        // Festive mini pennant waved in the air
        c.save(); c.translate(x + 14, sy - 16); c.rotate(Math.sin(time * 16 + i) * 0.35);
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -14); c.stroke();
        c.fillStyle = i === 0 || i === 4 ? '#ff4a5a' : '#ffc93c';
        c.beginPath(); c.moveTo(0, -14); c.lineTo(15, -9); c.lineTo(0, -4); c.closePath(); c.fill();
        c.restore();
      }
    });
  }
  function drawSlingBack(p) {
    const s = p.sling;
    c.save(); c.translate(s.x, GROUND);
    const im = Assets.img.slingshot;
    if (im) {
      const h = 226, w = h * im.width / im.height, f = Meta.slingFilter(time);
      if (f !== 'none') c.filter = f;
      c.drawImage(im, -w / 2, -h + 11, w, h);
      c.filter = 'none';
    } else {
      c.lineCap = 'round';
      const stripe = (x1, y1, x2, y2, wid) => { c.lineWidth = wid; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([14, 14]); c.strokeStyle = '#d6293a'; c.stroke(); c.setLineDash([]); };
      stripe(0, 0, 0, -110, 24); stripe(0, -110, -38, -185, 20); stripe(0, -110, 38, -185, 20);
      c.fillStyle = '#2fae4e'; c.beginPath(); c.ellipse(-14, -112, 22, 10, -0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(14, -112, 22, 10, 0.5, 0, TAU); c.fill();
      [-8, 0, 8].forEach((x, i) => { c.fillStyle = '#d6293a'; c.beginPath(); c.arc(x, -104 + (i === 1 ? -6 : 0), 6, 0, TAU); c.fill(); });
    }
    c.restore();
    // back leather elastic band attached to right fork collar
    const a = anchor(p), pos = p.pull ? Vector.add(a, p.pull) : a;
    const fx = im ? 52 : 36, fy = im ? -2 : -10;
    if (p.loaded) {
      c.save(); c.lineCap = 'round';
      c.strokeStyle = '#3b1908'; c.lineWidth = 10.5; c.beginPath(); c.moveTo(s.x + fx, s.y + fy); c.lineTo(pos.x, pos.y); c.stroke();
      c.strokeStyle = '#7d3f1a'; c.lineWidth = 5.5; c.beginPath(); c.moveTo(s.x + fx, s.y + fy); c.lineTo(pos.x, pos.y); c.stroke();
      c.restore();
    }
  }
  function drawQueueAndSling(p) {
    const a = anchor(p);
    // queue standing behind the sling, bouncing with excitement
    p.queue.forEach((k, i) => {
      if (mode === 'versus' && p.i === 1 && players[0].sling === p.sling) return;
      const x = p.sling.x - 70 - i * 52 - (mode === 'coop' && p.i === 0 ? 0 : 0), hr = HEROES[k].r * 0.85;
      const hop = Math.max(0, Math.sin(time * 3 + i * 1.3)) * 10;
      Art.draw(c, k, x, GROUND - hr - hop, hr, { t: time, lit: true, pose: cheerCrowd > 0 ? 'cheer' : undefined, blink: Math.sin(time * 0.9 + i * 2) > 0.97 ? 1 : 0, look: { x: 1, y: 0 }, squash: { x: 1 + (hop < 2 ? 0.08 : -0.04), y: 1 - (hop < 2 ? 0.08 : -0.06) } });
    });
    if (mode === 'versus' && p.i === 1) {
      // in versus, show P2's queue mirrored on the left edge
      p.queue.forEach((k, i) => { const x = 40 + i * 44, hr = HEROES[k].r * 0.7; Art.draw(c, k, x, GROUND - hr - 140, hr, { t: time, alpha: 0.85 }); });
    }
    if (p.loaded) {
      const hr = HEROES[p.loaded].r;
      if (p.loadAnim > 0) p.loadAnim = Math.max(0, p.loadAnim - 0.05);
      const pos = p.pull ? Vector.add(a, p.pull) : { x: a.x, y: a.y - Math.abs(Math.sin(time * 4)) * 4 };
      const fromX = p.sling.x - 70, la = p.loadAnim;
      const hx = pos.x * (1 - la) + fromX * la, hy = pos.y * (1 - la) + (GROUND - hr) * la - Math.sin(la * Math.PI) * 120;
      const pullK = p.pull ? Vector.magnitude(p.pull) / MAXPULL : 0;
      // faint previous-shot ghost arc + live predictive aim arc
      if (p.prevPull && (p.pull || shotsUsed > 0)) drawGhostAim(p, a);
      if (p.pull && Vector.magnitude(p.pull) > 22) drawAim(p, a);
      Art.draw(c, p.loaded, hx, hy, hr, { t: time, lit: true, pose: pullK > 0.3 ? 'yell' : (Math.sin(time * 0.8 + p.i) > 0.97 ? 'blink' : 'idle'), look: { x: 1, y: -0.2 }, squash: { x: 1 + pullK * 0.18, y: 1 - pullK * 0.14 }, rot: p.pull ? Math.atan2(-p.pull.y, -p.pull.x) * 0.3 : 0 });
      // front leather band + stitched pouch attached to left fork collar
      const fx = Assets.img.slingshot ? 52 : 36, fy = Assets.img.slingshot ? -2 : -10;
      c.save(); c.lineCap = 'round';
      c.strokeStyle = '#3b1908'; c.lineWidth = 11.5; c.beginPath(); c.moveTo(p.sling.x - fx, p.sling.y + fy); c.lineTo(hx - hr * 0.6, hy); c.stroke();
      c.strokeStyle = '#8d481e'; c.lineWidth = 6; c.beginPath(); c.moveTo(p.sling.x - fx, p.sling.y + fy); c.lineTo(hx - hr * 0.6, hy); c.stroke();
      if (p.pull) {
        const pang = Math.atan2(p.pull.y, p.pull.x);
        c.translate(hx - hr * 0.52, hy); c.rotate(pang);
        c.fillStyle = '#4e240e'; c.strokeStyle = '#261005'; c.lineWidth = 2.5;
        c.beginPath(); c.ellipse(0, 0, 11, hr * 0.72, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(0, -hr * 0.42, 2.5, 0, TAU); c.arc(0, hr * 0.42, 2.5, 0, TAU); c.fill();
      }
      c.restore();
    } else {
      const bx = Assets.img.slingshot ? 52 : 36, fy = Assets.img.slingshot ? -2 : -9;
      c.save(); c.lineCap = 'round';
      // the empty band wobbles after a shot (damped vibration)
      p.twang = Math.max(0, (p.twang || 0) - 1 / 60 * 1.6);
      const tw = Math.sin(time * 48) * p.twang * p.twang * 34, cy = p.sling.y + 18 + tw, cxw = p.sling.x + tw * 0.4;
      c.strokeStyle = '#3b1908'; c.lineWidth = 9.5; c.beginPath(); c.moveTo(p.sling.x - bx, p.sling.y + fy); c.quadraticCurveTo(cxw, cy, p.sling.x + bx, p.sling.y + fy); c.stroke();
      c.strokeStyle = '#85431c'; c.lineWidth = 5; c.beginPath(); c.moveTo(p.sling.x - bx, p.sling.y + fy); c.quadraticCurveTo(cxw, cy, p.sling.x + bx, p.sling.y + fy); c.stroke();
      c.restore();
    }
  }
  function drawGhostAim(p, a) {
    const v = Vector.mult(p.prevPull, -VMAX / MAXPULL), wNow = effWind();
    let x = a.x, y = a.y, vx = v.x, vy = v.y;
    c.save();
    for (let i = 0; i < 66; i++) {
      vy += GSTEP; vx += wNow * 0.75; x += vx; y += vy;
      if (y > GROUND) break;
      if (i % 3 === 0) {
        const k = i / 66;
        c.globalAlpha = (1 - k) * (p.pull ? 0.24 : 0.14);
        c.fillStyle = '#dceaff';
        c.beginPath(); c.arc(x, y, 5.5 * (1 - k * 0.45), 0, TAU); c.fill();
      }
    }
    c.restore();
  }
  // first solid thing the predicted arc would touch (block / enemy / platform), using cheap AABB tests
  const HERO_TINT = { santa: '255,120,110', elf: '120,255,150', reindeer: '255,200,140', gingerbread: '255,190,120', snowman: '190,235,255', penguin: '170,210,255', nutcracker: '255,210,120', ornament: '140,255,230', candycane: '255,150,170' };
  function aimHit(x, y) {
    for (const e of ents) {
      if (e.removed || !e.body || (e.type !== 'block' && e.type !== 'enemy' && e.type !== 'plat')) continue;
      const bb = e.body.bounds;
      if (x > bb.min.x && x < bb.max.x && y > bb.min.y && y < bb.max.y) return true;
    }
    return false;
  }
  function drawAim(p, a) {
    const v = Vector.mult(p.pull, -VMAX / MAXPULL), wNow = effWind();
    let x = a.x, y = a.y, vx = v.x, vy = v.y;
    const n = settings.aim ? 80 : 30, pts = [[x, y, 0]];
    let hit = null;
    for (let i = 0; i < n * 3; i++) {
      vy += GSTEP; vx += wNow * 0.75; x += vx; y += vy;
      if (y > GROUND) { hit = { x, y: GROUND, ground: true }; break; }
      if (i > 4 && aimHit(x, y)) { hit = { x, y }; break; }
      if (i % 3 === 0) pts.push([x, y, i / (n * 3)]);
    }
    const col = p.i ? [90, 180, 255] : [255, 216, 74], cs = `${col[0]},${col[1]},${col[2]}`;
    const pullK = Math.min(1, Vector.magnitude(p.pull) / MAXPULL);
    const S = clamp(0.62 / cam.zoom, 1, 2.4);   // keep the guide a steady size on screen at any zoom
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    // glowing tapered ribbon: wide soft halo + bright thin core, fading with distance
    c.globalCompositeOperation = 'lighter';
    for (let i = 1; i < pts.length; i++) {
      const k = pts[i][2], fade = 1 - k;
      c.strokeStyle = `rgba(${cs},${(0.16 * fade).toFixed(3)})`; c.lineWidth = 18 * S * (1 - k * 0.6);
      c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke();
      c.strokeStyle = `rgba(255,255,255,${(0.5 * fade).toFixed(3)})`; c.lineWidth = 2.6 * S * (1 - k * 0.5);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    // beads that march along the arc toward the target
    const ph = (time * 2.2) % 1;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1, k] = pts[i];
      const bx = x0 + (x1 - x0) * ph, by = y0 + (y1 - y0) * ph;
      if (i % 2) continue;
      const rr = 7.5 * S * (1 - k * 0.55);
      c.globalAlpha = (1 - k) * 0.95; c.fillStyle = `rgb(${cs})`; c.strokeStyle = '#1a1030'; c.lineWidth = 3;
      c.beginPath(); c.arc(bx, by, rr, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(bx - rr * 0.3, by - rr * 0.3, rr * 0.3, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    // impact reticle where the shot would first connect
    if (hit) {
      const pulse = 1 + Math.sin(time * 9) * 0.08, R = (hit.ground ? 22 : 28) * pulse * S;
      c.save(); c.translate(hit.x, hit.y);
      if (hit.ground) c.scale(1, 0.35);
      c.strokeStyle = 'rgba(10,16,40,.55)'; c.lineWidth = 7 * S; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.rotate(time * 1.6); c.strokeStyle = `rgb(${cs})`; c.lineWidth = 3.2 * S; c.setLineDash([11 * S, 8 * S]);
      c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); c.setLineDash([]);
      if (!hit.ground) for (let q = 0; q < 4; q++) { c.rotate(TAU / 4); c.beginPath(); c.moveTo(R * 0.45, 0); c.lineTo(R * 0.8, 0); c.stroke(); }
      c.restore();
    }
    // launch power ring around the pouch: fills up and warms to red at full draw
    const pr = 46, hot = `rgb(255,${Math.round(220 - pullK * 150)},${Math.round(90 - pullK * 60)})`;
    c.lineWidth = 6; c.strokeStyle = 'rgba(10,16,40,.45)'; c.beginPath(); c.arc(a.x, a.y, pr, 0, TAU); c.stroke();
    c.strokeStyle = hot; c.lineWidth = 4.5; c.beginPath(); c.arc(a.x, a.y, pr, -Math.PI / 2, -Math.PI / 2 + TAU * pullK); c.stroke();
    if (pullK > 0.98) { c.globalAlpha = 0.5 + 0.5 * Math.sin(time * 20); c.lineWidth = 10; c.strokeStyle = 'rgba(255,120,60,.5)'; c.beginPath(); c.arc(a.x, a.y, pr + 5, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    c.restore();
  }
  function drawHero(e) {
    const b = e.body, v = b.velocity, sp = Vector.magnitude(v);
    if (e.k === 'crumb') { c.fillStyle = '#c26b2a'; c.beginPath(); c.arc(b.position.x, b.position.y, e.r, 0, TAU); c.fill(); return; }
    // tapered ribbon trail of recent positions + speed lines while the hero is flying fast
    const tr = e.ribbon || (e.ribbon = []);
    if (!e.firstHit && sp > 3) { tr.push(b.position.x, b.position.y); if (tr.length > 56) tr.splice(0, 2); }
    else if (tr.length) tr.splice(0, 4);
    if (tr.length >= 6) {
      // drawn normally (not additively) so it still reads against bright snow: coloured body + white core
      c.save(); c.lineCap = 'round';
      const tint = HERO_TINT[e.k] || '255,240,210', nseg = tr.length / 2;
      for (let i = 1; i < nseg; i++) {
        const k = i / nseg;
        c.strokeStyle = `rgba(${tint},${(0.5 * k * k).toFixed(3)})`; c.lineWidth = e.r * (0.2 + 1.1 * k);
        c.beginPath(); c.moveTo(tr[i * 2 - 2], tr[i * 2 - 1]); c.lineTo(tr[i * 2], tr[i * 2 + 1]); c.stroke();
        c.strokeStyle = `rgba(255,255,255,${(0.6 * k * k).toFixed(3)})`; c.lineWidth = e.r * (0.08 + 0.4 * k); c.stroke();
      }
      c.restore();
    }
    if (!e.firstHit && sp > 13) {
      const ang0 = Math.atan2(v.y, v.x), k = Math.min(1, (sp - 13) / 12);
      c.save(); c.translate(b.position.x, b.position.y); c.rotate(ang0); c.strokeStyle = 'rgba(70,95,150,.5)'; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const seed = Math.sin(i * 91.7 + Math.floor(time * 24) * 13.1) * 0.5 + 0.5, oy = (i - 2) * e.r * 0.55 + (seed - 0.5) * e.r * 0.4;
        const L = e.r * (1.6 + seed * 2.2) * k, x0 = -e.r * (1.3 + seed);
        c.globalAlpha = 0.35 + seed * 0.4; c.lineWidth = 1.5 + seed * 1.5;
        c.beginPath(); c.moveTo(x0, oy); c.lineTo(x0 - L, oy); c.stroke();
      }
      c.restore();
    }
    const st = Math.min(0.25, sp / 120);
    const ang = Math.atan2(v.y, v.x);
    const alpha = e.fade != null ? Math.max(0, e.fade / 0.5) : 1;
    c.save(); c.translate(b.position.x, b.position.y); c.rotate(e.firstHit ? 0 : ang); c.scale(1 + st, 1 - st * 0.7); c.rotate(e.firstHit ? 0 : -ang);
    const hpose = e.firstHit ? 'dizzy' : (e.slam || e.dash > 0 || e.chomp > 0 || (e.used && e.flight - (e.usedAt || 0) < 0.5)) ? 'yell' : 'fly';
    Art.draw(c, e.k, 0, 0, e.r, { t: time, lit: true, pose: hpose, rot: e.firstHit ? b.angle : 0, look: { x: Math.sign(v.x) || 1, y: 0 }, alpha });
    if (e.chomp > 0 || e.dash > 0 || e.slam) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; c.fillStyle = e.chomp > 0 ? '#ffd84a' : e.slam ? '#ff6a6a' : '#ffe8a0'; c.beginPath(); c.arc(0, 0, e.r * 1.5, 0, TAU); c.fill(); }
    c.restore();
    // "TAP!" hint while special is available
    if (!e.used && !e.firstHit && !e.child && e.flight > 0.15 && e.flight < 1.6 && levelIdx < 12 && HEROES[e.k]) {
      c.save(); c.font = '30px "Lilita One", Impact'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = '#0a1a3a'; c.globalAlpha = 0.5 + 0.5 * Math.sin(time * 12);
      c.strokeText('TAP!', b.position.x, b.position.y - e.r - 26); c.fillStyle = '#ffd84a'; c.fillText('TAP!', b.position.x, b.position.y - e.r - 26); c.restore();
    }
  }
  function drawEnemy(e) {
    const b = e.body, p = b.position;
    const bob = Math.sin(e.bob) * 0.04, sh = e.hitShake * 6;
    if (e.def.boss) {
      // Stolen Christmas Gift Sack slung on boss's back as they march for the portal!
      c.save();
      const walkBob = (e.staggerT > 0 || e.marchPause > 0) ? 0 : Math.sin(time * 7.5) * 6;
      c.translate(p.x - e.r * 0.56, p.y - e.r * 0.08 + walkBob);
      c.rotate(-0.24 + Math.sin(time * 4) * 0.05);
      const sg = c.createRadialGradient(-8, -8, 6, 0, 0, e.r * 0.58);
      sg.addColorStop(0, '#d83246'); sg.addColorStop(1, '#6e0d1c');
      c.fillStyle = sg; c.strokeStyle = '#ffd36a'; c.lineWidth = 3.5;
      c.beginPath(); c.ellipse(0, 0, e.r * 0.48, e.r * 0.56, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#2fae4e'; c.fillRect(-14, -e.r * 0.62, 24, 18);
      c.fillStyle = '#ffd36a'; c.fillRect(-4, -e.r * 0.62, 5, 18);
      c.restore();
      // Boss enrage aura (<50% HP) and minion-summon telegraph ring
      if (e.hp < e.maxHp * 0.55) {
        c.save(); c.globalCompositeOperation = 'lighter';
        const pulse = 0.22 + 0.1 * Math.sin(time * 7);
        const ag = c.createRadialGradient(p.x, p.y, e.r * 0.4, p.x, p.y, e.r * 1.7);
        ag.addColorStop(0, `rgba(255,70,50,${pulse.toFixed(3)})`); ag.addColorStop(1, 'rgba(255,40,20,0)');
        c.fillStyle = ag; c.beginPath(); c.arc(p.x, p.y, e.r * 1.7, 0, TAU); c.fill();
        c.restore();
      }
      if (e.nextAct > 0 && e.nextAct < 0.6) {
        const tk = 1 - e.nextAct / 0.6;
        c.save(); c.strokeStyle = `rgba(255,110,90,${(1 - tk).toFixed(3)})`; c.lineWidth = 6 * (1 - tk) + 2;
        c.beginPath(); c.arc(p.x, p.y, e.r * (1.0 + tk * 1.3), 0, TAU); c.stroke(); c.restore();
      }
    }
    let look = { x: -1, y: 0 };
    const fly = ents.find(h => h.type === 'hero' && !h.done);
    if (fly) { const d = Vector.sub(fly.body.position, p); const m = Vector.magnitude(d) || 1; look = { x: d.x / m, y: d.y / m }; }
    const laugh = e.talk > 0 ? Math.abs(Math.sin(time * 18)) * e.talk : 0;
    // damped squash-and-stretch spring kicked by each hit
    if (e.flash > (e.lastFlash || 0) + 0.15) e.sqV = (e.sqV || 0) - 5 - e.flash * 4;
    e.lastFlash = e.flash; e.sqV = (e.sqV || 0) + (-(e.sqA || 0) * 220 - e.sqV * 11) / 60; e.sqA = (e.sqA || 0) + e.sqV / 60;
    const sqA = Math.max(-0.3, Math.min(0.3, e.sqA || 0));
    const near = fly && Vector.magnitude(Vector.sub(fly.body.position, p)) < 520;
    const vpose = e.flash > 0.35 ? 'hurt' : e.talk > 0.05 ? (Math.sin(time * 16) > -0.2 ? 'laugh' : 'idle') : near ? 'scared' : (e.blink > 0.5 ? 'blink' : 'idle');
    Art.draw(c, e.def.art, p.x + rnd(-sh, sh), p.y + rnd(-sh, sh) - laugh * 6, e.r, {
      t: time, lit: true, pose: vpose, blink: e.blink, look, mood: 'angry', talk: laugh, flash: e.flash * 0.5, rot: e.def.boss ? 0 : b.angle,
      squash: { x: 1 + bob + laugh * 0.08 - sqA, y: 1 - bob - laugh * 0.05 + sqA }, flip: look.x > 0 && Assets.img[e.def.art] ? true : false,
    });
    if (e.def.boss && e.staggerT > 0) {
      c.save();
      for (let i = 0; i < 4; i++) {
        const a = time * 5.5 + i * TAU / 4;
        const sx = p.x + Math.cos(a) * e.r * 0.68, sy = p.y - e.r * 1.05 + Math.sin(a) * 12;
        c.fillStyle = '#ffe066'; c.font = '24px "Lilita One"'; c.textAlign = 'center';
        c.fillText('★', sx, sy);
      }
      c.restore();
    }
    if (e.frozen > 0) { c.save(); c.globalAlpha = 0.45; c.fillStyle = '#bfe9ff'; c.beginPath(); c.arc(p.x, p.y, e.r * 1.1, 0, TAU); c.fill(); c.restore(); }
    // health ring for damaged enemies
    if (e.hp < e.maxHp && !e.def.boss) { c.save(); c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(p.x, p.y, e.r + 8, 0, TAU); c.stroke(); c.strokeStyle = e.hp / e.maxHp > 0.5 ? '#7dff9a' : '#ff6a6a'; c.beginPath(); c.arc(p.x, p.y, e.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * e.hp / e.maxHp); c.stroke(); c.restore(); }
  }
  // Repeating material textures. These used to be createPattern() fills, but in Chrome a
  // scaled image-pattern fill silently demotes the whole game canvas to CPU rendering for the
  // rest of the session (it ran at ~12 fps on an RTX 3060 Ti). Tiling drawImage calls inside the
  // existing clip looks identical and stays on the GPU.
  const texImg = key => (key && Assets.img[key]) || null;
  // Cover the local rect [x0,y0]-[x1,y1] with tiles of `im` scaled by s, the grid anchored where a
  // pattern under scale(s) + translate(-ox,-oy) would put it.
  function texTiles(im, s, ox, oy, x0, y0, x1, y1) {
    const tw = im.width * s, th = im.height * s, ax = -ox * s, ay = -oy * s;
    const i0 = Math.floor((x0 - ax) / tw), i1 = Math.ceil((x1 - ax) / tw);
    const j0 = Math.floor((y0 - ay) / th), j1 = Math.ceil((y1 - ay) / th);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) c.drawImage(im, ax + i * tw, ay + j * th, tw + 0.5, th + 0.5);
  }
  function drawBlock(e) {
    const b = e.body, p = b.position;
    const sh = e.hitShake * 3;
    c.save(); c.translate(p.x + rnd(-sh, sh), p.y + rnd(-sh, sh)); c.rotate(b.angle);
    const path = () => {
      c.beginPath();
      if (e.tri) { c.moveTo(e.tri[0].x, e.tri[0].y); c.lineTo(e.tri[1].x, e.tri[1].y); c.lineTo(e.tri[2].x, e.tri[2].y); c.closePath(); }
      else if (e.ball) c.arc(0, 0, e.r, 0, TAU);
      else c.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, Math.min(8, e.w / 4, e.h / 4));
    };
    const w = e.w || (e.r || 60) * 2, h = e.h || (e.r || 60) * 2;
    if (e.mat === 'gift') drawGift(e);
    else if (e.mat === 'tnt') drawTnt(e);
    else {
      path();
      const texKey = { ice: 'tex_ice', ginger: 'tex_ginger', candy: 'tex_candy' }[e.mat];
      const tim = texImg(texKey);
      const indoor = !!BG.WORLDS[BG.world]?.indoors;
      if (tim) {
        c.save(); c.clip();
        const ox = ((e.seed || 0) * 73) % 512, oy = ((e.seed || 0) * 137) % 512;
        texTiles(tim, 0.36, ox, oy, -w / 2, -h / 2, w / 2, h / 2);
        c.restore();
      } else {
        if (e.mat === 'ice') { const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, 'rgba(230,250,255,.92)'); g.addColorStop(0.5, 'rgba(150,215,245,.85)'); g.addColorStop(1, 'rgba(90,170,220,.9)'); c.fillStyle = g; c.fill(); }
        else if (e.mat === 'ginger') { const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#c87a38'); g.addColorStop(1, '#8c491a'); c.fillStyle = g; c.fill(); }
        else if (e.mat === 'candy') {
          c.fillStyle = '#fff'; c.fill(); c.save(); c.clip(); c.fillStyle = '#d6293a';
          for (let i = -w - h; i < w + h; i += 26) { c.beginPath(); c.moveTo(i, -h / 2 - 5); c.lineTo(i + 13, -h / 2 - 5); c.lineTo(i + 13 + h, h / 2 + 5); c.lineTo(i + h, h / 2 + 5); c.fill(); }
          c.restore();
        }
      }
      // 3D tactile bevel + world-matched ambient bounce & rim tint so forts blend into each painting!
      c.save(); path(); c.clip();
      // light always comes from above in world space, so a toppled block keeps its lit top / dark underside
      const ua = b.angle, L = Math.max(w, h) / 2, ux = -Math.sin(ua) * L, uy = -Math.cos(ua) * L;
      const bev = c.createLinearGradient(ux, uy, -ux, -uy);
      if (BG.world === 'workshop') {
        bev.addColorStop(0, 'rgba(255,235,195,0.18)');
        bev.addColorStop(0.55, 'rgba(0,0,0,0)');
        bev.addColorStop(1, 'rgba(55,18,4,0.28)');
      } else if (BG.world === 'forest') {
        bev.addColorStop(0, 'rgba(175,255,238,0.22)');
        bev.addColorStop(0.5, 'rgba(0,0,0,0)');
        bev.addColorStop(1, 'rgba(10,38,72,0.26)');
      } else if (BG.world === 'square') {
        bev.addColorStop(0, 'rgba(255,220,210,0.20)');
        bev.addColorStop(0.5, 'rgba(0,0,0,0)');
        bev.addColorStop(1, 'rgba(32,18,54,0.26)');
      } else {
        bev.addColorStop(0, 'rgba(235,248,255,0.22)');
        bev.addColorStop(0.5, 'rgba(0,0,0,0)');
        bev.addColorStop(1, 'rgba(14,34,74,0.25)');
      }
      c.fillStyle = bev; c.fillRect(-w, -h, w * 2, h * 2);
      // glossy materials catch a slow specular glint that ripples across the whole fort (phase follows world x)
      if (e.mat === 'ice' || e.mat === 'candy') {
        const ph = ((time * 0.22 - p.x * 0.00055) % 1 + 1) % 1, sx = (ph * 3 - 1) * (w + h);
        if (sx > -w - h && sx < w + h) {
          const gl = c.createLinearGradient(sx - 30, -h / 2, sx + 30, h / 2);
          const a0 = e.mat === 'ice' ? 0.55 : 0.32;
          gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, `rgba(255,255,255,${a0})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
          c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(-w, -h, w * 2, h * 2); c.globalCompositeOperation = 'source-over';
        }
      }
      c.restore();

      // Crisp material borders & context-aware toppings (snow pillows outdoors, piped royal icing indoors!)
      path();
      if (e.mat === 'ice') {
        c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 2.8;
        c.beginPath(); c.moveTo(-w / 2 + 6, -h / 2 + 8); c.lineTo(-w / 2 + Math.min(w, h) * 0.6, -h / 2 + 8 + Math.min(w, h) * 0.3); c.stroke();
        c.restore(); path();
        c.strokeStyle = 'rgba(225,248,255,.88)'; c.lineWidth = 2.4; c.stroke();
      } else if (e.mat === 'ginger') {
        c.strokeStyle = '#5c2b0c'; c.lineWidth = 3; c.stroke();
        c.strokeStyle = 'rgba(255,246,230,.85)'; c.lineWidth = 2.4; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]);
      } else if (e.mat === 'candy') {
        c.strokeStyle = '#7a101d'; c.lineWidth = 2.8; c.stroke();
      }

      if (!e.tri && !e.ball && e.w > 38 && Math.abs(b.angle) < 0.48) {
        if (!indoor) {
          const capH = e.mat === 'candy' ? 6.5 : 8.5;
          const sg = c.createLinearGradient(0, -e.h / 2 - 5, 0, -e.h / 2 + capH);
          sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, BG.world === 'forest' ? '#cde9fb' : '#dce8f8');
          c.fillStyle = sg;
          c.beginPath(); c.roundRect(-e.w / 2 - 1.5, -e.h / 2 - 4.5, e.w + 3, capH, 4.5); c.fill();
        } else if (e.mat === 'ginger') {
          c.strokeStyle = '#fff5e4'; c.lineWidth = 3.2; c.lineCap = 'round';
          c.beginPath();
          for (let ix = -e.w / 2 + 8; ix <= e.w / 2 - 8; ix += 14) {
            ix === -e.w / 2 + 8 ? c.moveTo(ix, -e.h / 2 + 4) : c.quadraticCurveTo(ix - 7, -e.h / 2 + 9, ix, -e.h / 2 + 4);
          }
          c.stroke();
        }
      }
    }
    // cracks
    if (e.cracks.length) { c.save(); path(); c.clip(); c.strokeStyle = e.mat === 'ice' ? 'rgba(255,255,255,.9)' : 'rgba(40,10,0,.7)'; c.lineWidth = 2.5; for (const cr of e.cracks) { c.beginPath(); cr.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } c.restore(); }
    if (e.frozen > 0) { path(); c.fillStyle = 'rgba(180,230,255,.45)'; c.fill(); c.strokeStyle = '#e9fbff'; c.lineWidth = 3; c.stroke(); }
    if (e.flash > 0) { path(); c.fillStyle = `rgba(255,255,255,${e.flash * 0.6})`; c.fill(); }
    c.restore();
  }
  function drawGift(e) {
    const im = Assets.img[e.color], s = e.w;
    if (im) { c.drawImage(im, -s * 0.62, -s * 0.72, s * 1.24, s * 1.34); return; }
    const col = { gift_red: '#d6293a', gift_green: '#2fae4e', gift_blue: '#2a7be0' }[e.color];
    c.fillStyle = col; c.fillRect(-s / 2, -s / 2, s, s);
    c.fillStyle = '#ffc93c'; c.fillRect(-s * 0.08, -s / 2, s * 0.16, s); c.fillRect(-s / 2, -s * 0.08, s, s * 0.16);
    c.beginPath(); c.ellipse(-s * 0.16, -s / 2 - 6, s * 0.18, s * 0.1, -0.5, 0, TAU); c.ellipse(s * 0.16, -s / 2 - 6, s * 0.18, s * 0.1, 0.5, 0, TAU); c.fill();
    c.globalAlpha = 0.25 + 0.25 * Math.sin(time * 4 + e.body.id); c.fillStyle = '#fff'; c.fillRect(-s / 2, -s / 2, s, s * 0.2); c.globalAlpha = 1;
  }
  function drawTnt(e) {
    const im = Assets.img.firework, s = 50;
    if (im) c.drawImage(im, -s * 0.7, -s * 0.9, s * 1.4, s * 1.6);
    else {
      c.fillStyle = '#b8202e'; c.fillRect(-25, -25, 50, 50); c.strokeStyle = '#5a0a10'; c.lineWidth = 4; c.strokeRect(-25, -25, 50, 50);
      c.fillStyle = '#ffc93c'; c.font = '16px "Lilita One"'; c.textAlign = 'center'; c.fillText('BOOM', 0, 7);
      ['#ffd84a', '#5ad8ff', '#7aff7a'].forEach((col, i) => { c.fillStyle = col; c.fillRect(-16 + i * 12, -42, 8, 20); c.beginPath(); c.moveTo(-16 + i * 12, -42); c.lineTo(-12 + i * 12, -50); c.lineTo(-8 + i * 12, -42); c.fill(); });
    }
    if (Math.random() < 0.5) { c.fillStyle = '#ffe68a'; c.beginPath(); c.arc(rnd(-6, 6), -50 + rnd(-4, 4), rnd(2, 4), 0, TAU); c.fill(); }
  }
  function drawSleighPlat(e) {
    const p = e.body.position, w = e.w, h = e.h;
    c.save(); c.translate(p.x, p.y);
    // runners
    c.strokeStyle = '#d9a632'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w / 2 + 10, h / 2 + 14); c.lineTo(w / 2 - 6, h / 2 + 14); c.quadraticCurveTo(w / 2 + 26, h / 2 + 14, w / 2 + 18, h / 2 - 8); c.stroke();
    for (const fx of [-w / 3, 0, w / 3]) { c.lineWidth = 5; c.beginPath(); c.moveTo(fx, h / 2); c.lineTo(fx, h / 2 + 14); c.stroke(); }
    // body
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#e8323f'); g.addColorStop(1, '#8e0f1c');
    c.fillStyle = g; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2 - 14, -h / 2); c.quadraticCurveTo(w / 2 + 16, -h / 2 - 10, w / 2 + 6, h / 2); c.lineTo(-w / 2 + 8, h / 2); c.quadraticCurveTo(-w / 2 - 10, h / 2, -w / 2, -h / 2); c.fill();
    c.strokeStyle = '#ffd36a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-w / 2 + 6, -h / 2 + 5); c.lineTo(w / 2 - 12, -h / 2 + 5); c.stroke();
    c.fillStyle = '#ffd36a'; for (let x = -w / 2 + 24; x < w / 2 - 10; x += 34) { c.beginPath(); c.arc(x, 4, 4, 0, TAU); c.fill(); }
    c.restore();
  }
  function drawIcePatch(e) {
    const p = e.body.position, w = e.w;
    const g = c.createLinearGradient(0, -6, 0, 8); g.addColorStop(0, 'rgba(230,250,255,.95)'); g.addColorStop(1, 'rgba(120,200,240,.7)');
    c.fillStyle = g; c.beginPath(); c.roundRect(p.x - w / 2, p.y - 7, w, 14, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
    for (let x = -w / 2 + 20; x < w / 2 - 20; x += 46) { c.beginPath(); c.moveTo(p.x + x, p.y - 3); c.lineTo(p.x + x + 18, p.y - 3); c.stroke(); }
  }
  function drawBumper(e) {
    const p = e.body.position, r = e.r * (1 + e.pulse * 0.18);
    e.pulse = Math.max(0, e.pulse - 1 / 60 * 3); e.spin += 1 / 60 * (0.6 + e.pulse * 6);
    c.save(); c.translate(p.x, p.y);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, r + 4, r * 0.8, r * 0.18, 0, 0, TAU); c.fill();
    c.rotate(e.spin);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.fillStyle = '#e8283a';
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.97, a, a + TAU / 16); c.closePath(); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * 0.22, 0, TAU); c.fill();
    c.rotate(-e.spin);
    const gl = c.createRadialGradient(-r * 0.35, -r * 0.4, 1, -r * 0.35, -r * 0.4, r * 0.8); gl.addColorStop(0, 'rgba(255,255,255,.75)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(120,10,20,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.restore();
  }
  function drawWind() {
    const wNow = effWind();
    if (!wNow) return;
    const dir = Math.sign(wNow), k = Math.min(1, Math.abs(wNow) / 0.08);
    while (windStreaks.length < 26 + k * 30) windStreaks.push({ x: Math.random() * W, y: Math.random() * H * 0.8, l: 40 + Math.random() * 90, s: 0.6 + Math.random() * 0.8 });
    c.save(); c.strokeStyle = raidWindT > 0 ? 'rgba(220,175,255,.45)' : 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.lineCap = 'round';
    for (const st of windStreaks) {
      st.x += dir * (380 + 900 * k) * st.s / 60; if (st.x > W + 100) st.x = -100; if (st.x < -100) st.x = W + 100;
      c.globalAlpha = 0.18 + 0.25 * k; c.beginPath(); c.moveTo(st.x, st.y); c.lineTo(st.x - dir * st.l, st.y + Math.sin(simT * 2 + st.y) * 4); c.stroke();
    }
    // gauge
    c.globalAlpha = 1; const gx = W / 2, gy = 78;
    c.fillStyle = raidWindT > 0 ? 'rgba(58,16,84,.72)' : 'rgba(10,20,50,.55)';
    c.beginPath(); c.roundRect(gx - 108, gy - 20, 216, 40, 20); c.fill();
    c.fillStyle = raidWindT > 0 ? '#f0b8ff' : '#fff'; c.font = "21px 'Lilita One'"; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tag = raidWindT > 0 ? 'RAID GUST' : 'WIND';
    c.fillText((dir > 0 ? tag + '  ' : '') + '➜'.repeat(1 + Math.round(k * 2)).split('').map(ch => dir > 0 ? ch : '⬅').join('') + (dir < 0 ? '  ' + tag : ''), gx, gy + 1);
    c.restore();
  }
  function drawPlat(e) {
    if (e.sleigh) return drawSleighPlat(e);
    if (e.ice) return drawIcePatch(e);
    const b = e.body, p = b.position;
    c.save(); c.translate(p.x, p.y);
    const indoor = BG.WORLDS[BG.world].indoors;
    c.beginPath(); c.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, 10);
    if (indoor) {
      const g = c.createLinearGradient(0, -e.h / 2, 0, e.h / 2);
      g.addColorStop(0, '#9c5f2e'); g.addColorStop(0.5, '#6e3d19'); g.addColorStop(1, '#3d1e0a');
      c.fillStyle = g; c.fill();
      c.save(); c.clip();
      c.strokeStyle = 'rgba(20,8,0,.32)'; c.lineWidth = 2.5;
      for (let y = -e.h / 2 + 22; y < e.h / 2; y += 24) { c.beginPath(); c.moveTo(-e.w / 2, y); c.lineTo(e.w / 2, y); c.stroke(); }
      // Crimson-and-gold workshop runner trim along top of ledge
      c.fillStyle = '#b82430'; c.fillRect(-e.w / 2, -e.h / 2, e.w, Math.min(14, e.h * 0.35));
      c.fillStyle = '#ffd36a'; c.fillRect(-e.w / 2, -e.h / 2 + Math.min(12, e.h * 0.3), e.w, 3);
      c.restore();
      c.strokeStyle = '#2b1205'; c.lineWidth = 3; c.beginPath(); c.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, 10); c.stroke();
      // Brass rivets on corners
      c.fillStyle = '#e6b44c';
      for (const rx of [-e.w / 2 + 12, e.w / 2 - 12]) { c.beginPath(); c.arc(rx, Math.min(e.h / 2 - 10, 8), 3.5, 0, TAU); c.fill(); }
    } else {
      const stIm = texImg('tex_stone');
      if (stIm) {
        c.save(); c.clip();
        texTiles(stIm, 0.42, 0, 0, -e.w / 2, -e.h / 2, e.w / 2, e.h / 2);
        c.restore();
      } else {
        const g = c.createLinearGradient(0, -e.h / 2, 0, e.h / 2);
        g.addColorStop(0, '#6a7a9a'); g.addColorStop(1, '#3a4560');
        c.fillStyle = g; c.fill();
      }
      // Stone depth bevel + world shadow tint
      c.save(); c.beginPath(); c.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, 10); c.clip();
      const sh = c.createLinearGradient(0, -e.h / 2, 0, e.h / 2);
      sh.addColorStop(0, 'rgba(220,240,255,0.16)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,20,44,0.42)');
      c.fillStyle = sh; c.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
      c.restore();
      c.strokeStyle = 'rgba(24,36,64,0.85)'; c.lineWidth = 3; c.beginPath(); c.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, 10); c.stroke();
      // Hanging icicles underneath elevated platforms
      if (p.y + e.h / 2 < GROUND - 20) {
        c.fillStyle = 'rgba(215,244,255,0.82)';
        for (let ix = -e.w / 2 + 18; ix < e.w / 2 - 14; ix += 28) {
          const ih = 10 + ((Math.abs(Math.round(ix * 7 + p.x)) % 5) * 4);
          c.beginPath(); c.moveTo(ix - 5, e.h / 2 - 2); c.lineTo(ix, e.h / 2 + ih); c.lineTo(ix + 5, e.h / 2 - 2); c.closePath(); c.fill();
        }
      }
      // Sculpted snow pillow cap on top of stone platform
      const sg = c.createLinearGradient(0, -e.h / 2 - 9, 0, -e.h / 2 + 16);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, BG.world === 'forest' ? '#bfe2f7' : '#d5e4f7');
      c.fillStyle = sg; c.beginPath(); c.moveTo(-e.w / 2 - 6, -e.h / 2 + 8);
      for (let x = -e.w / 2; x <= e.w / 2 + 6; x += 20) c.lineTo(x, -e.h / 2 - 6 - Math.sin(x * 0.2) * 3);
      c.lineTo(e.w / 2 + 6, -e.h / 2 + 8); for (let x = e.w / 2; x >= -e.w / 2; x -= 18) c.lineTo(x, -e.h / 2 + 8 + (Math.abs(Math.sin(x * 0.13)) * 10)); c.closePath(); c.fill();
    }
    c.restore();
  }
  function drawCombo() {
    if (comboShow.t <= 0) return;
    const a = Math.min(1, comboShow.t / 0.4), s = 1 + comboShow.bump * 0.35 + Math.min(comboShow.n, 20) * 0.02;
    const size = Math.min(W, H) * 0.055;
    c.save(); c.translate(W / 2, H * 0.26); c.scale(s, s); c.rotate(Math.sin(time * 9) * 0.03 * comboShow.bump); c.globalAlpha = a;
    c.font = `${size}px "Lilita One", Impact`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const txt = 'COMBO ×' + comboShow.n;
    c.lineWidth = size * 0.2; c.strokeStyle = '#2a0a3a'; c.strokeText(txt, 0, 0);
    const g = c.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#ffe0ff'); g.addColorStop(0.5, '#ff7ae6'); g.addColorStop(1, '#a32bd6');
    c.fillStyle = g; c.fillText(txt, 0, 0);
    c.restore();
  }
  function drawPlayerTags() {
    if (players.length < 2) return;
    for (const p of players) {
      if (mode === 'versus' && p !== nextShooterVs()) continue;
      const s = toScreen(p.sling.x, p.sling.y - 230);
      c.save(); c.font = '22px "Lilita One", Impact'; c.textAlign = 'center';
      const bounce = Math.sin(time * 5) * 4;
      c.fillStyle = p.color; c.beginPath(); c.roundRect(s.x - 30, s.y - 18 + bounce, 60, 30, 10); c.fill();
      c.fillStyle = '#fff'; c.fillText('P' + (p.i + 1), s.x, s.y + 5 + bounce);
      c.beginPath(); c.moveTo(s.x - 8, s.y + 12 + bounce); c.lineTo(s.x + 8, s.y + 12 + bounce); c.lineTo(s.x, s.y + 22 + bounce); c.fillStyle = p.color; c.fill();
      c.restore();
    }
  }

  function restart() { load(levelIdx, mode); }
  function stop() { Replay.reset(); state = 'idle'; level = null; ents = []; raiders = []; getaway = null; fastFwd = false; if (Post.setUrgency) Post.setUrgency(0); UI.hud(false); }
  function pause(v) { if (v) { if (state === 'play') state = 'paused'; } else if (state === 'paused') state = 'play'; }

  return {
    init, load, update, render, restart, stop, pause, resize, settings, GROUND, HEROES, ENEMIES, MATS, toScreen, toWorld,
    toggleFastFwd, triggerActiveAbility,
    get fastFwd() { return fastFwd; },
    get cam() { return cam; }, get canvas() { return cv; }, get size() { return { W, H }; },
    set onEnd(f) { onEnd = f; },
    get state() { return state; }, set state(s) { state = s; },
    get score() { return score; }, get mode() { return mode; }, get goal() { return goal && { text: goalText(goal) }; }, get levelIdx() { return levelIdx; }, get level() { return level; },
    get players() { return players; }, get dpr() { return dpr; }, adaptRes, get resScale() { return resScale; }, get vsScores() { return vsScores; }, get turn() { return turn; },
    starTargets, enemiesLeft,
    goalPreview(idx) { const L = Levels.list[idx]; return L ? goalText(goalFor(idx, L, L.items.filter(it => it.t === 'gift').length)) : ''; },
    debug: { get ents() { return ents; }, get decals() { return decals; }, get rockets() { return rockets; }, get cam() { return cam; }, get raiders() { return raiders; }, get getaway() { return getaway; }, get bossEnt() { return bossEnt; }, get portalX() { return portalX; }, spawnRaider, foilRaider, kill, enemiesLeft, ability, launch, get engine() { return engine; } },
  };
})();
