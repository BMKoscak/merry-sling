// Theatrical animated cutscenes: painted panels with smooth Ken Burns camera moves,
// multi-actor choreography (slingshot pull & launch, Bezier gift heist, portal vortex,
// factory sparks, ice-spire eruption, belly-slides, parachuting gifts), ElevenLabs voice cues,
// comic emotion bubbles, dynamic WebGL lights, shot transitions, and progress pips.
const Cutscene = (() => {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeIO = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const easeOutBack = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

  const SCENES = {
    intro: { music: 'cutscene', world: 'village', shots: [
      { img: 'cs_intro1', kb: [0, 0, 1.05, -36, -10, 1.14], dur: 6.2, fx: 'cozy_eve', music: 'cutscene', speaker: null,
        text: 'Christmas Eve at the North Pole. Every present wrapped, every bell polished, every cookie still warm…',
        voice: [[0.10, 'cs_intro1']],
        sfx: [[0.2, 'sleigh'], [2.4, 'jingle']],
        actors: [
          { k: 'elf', x: 0.16, y: 0.82, r: 42, anim: 'walk', to: 0.46, gift: 'gift_red', emote: [0.6, '🎵'] },
          { k: 'reindeer', x: 0.64, y: 0.81, r: 46, anim: 'hop', emote: [1.8, '✨'] },
          { k: 'gingerbread', x: 0.82, y: 0.85, r: 34, anim: 'hop' },
          { k: 'penguin', x: 0.92, y: 0.86, r: 32, anim: 'walk', to: 0.72 },
        ] },
      { img: 'cs_intro2', kb: [24, 0, 1.16, -22, 10, 1.05], dur: 5.4, fx: 'heist', music: 'krampus', speaker: 'krampus',
        text: 'HAH! Every last gift is MINE now. Imps, load the sleigh and open the portal!',
        voice: [[0.12, 'cs_intro2']],
        sfx: [[0.15, 'roar'], [0.8, 'boom'], [4.1, 'laugh']], shake: [[0.18, 18], [0.8, 12]],
        actors: [
          { k: 'krampus', x: 0.70, y: 0.56, r: 92, anim: 'pop', emote: [0.35, '😈'] },
          { k: 'imp', x: 0.02, y: 0.81, r: 38, anim: 'sprint', to: 0.86, gift: 'gift_green', emote: [0.9, '💰'] },
          { k: 'imp', x: -0.22, y: 0.86, r: 33, anim: 'sprint', to: 0.76, gift: 'gift_blue' },
          { k: 'imp', x: 0.24, y: 0.84, r: 31, anim: 'sprint', to: 0.94, gift: 'gift_red' },
        ] },
      { img: 'cs_intro3', kb: [0, 18, 1.18, 0, -10, 1.06], dur: 5.4, fx: 'rally', music: 'village2', speaker: 'santa',
        text: 'No presents, no sleigh… no problem! Team, roll out the Candy-Cane Slingshot!',
        voice: [[0.12, 'cs_intro3']],
        sfx: [[0.25, 'jingle'], [3.8, 'cheer']],
        actors: [
          { k: 'santa', x: 0.50, y: 0.71, r: 72, anim: 'pop', emote: [0.3, '!'] },
          { k: 'elf', x: 0.31, y: 0.80, r: 44, anim: 'hop', emote: [1.3, '💪'] },
          { k: 'reindeer', x: 0.69, y: 0.79, r: 48, anim: 'hop' },
          { k: 'gingerbread', x: 0.15, y: 0.84, r: 38, anim: 'hop' },
          { k: 'snowman', x: 0.84, y: 0.81, r: 46, anim: 'pop' },
        ] },
      { img: 'cs_intro3', kb: [-12, -8, 1.05, 28, -14, 1.14], dur: 4.3, fx: 'sling_launch', speaker: 'elf',
        text: "Locked, loaded, and festive! Let's sling some Christmas spirit!",
        voice: [[0.10, 'cs_intro4']],
        sfx: [[0.45, 'stretch'], [1.85, 'launch'], [1.95, 'cheer'], [2.3, 'jingle']], shake: [[1.85, 14]],
        actors: [
          { k: 'santa', x: 0.16, y: 0.78, r: 58, anim: 'hop', emote: [1.9, '🎯'] },
          { k: 'reindeer', x: 0.42, y: 0.82, r: 44, anim: 'hop' },
          { k: 'gingerbread', x: 0.07, y: 0.84, r: 34, anim: 'hop' },
        ] },
    ] },

    w2: { music: 'advent', world: 'workshop', shots: [
      { img: 'cs_w2', kb: [0, 0, 1.05, 28, -10, 1.15], dur: 5.6, fx: 'workshop_chaos', music: 'advent', speaker: null,
        text: "The raiders' trail leads straight into Santa's Workshop… where the assembly lines have gone rogue!",
        voice: [[0.10, 'cs_w2_1']],
        sfx: [[0.3, 'candy'], [1.4, 'pop']], shake: [[1.4, 7]],
        actors: [
          { k: 'jack', x: 0.24, y: 0.79, r: 42, anim: 'coil', emote: [0.8, '⚡'] },
          { k: 'jack', x: 0.75, y: 0.81, r: 38, anim: 'coil' },
          { k: 'imp', x: 0.50, y: 0.83, r: 34, anim: 'hop', emote: [1.6, '🔧'] },
        ] },
      { img: 'cs_w2', kb: [28, -10, 1.14, 0, 0, 1.24], dur: 4.7, fx: 'toyking_gears', music: 'workshop2', speaker: 'toyking',
        text: 'Every gear turns for the TOY KING now! Wind them up and block the doors!',
        voice: [[0.12, 'cs_w2_2']],
        sfx: [[0.15, 'roar'], [3.0, 'laugh']], shake: [[0.2, 12]],
        actors: [
          { k: 'toyking', x: 0.56, y: 0.59, r: 102, anim: 'pop', emote: [0.3, '👑'] },
          { k: 'jack', x: 0.28, y: 0.80, r: 38, anim: 'coil' },
          { k: 'jack', x: 0.82, y: 0.80, r: 38, anim: 'coil' },
        ] },
      { img: 'cs_w2', kb: [0, 0, 1.11, -20, 0, 1.05], dur: 6.6, fx: 'nutcracker_clash', speaker: 'nutcracker',
        text: 'A royal tinpot who forgot his manners? Stand back — allow us to crack this case!',
        voice: [[0.10, 'cs_w2_3']],
        sfx: [[0.4, 'ability'], [3.2, 'jingle']],
        actors: [
          { k: 'nutcracker', x: 0.32, y: 0.72, r: 72, anim: 'pop', emote: [0.35, '⚔️'] },
          { k: 'ornament', x: 0.60, y: 0.74, r: 54, anim: 'float', fuse: true, emote: [1.8, '💥'] },
          { k: 'elf', x: 0.14, y: 0.82, r: 40, anim: 'hop' },
        ] },
    ] },

    w3: { music: 'forest2', world: 'forest', shots: [
      { img: 'cs_w3', kb: [0, 10, 1.05, -28, -10, 1.15], dur: 5.5, fx: 'ice_quake', music: 'forest2', speaker: null,
        text: 'Deep in the Frozen Pine Forest, ancient ice cracks open as a colossus stirs…',
        voice: [[0.10, 'cs_w3_1']],
        sfx: [[0.5, 'ice'], [1.45, 'roar'], [1.55, 'freeze']], shake: [[1.45, 16]],
        actors: [
          { k: 'frostgiant', x: 0.68, y: 0.58, r: 98, anim: 'emerge', emote: [1.5, '❄️'] },
          { k: 'golem', x: 0.38, y: 0.79, r: 48, anim: 'shake' },
          { k: 'yeti', x: 0.86, y: 0.77, r: 52, anim: 'hop' },
        ] },
      { img: 'cs_w3', kb: [-28, -10, 1.15, 0, 0, 1.07], dur: 4.2, fx: 'frost_aura', speaker: 'snowman',
        text: 'Sub-zero? Blizzards? Buddy, I was literally sculpted for this!',
        voice: [[0.12, 'cs_w3_2']],
        sfx: [[0.3, 'freeze'], [2.5, 'jingle']],
        actors: [
          { k: 'snowman', x: 0.34, y: 0.72, r: 72, anim: 'pop', emote: [0.35, '☃️'] },
          { k: 'penguin', x: 0.60, y: 0.80, r: 48, anim: 'hop' },
          { k: 'reindeer', x: 0.15, y: 0.80, r: 46, anim: 'hop' },
        ] },
      { img: 'cs_w3', kb: [-10, 0, 1.07, 18, 0, 1.13], dur: 4.0, fx: 'penguin_slide', speaker: 'penguin',
        text: 'WHEEE! Belly-slide express! Last one to the giant is a lump of coal!',
        voice: [[0.10, 'cs_w3_3']],
        sfx: [[0.2, 'whoosh'], [0.9, 'ice'], [2.8, 'cheer']],
        actors: [
          { k: 'snowman', x: 0.18, y: 0.78, r: 54, anim: 'hop', emote: [0.8, '💨'] },
          { k: 'penguin', x: -0.12, y: 0.81, r: 56, anim: 'slide', to: 1.15 },
        ] },
    ] },

    w4: { music: 'krampus', world: 'square', shots: [
      { img: 'cs_w4', kb: [0, 0, 1.05, 0, -20, 1.18], dur: 5.2, fx: 'dark_vortex', music: 'krampus', speaker: 'krampus',
        text: "You're too late, Santa! Once I step through my shadow portal, Christmas is CANCELLED forever!",
        voice: [[0.12, 'cs_w4_1']],
        sfx: [[0.2, 'roar'], [1.5, 'boom'], [4.0, 'laugh']], shake: [[0.2, 20], [1.5, 10]],
        actors: [
          { k: 'krampus', x: 0.60, y: 0.54, r: 108, anim: 'pop', emote: [0.35, '🌀'] },
          { k: 'coal', x: 0.24, y: 0.81, r: 36, anim: 'hop' },
          { k: 'yeti', x: 0.84, y: 0.78, r: 54, anim: 'shake' },
        ] },
      { img: 'cs_w4', kb: [0, -18, 1.17, 0, 0, 1.07], dur: 4.6, fx: 'hero_aura', music: 'square2', speaker: 'santa',
        text: 'Not while one bell still rings! Everyone together — HO, HO, SLING!',
        voice: [[0.12, 'cs_w4_2']],
        sfx: [[0.45, 'ability'], [3.3, 'cheer']],
        actors: [
          { k: 'santa', x: 0.36, y: 0.71, r: 82, anim: 'pop', emote: [0.35, '⭐'] },
          { k: 'candycane', x: 0.59, y: 0.77, r: 56, anim: 'hop', emote: [1.5, '⚡'] },
          { k: 'nutcracker', x: 0.17, y: 0.78, r: 52, anim: 'hop' },
          { k: 'elf', x: 0.77, y: 0.80, r: 46, anim: 'hop' },
        ] },
    ] },

    end: { music: 'square2', world: 'square', fireworks: true, shots: [
      { img: 'cs_end', kb: [0, 0, 1.05, 0, -10, 1.14], dur: 6.3, fx: 'finale_party', music: 'square2', speaker: null,
        text: 'Every stolen gift is back under the tree, Krampus is sent flying, and the whole town is singing again!',
        voice: [[0.12, 'cs_end1']],
        sfx: [[0.2, 'cheer'], [1.5, 'jingle'], [3.0, 'gift']],
        actors: [
          { k: 'elf', x: 0.18, y: 0.82, r: 42, anim: 'hop', emote: [0.5, '🎵'] },
          { k: 'gingerbread', x: 0.34, y: 0.84, r: 38, anim: 'hop' },
          { k: 'snowman', x: 0.50, y: 0.80, r: 48, anim: 'hop', emote: [1.6, '💖'] },
          { k: 'reindeer', x: 0.66, y: 0.81, r: 44, anim: 'hop' },
          { k: 'penguin', x: 0.82, y: 0.84, r: 38, anim: 'hop', emote: [2.4, '🎉'] },
        ] },
      { img: 'cs_end', kb: [0, -10, 1.14, 0, 0, 1.2], dur: 5.5, fx: 'santa_finale', speaker: 'santa',
        text: 'Merry Christmas to all… and to all a good SLING!',
        voice: [[0.14, 'cs_end2']],
        sfx: [[1.8, 'cheer'], [3.2, 'sleigh']],
        actors: [
          { k: 'santa', x: 0.50, y: 0.68, r: 90, anim: 'pop', emote: [0.4, '🎄'] },
          { k: 'elf', x: 0.25, y: 0.80, r: 44, anim: 'hop' },
          { k: 'candycane', x: 0.75, y: 0.80, r: 46, anim: 'hop' },
        ] },
      { img: null, dur: 7.5, speaker: null, text: 'THANK YOU FOR PLAYING  ★  MERRY SLING!', credits: true, sfx: [[0.1, 'jingle'], [2.4, 'sleigh']] },
    ] },
  };

  const NAMES = { santa: 'SANTA', elf: 'ELF', krampus: 'KRAMPUS', toyking: 'THE TOY KING', nutcracker: 'NUTCRACKER', snowman: 'SNOWMAN', penguin: 'PENGUIN' };

  let active = null, done = null, skipHold = 0, skipBound = false;
  let snow = [], puffs = [], sparks = [];

  function bindSkipClick() {
    if (skipBound) return;
    const el = document.getElementById('skip');
    if (!el) return;
    skipBound = true;
    el.addEventListener('pointerdown', e => { e.stopPropagation(); });
    el.addEventListener('click', e => { e.stopPropagation(); if (active) { Snd.play('click', { vol: 0.4 }); finish(); } });
  }

  function resetShotParticles() {
    puffs = []; sparks = [];
  }

  function play(name, onDone) {
    const sc = SCENES[name]; if (!sc) { onDone && onDone(); return; }
    bindSkipClick();
    active = { sc, name, i: 0, t: 0, totalT: 0, chars: 0, fired: new Set(), fw: [], shake: 0, flash: 0, fade: 1 };
    done = onDone;
    resetShotParticles();
    snow = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(1.2, 4.0), sp: rnd(0.03, 0.12), p: rnd(0, TAU) }));
    BG.setWorld(sc.world, 3000);
    Snd.music(sc.music); Snd.duck(0.65, 0.15);
    const sk = document.getElementById('skip');
    if (sk) sk.classList.add('show');
  }

  function finish() {
    const sk = document.getElementById('skip');
    if (sk) sk.classList.remove('show');
    if (Snd.stopVoice) Snd.stopVoice();
    if (typeof Post !== 'undefined' && Post.setUrgency) Post.setUrgency(0);
    const d = done; active = null; done = null; skipHold = 0; d && d();
  }

  function advance() {
    if (!active) return;
    const sh = active.sc.shots[active.i];
    if (active.chars < sh.text.length) { active.chars = sh.text.length; return; }
    next();
  }

  function next() {
    if (!active) return;
    if (Snd.stopVoice) Snd.stopVoice();
    active.i++; active.t = 0; active.chars = 0; active.fired = new Set(); active.fade = 1;
    resetShotParticles();
    if (active.i >= active.sc.shots.length) finish();
    else {
      const nsh = active.sc.shots[active.i];
      if (nsh && nsh.music) Snd.music(nsh.music);
      Snd.play('whoosh', { vol: 0.32 });
    }
  }

  function addPuff(x, y, vx, vy, r, col = '#ffffff') {
    if (puffs.length > 140) puffs[0] = { x, y, vx, vy, r, col, t: 0, life: rnd(0.45, 0.85) };
    else puffs.push({ x, y, vx, vy, r, col, t: 0, life: rnd(0.45, 0.85) });
  }

  function addSpark(x, y, vx, vy, col = '#ffd86a') {
    if (sparks.length > 120) sparks[0] = { x, y, vx, vy, col, t: 0, life: rnd(0.35, 0.75) };
    else sparks.push({ x, y, vx, vy, col, t: 0, life: rnd(0.35, 0.75) });
  }

  function update(dt) {
    if (!active) return false;
    BG.update(dt);
    const sh = active.sc.shots[active.i];
    active.t += dt; active.totalT += dt;
    active.fade = Math.max(0, active.fade - dt * 3.2);
    active.flash = Math.max(0, active.flash - dt * 2.8);

    const prev = Math.floor(active.chars);
    active.chars = Math.min(sh.text.length, active.chars + dt * 40);
    if (!sh.voice && Math.floor(active.chars) > prev && sh.text[Math.floor(active.chars) - 1] !== ' ' && Math.floor(active.chars) % 2 === 0) {
      Snd.play('click', { vol: 0.10, rate: sh.speaker === 'krampus' || sh.speaker === 'toyking' ? 0.62 : 1.22, minGap: 0.032 });
    }

    (sh.sfx || []).forEach(([at, s], j) => {
      if (active.t >= at && !active.fired.has('s' + j)) { active.fired.add('s' + j); Snd.play(s, { vol: 0.88 }); }
    });
    (sh.voice || []).forEach(([at, v], j) => {
      if (active.t >= at && !active.fired.has('v' + j)) { active.fired.add('v' + j); Snd.voice(v, { prio: 4, minGap: 0.15, vol: 1.05 }); }
    });
    (sh.shake || []).forEach(([at, v], j) => {
      if (active.t >= at && !active.fired.has('k' + j)) {
        active.fired.add('k' + j); active.shake = v;
        if (sh.fx === 'heist' || sh.fx === 'dark_vortex') active.flash = 0.75;
        Input.rumbleAll(0.6, 280);
      }
    });
    active.shake *= Math.pow(0.88, dt * 60);

    // Per-shot ambient particles
    if (sh.fx === 'workshop_chaos' && Math.random() < dt * 26) {
      addSpark(0.48 + rnd(-0.04, 0.04), 0.56 + rnd(-0.03, 0.03), rnd(-0.22, 0.22), rnd(-0.34, -0.05), Math.random() < 0.5 ? '#7fe8ff' : '#ffb84a');
    }
    if (sh.fx === 'nutcracker_clash' && Math.random() < dt * 18) {
      addSpark(0.60 + rnd(-0.01, 0.01), 0.65 + Math.sin(active.t * 2) * 0.015, rnd(-0.12, 0.12), rnd(-0.22, -0.04), '#ffd460');
    }
    if (sh.fx === 'penguin_slide' && active.t > 0.15 && active.t < sh.dur && Math.random() < dt * 45) {
      const px = -0.12 + 1.27 * clamp(active.t / sh.dur, 0, 1);
      addPuff(px - 0.03, 0.84 + rnd(-0.01, 0.01), rnd(-0.18, -0.04), rnd(-0.18, -0.03), rnd(5, 13), '#eaf8ff');
    }
    if ((sh.fx === 'heist' || sh.fx === 'dark_vortex') && Math.random() < dt * 20) {
      addSpark(0.82 + rnd(-0.08, 0.08), 0.55 + rnd(-0.15, 0.15), rnd(-0.12, 0.12), rnd(-0.22, 0.04), Math.random() < 0.5 ? '#c468ff' : '#ff5a6a');
    }
    if (sh.fx === 'sling_launch' && active.t >= 1.85 && active.t <= 3.3 && Math.random() < dt * 50) {
      const u = (active.t - 1.85) / 1.35;
      const lx = 0.27 + u * 0.82, ly = 0.66 - Math.sin(u * Math.PI * 0.82) * 0.44;
      addSpark(lx, ly, rnd(-0.08, -0.01), rnd(-0.05, 0.08), Math.random() < 0.5 ? '#ffe47a' : '#ffffff');
    }

    // Compact puffs & sparks
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.t += dt;
      if (p.t >= p.life) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.28 * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.t += dt;
      if (p.t >= p.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.55 * dt;
    }

    const vRem = Snd.voiceRemaining ? Snd.voiceRemaining() : 0;
    if (active.t > sh.dur + Math.max(0, sh.text.length / 40 - sh.dur * 0.72) && vRem <= 0.05) { next(); if (!active) return true; }

    // Input: hold Esc / B / long-press to skip; tap/Space/Enter to advance
    const P = Input.pointer;
    const skipDown = Input.keys['Escape'] || [0, 1, 2, 3].some(i => Input.padDown(i, 'B')) || P.down;
    skipHold = skipDown ? skipHold + dt : 0;
    const sf = document.getElementById('skip-fill');
    if (sf) sf.style.width = Math.min(100, skipHold / 0.85 * 100) + '%';
    if (skipHold > 0.85) { finish(); return true; }
    if (Input.keyPressed('Space') || Input.keyPressed('Enter') || [0, 1, 2, 3].some(i => Input.padPressed(i, 'A')) || (P.released && skipHold < 0.35)) {
      if (active) advance();
    }

    if (active && (active.sc.fireworks || sh.credits) && Math.random() < dt * 3.0) {
      active.fw.push({ x: rnd(0.10, 0.90), y: rnd(0.12, 0.42), t: 0, c: ['#ff5a6a', '#ffd84a', '#6af0ff', '#9aff6a', '#df88ff'][(Math.random() * 5) | 0] });
    }
    if (active) {
      for (let i = active.fw.length - 1; i >= 0; i--) {
        if ((active.fw[i].t += dt) >= 1.8) { active.fw[i] = active.fw[active.fw.length - 1]; active.fw.pop(); }
      }
    }
    return true;
  }

  // ---------- Per-shot theatrical stage VFX & props ----------
  function drawStageBehind(c, W, H, sh, t, dur) {
    const S = Math.min(W / 1600, H / 900);
    if (sh.fx === 'cozy_eve') {
      // Twinkling warm fairy lights & chimney smoke curls
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const lx = W * (0.12 + (i * 0.052) % 0.78), ly = H * (0.28 + Math.sin(i * 2.1) * 0.14);
        const pulse = 0.45 + 0.55 * Math.sin(t * 3.4 + i * 1.3);
        const cols = ['#ffd66b', '#ff6a7a', '#6bffb0', '#7ad8ff'];
        c.fillStyle = cols[i % 4]; c.globalAlpha = 0.24 * pulse;
        c.beginPath(); c.arc(lx, ly, (14 + (i % 3) * 5) * S, 0, TAU); c.fill();
        c.globalAlpha = 0.85 * pulse;
        c.beginPath(); c.arc(lx, ly, 3.5 * S, 0, TAU); c.fill();
      }
      c.restore();
      if (typeof Post !== 'undefined') Post.light(W * 0.48, H * 0.44, 340 * S, 1.0, 0.78, 0.38, 0.35);
    }

    if (sh.fx === 'heist' || sh.fx === 'dark_vortex') {
      // Swirling Escape Portal + hovering Krampus Raid Sleigh + sky lightning + flying stolen gifts!
      const px = W * (sh.fx === 'heist' ? 0.86 : 0.82), py = H * 0.56;
      const portal = Assets.img.escape_portal;
      c.save();
      c.translate(px, py);
      // Violet outer vortex glow
      const grd = c.createRadialGradient(0, 0, 10, 0, 0, 210 * S);
      grd.addColorStop(0, 'rgba(195,85,255,0.65)');
      grd.addColorStop(0.55, 'rgba(110,20,175,0.28)');
      grd.addColorStop(1, 'rgba(30,0,55,0)');
      c.fillStyle = grd; c.beginPath(); c.arc(0, 0, 210 * S, 0, TAU); c.fill();
      // Spinning arcane ring
      c.strokeStyle = 'rgba(215,130,255,0.55)'; c.lineWidth = 3 * S;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(0, 0, (95 + i * 26) * S, t * (2.2 - i * 0.7) + i, t * (2.2 - i * 0.7) + i + 2.1);
        c.stroke();
      }
      if (portal) {
        const sc = (290 * S) / portal.height * (1 + Math.sin(t * 4) * 0.03);
        c.drawImage(portal, -portal.width * sc / 2, -portal.height * sc / 2, portal.width * sc, portal.height * sc);
      }
      c.restore();
      if (typeof Post !== 'undefined') Post.light(px, py, 320 * S, 0.78, 0.25, 1.0, 0.75);

      // Hovering Krampus Sleigh in upper sky
      const sleigh = Assets.img.krampus_sleigh;
      if (sleigh) {
        const sx = W * (0.32 + Math.sin(t * 0.9) * 0.06), sy = H * (0.24 + Math.sin(t * 2.3) * 0.025);
        const sc = (185 * S) / sleigh.height;
        c.save(); c.translate(sx, sy); c.rotate(Math.sin(t * 1.8) * 0.05);
        c.drawImage(sleigh, -sleigh.width * sc / 2, -sleigh.height * sc / 2, sleigh.width * sc, sleigh.height * sc);
        c.restore();
      }
      // Drifting Saboteur Imp Balloon in background
      const bal = Assets.img.imp_balloon;
      if (bal && sh.fx === 'heist') {
        const bx = W * (0.16 + t * 0.03), by = H * (0.28 + Math.sin(t * 2.0) * 0.02);
        const sc = (150 * S) / bal.height;
        c.drawImage(bal, bx - bal.width * sc / 2, by - bal.height * sc / 2, bal.width * sc, bal.height * sc);
      }
      // Bezier-arcing stolen presents flying off the ground into the portal & sleigh!
      if (sh.fx === 'heist') {
        const giftKeys = ['gift_red', 'gift_green', 'gift_blue'];
        for (let i = 0; i < 7; i++) {
          const u = ((t * 0.52 + i * 0.145) % 1);
          const x0 = W * (0.10 + (i * 0.09) % 0.55), y0 = H * 0.84;
          const cx = W * 0.52, cy = H * (0.18 + (i % 3) * 0.08);
          const x1 = i % 2 === 0 ? px : W * 0.34, y1 = i % 2 === 0 ? py : H * 0.25;
          const gx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
          const gy = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
          const gs = (1 - u * 0.45) * 44 * S;
          // Magic violet ribbon trail
          c.save();
          c.strokeStyle = 'rgba(205,120,255,0.45)'; c.lineWidth = 3 * S;
          c.beginPath(); c.moveTo(gx, gy);
          const uPrev = Math.max(0, u - 0.08);
          const px0 = (1 - uPrev) * (1 - uPrev) * x0 + 2 * (1 - uPrev) * uPrev * cx + uPrev * uPrev * x1;
          const py0 = (1 - uPrev) * (1 - uPrev) * y0 + 2 * (1 - uPrev) * uPrev * cy + uPrev * uPrev * y1;
          c.lineTo(px0, py0); c.stroke();
          c.translate(gx, gy); c.rotate(t * 5 + i);
          const gim = Assets.img[giftKeys[i % 3]];
          if (gim) c.drawImage(gim, -gs / 2, -gs / 2, gs, gs);
          else { c.fillStyle = '#d6293a'; c.fillRect(-gs / 2, -gs / 2, gs, gs); }
          c.restore();
        }
      }
      // Purple lightning fork on flash
      if (active.flash > 0.15) {
        c.save();
        c.strokeStyle = `rgba(235,195,255,${active.flash})`; c.lineWidth = 4 * S;
        c.beginPath(); let lx = W * 0.66, ly = 0; c.moveTo(lx, ly);
        for (let s = 1; s <= 7; s++) { lx += Math.sin(s * 3.7 + active.t * 20) * 28 * S; ly = (H * 0.52) * (s / 7); c.lineTo(lx, ly); }
        c.stroke();
        c.fillStyle = `rgba(190,110,255,${active.flash * 0.25})`;
        c.fillRect(0, 0, W, H);
        c.restore();
      }
    }

    if (sh.fx === 'rally' || sh.fx === 'hero_aura') {
      // Heroic golden sunburst rays + Candy-Cane Slingshot prop on rally
      const cx = W * (sh.fx === 'rally' ? 0.50 : 0.36), cy = H * 0.66;
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(cx, cy);
      for (let i = 0; i < 12; i++) {
        c.save(); c.rotate(t * 0.22 + i * TAU / 12);
        const grd = c.createLinearGradient(0, 0, 420 * S, 0);
        grd.addColorStop(0, 'rgba(255,220,110,0.22)'); grd.addColorStop(1, 'rgba(255,220,110,0)');
        c.fillStyle = grd;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(420 * S, -34 * S); c.lineTo(420 * S, 34 * S); c.closePath(); c.fill();
        c.restore();
      }
      c.restore();
      if (sh.fx === 'rally' && Assets.img.slingshot) {
        const sl = Assets.img.slingshot, sc = (210 * S) / sl.height;
        const pop = easeOutBack(clamp(t * 2.2, 0, 1));
        c.save(); c.translate(W * 0.23, H * 0.84); c.scale(pop, pop);
        c.drawImage(sl, -sl.width * sc / 2, -sl.height * sc, sl.width * sc, sl.height * sc);
        c.restore();
      }
      if (typeof Post !== 'undefined') Post.light(cx, cy, 340 * S, 1.0, 0.85, 0.42, 0.55);
    }

    if (sh.fx === 'sling_launch') {
      // Full animated slingshot load -> pull -> aim dots -> launch across the sky!
      const sl = Assets.img.slingshot;
      const sx = W * 0.27, sy = H * 0.85, forkY = sy - 148 * S;
      const pullK = t < 0.55 ? 0 : t < 1.85 ? easeIO((t - 0.55) / 1.30) : Math.max(0, 1 - (t - 1.85) * 9) * Math.cos((t - 1.85) * 35);
      const pouchX = sx - pullK * 95 * S, pouchY = forkY + pullK * 36 * S;

      // Back elastic band
      c.save();
      c.strokeStyle = '#6a1220'; c.lineWidth = 8 * S; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx + 26 * S, forkY - 4 * S); c.lineTo(pouchX, pouchY); c.stroke();

      // Slingshot frame
      if (sl) {
        const sc = (215 * S) / sl.height;
        c.drawImage(sl, sx - sl.width * sc / 2, sy - sl.height * sc, sl.width * sc, sl.height * sc);
      }

      // Aiming trajectory arc dots while pulling
      if (t >= 0.7 && t < 1.85) {
        const dots = Math.floor(pullK * 11);
        for (let i = 1; i <= dots; i++) {
          const u = i * 0.085;
          const ax = sx + u * W * 0.58, ay = forkY - Math.sin(u * Math.PI * 0.82) * H * 0.40;
          c.fillStyle = 'rgba(255,226,115,0.88)';
          c.beginPath(); c.arc(ax, ay, (7 - i * 0.35) * S, 0, TAU); c.fill();
        }
      }

      // Elf actor: hops into pouch (0..0.55), rides pouch back (0.55..1.85), rockets across sky (1.85+)!
      let ex, ey, erot = 0, ep = 'idle';
      if (t < 0.55) {
        const u = t / 0.55;
        ex = W * 0.19 + (sx - W * 0.19) * u;
        ey = H * 0.81 + (forkY - H * 0.81) * u - Math.sin(u * Math.PI) * 55 * S;
        ep = 'cheer';
      } else if (t < 1.85) {
        ex = pouchX; ey = pouchY; erot = -0.22 * pullK; ep = 'yell';
      } else {
        const u = (t - 1.85) / 1.35;
        ex = sx + u * W * 0.85;
        ey = forkY - Math.sin(u * Math.PI * 0.82) * H * 0.44;
        erot = -0.45 + u * 1.1; ep = 'fly';
        // Golden ribbon wake behind launched Elf
        c.strokeStyle = 'rgba(255,225,115,0.75)'; c.lineWidth = 10 * S;
        c.beginPath();
        for (let s = 0; s <= 10; s++) {
          const uu = Math.max(0, u - s * 0.035);
          const tx = sx + uu * W * 0.85, ty = forkY - Math.sin(uu * Math.PI * 0.82) * H * 0.44;
          s === 0 ? c.moveTo(tx, ty) : c.lineTo(tx, ty);
        }
        c.stroke();
      }
      if (ex < W * 1.15) {
        Art.draw(c, 'elf', ex, ey, 46 * S, { t, pose: ep, rot: erot, look: { x: 1, y: -0.3 } });
      }

      // Leather pouch & front elastic band
      c.fillStyle = '#4a2414'; c.beginPath(); c.arc(pouchX, pouchY, 13 * S, 0, TAU); c.fill();
      c.strokeStyle = '#921a2c'; c.lineWidth = 8 * S;
      c.beginPath(); c.moveTo(sx - 26 * S, forkY + 2 * S); c.lineTo(pouchX, pouchY); c.stroke();

      // Launch shockwave ring
      if (t >= 1.85 && t < 2.35) {
        const k = (t - 1.85) / 0.5;
        c.strokeStyle = `rgba(255,232,140,${1 - k})`; c.lineWidth = (1 - k) * 10 * S;
        c.beginPath(); c.arc(sx, forkY, (24 + k * 130) * S, 0, TAU); c.stroke();
        if (typeof Post !== 'undefined') Post.light(sx, forkY, 260 * S, 1.0, 0.85, 0.4, 1 - k);
      }
      c.restore();
    }

    if (sh.fx === 'workshop_chaos' || sh.fx === 'toyking_gears') {
      // Spinning brass clockwork gears + snapping electrical arcs + saboteur imp balloon
      c.save();
      const gears = sh.fx === 'toyking_gears'
        ? [[0.56, 0.56, 138, 1.1, 'rgba(255,198,74,0.28)'], [0.43, 0.46, 74, -1.7, 'rgba(255,160,60,0.24)'], [0.69, 0.48, 82, -1.5, 'rgba(255,160,60,0.24)']]
        : [[0.14, 0.24, 78, 1.4, 'rgba(255,190,85,0.22)'], [0.88, 0.26, 92, -1.1, 'rgba(255,190,85,0.22)']];
      for (const [gx, gy, gr, spd, col] of gears) {
        c.save(); c.translate(W * gx, H * gy); c.rotate(t * spd);
        c.fillStyle = col; c.strokeStyle = 'rgba(255,220,120,0.38)'; c.lineWidth = 3 * S;
        const R = gr * S;
        c.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * TAU, rr = i % 2 === 0 ? R : R * 0.84;
          i === 0 ? c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.arc(0, 0, R * 0.36, 0, TAU); c.stroke();
        c.restore();
      }
      if (sh.fx === 'workshop_chaos') {
        // Crackling electric arc on snapped conveyor
        if (Math.sin(t * 28) > -0.2) {
          const ax = W * 0.48, ay = H * 0.56;
          c.strokeStyle = '#92f4ff'; c.lineWidth = 3 * S;
          c.beginPath(); c.moveTo(ax - 35 * S, ay);
          for (let i = 1; i <= 5; i++) c.lineTo(ax - 35 * S + i * 14 * S, ay + rnd(-16, 16) * S);
          c.stroke();
          if (typeof Post !== 'undefined') Post.light(ax, ay, 190 * S, 0.45, 0.9, 1.0, 0.65);
        }
        const bal = Assets.img.imp_balloon;
        if (bal) {
          const bx = W * (0.78 - t * 0.05), by = H * (0.28 + Math.sin(t * 2.4) * 0.03);
          const sc = (155 * S) / bal.height;
          c.drawImage(bal, bx - bal.width * sc / 2, by - bal.height * sc / 2, bal.width * sc, bal.height * sc);
        }
      }
      c.restore();
    }

    if (sh.fx === 'ice_quake' || sh.fx === 'frost_aura') {
      c.save();
      if (sh.fx === 'ice_quake') {
        // Spiderweb glowing cyan ground cracks -> erupting translucent crystal ice spires!
        const crackK = clamp((t - 0.3) / 1.1, 0, 1);
        c.strokeStyle = `rgba(140,240,255,${0.75 * crackK})`; c.lineWidth = 3.5 * S;
        const ox = W * 0.68, oy = H * 0.83;
        for (let b = 0; b < 5; b++) {
          const ang = Math.PI + (b - 2) * 0.32;
          c.beginPath(); c.moveTo(ox, oy);
          for (let s = 1; s <= 4; s++) {
            const d = s * 55 * S * crackK;
            c.lineTo(ox + Math.cos(ang + Math.sin(b + s) * 0.14) * d, oy + Math.sin(ang) * d * 0.22);
          }
          c.stroke();
        }
        if (t > 1.35) {
          const spK = easeOutBack(clamp((t - 1.35) / 0.45, 0, 1));
          const spires = [[0.55, 0.85, 110, -0.18], [0.62, 0.86, 145, -0.08], [0.75, 0.86, 138, 0.10], [0.81, 0.85, 96, 0.22]];
          for (const [sx, sy, shh, rot] of spires) {
            c.save(); c.translate(W * sx, H * sy); c.rotate(rot); c.scale(1, Math.max(0.01, spK));
            const g = c.createLinearGradient(0, -shh * S, 0, 0);
            g.addColorStop(0, 'rgba(215,252,255,0.92)'); g.addColorStop(1, 'rgba(70,175,235,0.55)');
            c.fillStyle = g; c.strokeStyle = '#ffffff'; c.lineWidth = 2 * S;
            c.beginPath(); c.moveTo(-22 * S, 0); c.lineTo(0, -shh * S); c.lineTo(22 * S, 0); c.closePath();
            c.fill(); c.stroke();
            c.restore();
          }
          if (typeof Post !== 'undefined') Post.light(ox, H * 0.70, 320 * S, 0.45, 0.9, 1.0, 0.65);
        }
      } else {
        // Orbiting frost crystals around Snowman
        const cx = W * 0.34, cy = H * 0.70;
        for (let i = 0; i < 6; i++) {
          const a = t * 1.9 + i * TAU / 6;
          const rx = cx + Math.cos(a) * 105 * S, ry = cy + Math.sin(a) * 42 * S;
          c.save(); c.translate(rx, ry); c.rotate(t * 3 + i);
          c.strokeStyle = 'rgba(185,245,255,0.85)'; c.lineWidth = 2.5 * S;
          for (let j = 0; j < 3; j++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-9 * S, 0); c.lineTo(9 * S, 0); c.stroke(); }
          c.restore();
        }
      }
      c.restore();
    }

    if (sh.fx === 'penguin_slide') {
      // Speed lines streaking across forest
      c.save(); c.strokeStyle = 'rgba(220,248,255,0.35)'; c.lineWidth = 2.5 * S;
      for (let i = 0; i < 12; i++) {
        const y = H * (0.64 + (i * 0.024)), x = W - ((t * 1400 + i * 210) % (W + 300));
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 140 * S, y); c.stroke();
      }
      c.restore();
    }

    if (sh.fx === 'finale_party' || sh.fx === 'santa_finale') {
      // Parachuting gifts drifting down + tiny defeated Krampus sleigh tumbling past the moon!
      const giftKeys = ['gift_red', 'gift_green', 'gift_blue'];
      for (let i = 0; i < 5; i++) {
        const gx = W * (0.12 + i * 0.19) + Math.sin(t * 1.6 + i) * 24 * S;
        const gy = (((t * 0.11 + i * 0.23) % 1) * 0.85) * H;
        const sway = Math.sin(t * 2.2 + i) * 0.16;
        c.save(); c.translate(gx, gy); c.rotate(sway);
        // Parachute canopy & strings
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5 * S;
        c.beginPath(); c.moveTo(-22 * S, -26 * S); c.lineTo(-8 * S, 0); c.moveTo(22 * S, -26 * S); c.lineTo(8 * S, 0); c.stroke();
        c.fillStyle = i % 2 === 0 ? '#ff5468' : '#3cd070';
        c.beginPath(); c.arc(0, -26 * S, 24 * S, Math.PI, 0); c.fill();
        const gim = Assets.img[giftKeys[i % 3]];
        if (gim) c.drawImage(gim, -18 * S, -4 * S, 36 * S, 36 * S);
        c.restore();
      }
      if (sh.fx === 'santa_finale' && Assets.img.krampus_sleigh) {
        const sl = Assets.img.krampus_sleigh, u = clamp(t / dur, 0, 1);
        const kx = W * (0.25 + u * 0.62), ky = H * (0.26 - Math.sin(u * Math.PI) * 0.15);
        const sc = (68 * S) / sl.height;
        c.save(); c.translate(kx, ky); c.rotate(t * 5.5);
        c.globalAlpha = 0.85;
        c.drawImage(sl, -sl.width * sc / 2, -sl.height * sc / 2, sl.width * sc, sl.height * sc);
        c.restore();
      }
    }
  }

  function drawStageParticles(c, W, H) {
    const S = Math.min(W / 1600, H / 900);
    for (const p of puffs) {
      const k = 1 - p.t / p.life;
      c.globalAlpha = k * 0.78; c.fillStyle = p.col;
      c.beginPath(); c.arc(p.x * W, p.y * H, p.r * S * (0.7 + (1 - k) * 0.7), 0, TAU); c.fill();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of sparks) {
      const k = 1 - p.t / p.life;
      c.globalAlpha = k; c.fillStyle = p.col;
      c.beginPath(); c.arc(p.x * W, p.y * H, 3.6 * S * k + 1.2, 0, TAU); c.fill();
    }
    c.restore();
    c.globalAlpha = 1;
  }

  function draw(c, W, H) {
    if (!active) return;
    const sh = active.sc.shots[active.i], k = Math.min(1, active.t / sh.dur), e = easeIO(k);
    c.save();
    const sx = rnd(-active.shake, active.shake), sy = rnd(-active.shake, active.shake);
    c.translate(sx, sy);
    const im = sh.img && Assets.img[sh.img];
    const kb = sh.kb || [0, 0, 1, 0, 0, 1];
    const s = kb[2] + (kb[5] - kb[2]) * e, ox = kb[0] + (kb[3] - kb[0]) * e, oy = kb[1] + (kb[4] - kb[1]) * e;
    if (im) {
      const base = Math.max(W / im.width, H / im.height) * s, w = im.width * base, h = im.height * base;
      c.drawImage(im, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h);
    } else if (sh.credits) {
      BG.drawFar(c, W, H, { x: 1500 + Math.sin(active.t * 0.2) * 350, y: 600, zoom: 0.5, levelW: 3000 });
      c.fillStyle = 'rgba(5,12,28,0.68)'; c.fillRect(0, 0, W, H);
    } else {
      c.save(); c.translate(W / 2 + ox, H / 2 + oy); c.scale(s, s); c.translate(-W / 2, -H / 2);
      BG.drawFar(c, W, H, { x: 1500, y: 600, zoom: 0.5, levelW: 3000 });
      c.restore();
    }

    // Stage props & VFX behind actors
    drawStageBehind(c, W, H, sh, active.t, sh.dur);

    // Actors
    for (const a of sh.actors || []) drawActor(c, W, H, a, active.t, sh.dur);

    // Foreground puffs & sparks
    drawStageParticles(c, W, H);

    // Fireworks
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const f of active.fw) {
      const kk = f.t / 1.8;
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * TAU, r = Math.min(1, f.t * 3.0) * H * 0.13;
        c.globalAlpha = (1 - kk) * 0.9; c.fillStyle = f.c;
        c.beginPath(); c.arc(f.x * W + Math.cos(a) * r, f.y * H + Math.sin(a) * r + f.t * f.t * 22, 3.2, 0, TAU); c.fill();
      }
    }
    c.restore();

    // Falling snow
    c.fillStyle = '#fff';
    for (const p of snow) {
      const y = ((p.y + BG.time * p.sp) % 1) * H, x = ((p.x + Math.sin(BG.time + p.p) * 0.012) % 1) * W;
      c.globalAlpha = 0.68; c.beginPath(); c.arc(x, y, p.s, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;

    // Soft shot transition crossfade veil
    if (active.fade > 0.01 && active.i > 0) {
      c.fillStyle = `rgba(12,22,46,${active.fade * 0.55})`;
      c.fillRect(0, 0, W, H);
    }
    c.restore();

    // Letterbox bars
    const bar = H * 0.095 * Math.min(1, (active.i === 0 ? active.t : 1) * 2.2);
    c.fillStyle = '#030711'; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);

    if (sh.credits) { drawCredits(c, W, H, active.t); return; }

    // Shot progress pips centered at top letterbox edge
    const totalShots = active.sc.shots.length;
    if (totalShots > 1) {
      c.save();
      const gap = 18, x0 = W / 2 - ((totalShots - 1) * gap) / 2, py = Math.max(22, bar * 0.52);
      for (let i = 0; i < totalShots; i++) {
        const cur = i === active.i;
        c.fillStyle = cur ? '#ffc93c' : i < active.i ? 'rgba(255,201,60,0.55)' : 'rgba(255,255,255,0.25)';
        c.beginPath(); c.roundRect(x0 + i * gap - (cur ? 9 : 4), py - 4, cur ? 18 : 8, 8, 4); c.fill();
      }
      c.restore();
    }

    // Dialogue box
    const bw = Math.min(1100, W * 0.86), bh = Math.max(120, H * 0.17), bx = (W - bw) / 2, by = H - bh - H * 0.055;
    const pop = Math.min(1, active.t * 5);
    c.save(); c.translate(W / 2, by + bh / 2); c.scale(0.92 + 0.08 * pop, 0.92 + 0.08 * pop); c.translate(-W / 2, -(by + bh / 2)); c.globalAlpha = pop;
    const villainSpk = ['krampus', 'toyking', 'frostgiant', 'yetiboss'].includes(sh.speaker);
    c.fillStyle = villainSpk ? 'rgba(32,10,28,.90)' : 'rgba(10,22,52,.90)';
    c.strokeStyle = villainSpk ? '#ff6a88' : '#fff'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(bx, by, bw, bh, 24); c.fill(); c.stroke();
    let tx = bx + 34;
    if (sh.speaker) {
      const pr = bh * 0.62, px = bx + 30 + pr / 2, py = by + bh / 2 + Math.sin(active.t * 10) * (active.chars < sh.text.length ? 4 : 0);
      c.fillStyle = villainSpk ? '#5a0a18' : '#1d5a2e';
      c.beginPath(); c.arc(px, by + bh / 2, pr * 0.62, 0, TAU); c.fill(); c.strokeStyle = '#ffc93c'; c.lineWidth = 4; c.stroke();
      const speakingNow = Snd.voiceActive || active.chars < sh.text.length;
      const talk = speakingNow ? Math.abs(Math.sin(active.t * 16)) : 0;
      c.save(); c.beginPath(); c.arc(px, by + bh / 2, pr * 0.6, 0, TAU); c.clip();
      const villain = ['krampus', 'toyking', 'imp', 'yeti', 'yetiboss', 'golem', 'coal', 'jack', 'frostgiant'].includes(sh.speaker);
      const mouthOpen = speakingNow && Math.sin(active.t * 20) > -0.15;
      const spose = mouthOpen ? (villain ? 'laugh' : 'yell') : (Math.sin(active.t * 1.3) > 0.985 ? 'blink' : 'idle');
      Art.draw(c, sh.speaker, px, py + pr * 0.06, pr * 0.42, { t: active.t, pose: spose, look: { x: 1, y: 0 }, talk, squash: { x: 1 + talk * 0.04, y: 1 - talk * 0.04 } });
      c.restore();
      c.font = `${Math.round(bh * 0.2)}px "Lilita One", Impact`; c.fillStyle = '#ffc93c'; c.textAlign = 'left';
      c.fillText(NAMES[sh.speaker] || sh.speaker.toUpperCase(), bx + pr + 56, by + bh * 0.3);
      tx = bx + pr + 56;
    }
    c.font = `900 ${Math.round(bh * 0.17)}px Nunito, sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'left';
    wrap(c, sh.text.slice(0, Math.floor(active.chars)), tx, by + bh * (sh.speaker ? 0.55 : 0.42), bx + bw - tx - 30, bh * 0.22);
    if (active.chars >= sh.text.length) {
      c.fillStyle = '#ffc93c'; c.globalAlpha = 0.5 + 0.5 * Math.sin(active.t * 6);
      c.beginPath(); const ax = bx + bw - 34, ay = by + bh - 24;
      c.moveTo(ax - 10, ay - 6); c.lineTo(ax + 10, ay - 6); c.lineTo(ax, ay + 6); c.fill();
    }
    c.restore();
  }

  function wrap(c, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t; }
    c.fillText(line, x, y);
  }

  function drawActor(c, W, H, a, t, dur) {
    const S = Math.min(W / 1600, H / 900);
    let x = a.x, y = a.y, r = a.r * S * 1.2, sq = { x: 1, y: 1 }, rot = 0, alpha = 1;
    const baseY = a.y;

    if (a.anim === 'hop') {
      const h = Math.abs(Math.sin(t * 5.2 + a.x * 10));
      y -= h * 0.042;
      sq = { x: 1 + (h < 0.2 ? 0.12 : -0.04), y: 1 - (h < 0.2 ? 0.12 : -0.06) };
    } else if (a.anim === 'walk' || a.anim === 'sprint') {
      const spd = a.anim === 'sprint' ? 14 : 9;
      const k = clamp(t / dur, 0, 1);
      x = a.x + (a.to - a.x) * k;
      const h = Math.abs(Math.sin(t * spd + a.x * 7));
      y -= h * (a.anim === 'sprint' ? 0.032 : 0.02);
      rot = Math.sin(t * spd) * (a.anim === 'sprint' ? 0.14 : 0.08);
      if (h < 0.12 && Math.random() < 0.25) addPuff(x, baseY + 0.03, (a.to > a.x ? -1 : 1) * rnd(0.03, 0.09), rnd(-0.06, -0.02), rnd(4, 8));
    } else if (a.anim === 'slide') {
      const k = easeIO(clamp(t / dur, 0, 1));
      x = a.x + (a.to - a.x) * k;
      y += Math.sin(t * 16) * 0.004;
      rot = 0.42;
      sq = { x: 1.16, y: 0.86 };
    } else if (a.anim === 'coil') {
      // Jack-in-the-box bouncing on an animated metallic zig-zag spring coil!
      const bounce = Math.abs(Math.sin(t * 5.8 + a.x * 8));
      y -= bounce * 0.075;
      sq = { x: 1 - bounce * 0.08, y: 1 + bounce * 0.12 };
      const bx = x * W, topY = y * H + r * 0.55, botY = (baseY + 0.055) * H;
      c.save(); c.strokeStyle = '#d6dde8'; c.lineWidth = 4 * S; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(bx, botY);
      const segs = 6;
      for (let i = 1; i <= segs; i++) {
        const yy = botY + (topY - botY) * (i / segs);
        const xx = bx + (i === segs ? 0 : (i % 2 === 0 ? -16 : 16) * S);
        c.lineTo(xx, yy);
      }
      c.stroke();
      // Jack box base
      c.fillStyle = '#b41e34'; c.strokeStyle = '#ffc93c'; c.lineWidth = 2.5 * S;
      c.fillRect(bx - 22 * S, botY - 6 * S, 44 * S, 24 * S); c.strokeRect(bx - 22 * S, botY - 6 * S, 44 * S, 24 * S);
      c.restore();
    } else if (a.anim === 'emerge') {
      if (t < 1.25) return;
      const k = clamp((t - 1.25) / 0.65, 0, 1);
      const e = easeOutBack(k);
      y = baseY + (1 - e) * 0.22;
      sq = { x: 0.85 + 0.15 * e, y: 0.85 + 0.15 * e };
      alpha = clamp(k * 2, 0, 1);
    } else if (a.anim === 'float') {
      y += Math.sin(t * 2.2) * 0.018; rot = Math.sin(t * 1.6) * 0.1;
    } else if (a.anim === 'shake') {
      x += rnd(-0.005, 0.005); y += rnd(-0.002, 0.002);
    } else if (a.anim === 'pop') {
      const k = Math.min(1, t * 3);
      const s = k < 1 ? 0.3 + k * 0.9 + Math.sin(k * Math.PI) * 0.25 : 1 + Math.sin(t * 3) * 0.025;
      sq = { x: s, y: s };
    }

    if (alpha <= 0) return;

    // Soft contact shadow on ground
    c.save();
    c.fillStyle = 'rgba(5,12,28,0.32)';
    c.beginPath(); c.ellipse(x * W, (baseY + 0.042) * H, r * 0.72, r * 0.20, 0, 0, TAU); c.fill();
    c.restore();

    const villainA = ['krampus', 'toyking', 'imp', 'yeti', 'golem', 'coal', 'jack', 'frostgiant'].includes(a.k);
    const apose = (a.anim === 'hop' || a.anim === 'coil') ? (villainA ? 'laugh' : 'cheer')
      : (a.anim === 'walk' || a.anim === 'sprint' || a.anim === 'slide') ? (villainA ? 'laugh' : 'fly')
      : (a.anim === 'shake' || a.anim === 'emerge') ? (villainA ? 'laugh' : 'dizzy')
      : (Math.sin(t * 1.1 + a.x * 9) > 0.98 ? 'blink' : 'idle');

    const dir = a.to !== undefined ? (a.to > a.x ? 1 : -1) : (a.x < 0.5 ? 1 : -1);
    Art.draw(c, a.k, x * W, y * H, r, { t, pose: apose, look: { x: dir, y: 0 }, squash: sq, rot, alpha, flip: (a.anim === 'walk' || a.anim === 'sprint') && a.to < a.x });

    // Optional sizzling ornament fuse
    if (a.fuse) {
      const fx = x * W + r * 0.1, fy = y * H - r * 1.05;
      c.save(); c.fillStyle = '#ffe875';
      c.beginPath(); c.arc(fx, fy, (5 + Math.sin(t * 35) * 2.5) * S, 0, TAU); c.fill();
      c.restore();
    }

    // Carried gift sprite
    if (a.gift) {
      const gKey = typeof a.gift === 'string' ? a.gift : 'gift_red';
      const gim = Assets.img[gKey];
      c.save(); c.translate(x * W + dir * r * 0.62, y * H - r * 0.55 + Math.sin(t * 10) * 4 * S); c.rotate(rot * 1.2);
      if (gim) c.drawImage(gim, -r * 0.48, -r * 0.48, r * 0.96, r * 0.96);
      else {
        c.fillStyle = '#d6293a'; c.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
        c.fillStyle = '#ffc93c'; c.fillRect(-r * 0.06, -r * 0.4, r * 0.12, r * 0.8);
      }
      c.restore();
    }

    // Floating comic emotion bubble
    if (a.emote && t >= a.emote[0] && t <= a.emote[0] + 2.3) {
      const dtE = t - a.emote[0];
      const popE = dtE < 0.25 ? easeOutBack(dtE / 0.25) : dtE > 1.95 ? clamp((2.3 - dtE) / 0.35, 0, 1) : 1;
      const bx = x * W + (x < 0.5 ? 1 : -1) * r * 0.72, by = y * H - r * 1.15 - Math.sin(dtE * 4) * 5 * S;
      c.save(); c.translate(bx, by); c.scale(popE, popE);
      c.fillStyle = '#ffffff'; c.strokeStyle = '#142448'; c.lineWidth = 3 * S;
      c.beginPath(); c.arc(0, 0, 24 * S, 0, TAU); c.fill(); c.stroke();
      c.font = `${Math.round(23 * S)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#142448';
      c.fillText(a.emote[1], 0, 2 * S);
      c.restore();
    }
  }

  function drawCredits(c, W, H, t) {
    const S = Math.min(W / 1600, H / 900);
    c.save(); c.textAlign = 'center';
    const lines = [
      'MERRY SLING!', '',
      'A Blind Dragon Studios Production',
      'Game Design, Physics & Direction — The Benn',
      '2.5D Illustrated Worlds & Sprites — Nano Banana 3 (Google DeepMind)',
      'Orchestral Score, SFX & Character Voices — ElevenLabs',
      '2D Rigid-Body Physics — Rapier', '',
      'THANK YOU FOR PLAYING!',
      'Merry Christmas & Happy Slinging ★',
    ];
    lines.forEach((l, i) => {
      const y = H * 0.86 - t * 68 + i * 54 * S;
      c.font = i === 0 || i === 8 ? `${Math.round(H * 0.068)}px "Lilita One", Impact` : `900 ${Math.round(H * 0.031)}px Nunito`;
      c.fillStyle = i === 0 ? '#ff5a6a' : i === 8 ? '#ffc93c' : '#fff';
      c.fillText(l, W / 2, y);
    });
    // Dancing hero parade along bottom letterbox edge
    const cast = ['santa', 'elf', 'reindeer', 'gingerbread', 'snowman', 'penguin', 'nutcracker', 'ornament', 'candycane'];
    cast.forEach((k, i) => {
      const cx = W * (0.14 + i * 0.09), hop = Math.abs(Math.sin(t * 4.2 + i * 0.8)) * 18 * S;
      Art.draw(c, k, cx, H * 0.86 - hop, 32 * S, { t, pose: 'cheer', look: { x: Math.sin(t + i), y: 0 } });
    });
    c.restore();
  }

  return { play, update, draw, get active() { return !!active; }, SCENES };
})();
