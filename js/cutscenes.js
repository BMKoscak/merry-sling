// Animated cutscenes: painted panels with Ken Burns camera moves, animated actors over them,
// letterboxing, falling snow, typewriter dialogue with speaker portraits, sfx cues and shakes.
const Cutscene = (() => {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  // actor anim: hop | walk(from,to) | float | shake | pop
  const SCENES = {
    intro: { music: 'cutscene', world: 'village', shots: [
      { img: 'cs_intro1', kb: [0, 0, 1.05, -40, -10, 1.15], dur: 5.5, speaker: null, text: 'Christmas Eve at the North Pole. Every present wrapped, every bell polished, every cookie still warm…',
        actors: [{ k: 'elf', x: 0.2, y: 0.82, r: 40, anim: 'walk', to: 0.45 }, { k: 'penguin', x: 0.8, y: 0.84, r: 34, anim: 'hop' }] },
      { img: 'cs_intro2', kb: [20, 0, 1.15, -20, 10, 1.05], dur: 5, speaker: 'krampus', text: 'HAH! Every last gift is MINE now. Imps, grab the sacks!',
        sfx: [[0.2, 'roar'], [1.5, 'laugh'], [2.8, 'laugh']], shake: [[0.2, 18]],
        actors: [{ k: 'imp', x: -0.1, y: 0.8, r: 36, anim: 'walk', to: 1.1, gift: true }, { k: 'imp', x: -0.3, y: 0.86, r: 30, anim: 'walk', to: 0.95, gift: true }, { k: 'krampus', x: 0.72, y: 0.55, r: 90, anim: 'pop' }] },
      { img: 'cs_intro3', kb: [0, 20, 1.2, 0, -10, 1.06], dur: 5, speaker: 'santa', text: 'No presents, no sleigh… no problem! Team, load up the Candy-Cane Slingshot!',
        sfx: [[0.3, 'hoho'], [2.5, 'jingle']],
        actors: [{ k: 'santa', x: 0.5, y: 0.7, r: 70, anim: 'pop' }, { k: 'elf', x: 0.28, y: 0.8, r: 44, anim: 'hop' }, { k: 'reindeer', x: 0.72, y: 0.8, r: 46, anim: 'hop' }, { k: 'gingerbread', x: 0.14, y: 0.84, r: 38, anim: 'hop' }] },
      { img: 'cs_intro3', kb: [0, -10, 1.06, 30, 0, 1.12], dur: 4, speaker: 'elf', text: "Let's sling some Christmas spirit!", sfx: [[0.1, 'cheer']],
        actors: [{ k: 'elf', x: 0.5, y: 0.72, r: 70, anim: 'hop' }] },
    ] },
    w2: { music: 'cutscene', world: 'workshop', shots: [
      { img: 'cs_w2', kb: [0, 0, 1.05, 30, -10, 1.15], dur: 5, speaker: null, text: "The imps' trail leads straight into Santa's Workshop… where the toys have gone rogue.",
        actors: [{ k: 'jack', x: 0.25, y: 0.8, r: 40, anim: 'hop' }, { k: 'jack', x: 0.75, y: 0.82, r: 36, anim: 'hop' }] },
      { img: 'cs_w2', kb: [30, -10, 1.15, 0, 0, 1.25], dur: 4.5, speaker: 'toyking', text: 'Every toy bows to the TOY KING! Wind them up, boys!', sfx: [[0.2, 'roar'], [1.2, 'laugh']], shake: [[0.2, 10]],
        actors: [{ k: 'toyking', x: 0.55, y: 0.6, r: 100, anim: 'pop' }] },
      { img: 'cs_w2', kb: [0, 0, 1.1, -20, 0, 1.05], dur: 4, speaker: 'nutcracker', text: 'A toy who forgot his manners? Allow me to crack this case.',
        actors: [{ k: 'nutcracker', x: 0.3, y: 0.72, r: 70, anim: 'pop' }, { k: 'ornament', x: 0.62, y: 0.76, r: 54, anim: 'float' }] },
    ] },
    w3: { music: 'cutscene', world: 'forest', shots: [
      { img: 'cs_w3', kb: [0, 10, 1.05, -30, -10, 1.15], dur: 5, speaker: null, text: 'Deep in the Frozen Pine Forest, something enormous is waking up beneath the ice…',
        sfx: [[2, 'roar']], shake: [[2, 14]], actors: [{ k: 'golem', x: 0.7, y: 0.78, r: 50, anim: 'shake' }] },
      { img: 'cs_w3', kb: [-30, -10, 1.15, 0, 0, 1.08], dur: 4, speaker: 'snowman', text: "Cold? Buddy, I was BORN for this.",
        actors: [{ k: 'snowman', x: 0.32, y: 0.72, r: 70, anim: 'pop' }, { k: 'penguin', x: 0.6, y: 0.8, r: 50, anim: 'hop' }] },
      { img: 'cs_w3', kb: [0, 0, 1.08, 10, 0, 1.12], dur: 3.5, speaker: 'penguin', text: 'Wheee! Last one to the giant is a lump of coal!', sfx: [[0.3, 'whoosh']],
        actors: [{ k: 'penguin', x: -0.1, y: 0.8, r: 54, anim: 'walk', to: 1.1 }] },
    ] },
    w4: { music: 'cutscene', world: 'square', shots: [
      { img: 'cs_w4', kb: [0, 0, 1.05, 0, -20, 1.18], dur: 5, speaker: 'krampus', text: "You're too late, Santa! Christmas is officially… CANCELLED!",
        sfx: [[0.2, 'roar'], [2.6, 'laugh']], shake: [[0.2, 20]], actors: [{ k: 'krampus', x: 0.6, y: 0.5, r: 110, anim: 'pop' }, { k: 'coal', x: 0.25, y: 0.8, r: 34, anim: 'hop' }] },
      { img: 'cs_w4', kb: [0, -20, 1.18, 0, 0, 1.08], dur: 4.5, speaker: 'santa', text: 'Not on my watch. Ho… ho… HO!', sfx: [[0.6, 'hoho'], [2.2, 'cheer']],
        actors: [{ k: 'santa', x: 0.35, y: 0.72, r: 80, anim: 'pop' }, { k: 'candycane', x: 0.6, y: 0.78, r: 56, anim: 'hop' }] },
    ] },
    end: { music: 'win', world: 'square', fireworks: true, shots: [
      { img: 'cs_end', kb: [0, 0, 1.05, 0, -10, 1.14], dur: 6, speaker: null, text: 'The presents are home, Krampus has been sent packing, and the whole town is singing again.',
        sfx: [[0.2, 'cheer'], [1.5, 'jingle']], actors: [{ k: 'elf', x: 0.2, y: 0.82, r: 40, anim: 'hop' }, { k: 'penguin', x: 0.8, y: 0.84, r: 36, anim: 'hop' }, { k: 'reindeer', x: 0.65, y: 0.82, r: 40, anim: 'hop' }] },
      { img: 'cs_end', kb: [0, -10, 1.14, 0, 0, 1.2], dur: 5.5, speaker: 'santa', text: 'Merry Christmas to all… and to all a good SLING!', sfx: [[0.3, 'hoho'], [2, 'cheer']],
        actors: [{ k: 'santa', x: 0.5, y: 0.66, r: 90, anim: 'pop' }] },
      { img: null, dur: 6, speaker: null, text: 'THANK YOU FOR PLAYING  ★  MERRY SLING!', credits: true, sfx: [[0.1, 'jingle']] },
    ] },
  };
  const NAMES = { santa: 'SANTA', elf: 'ELF', krampus: 'KRAMPUS', toyking: 'THE TOY KING', nutcracker: 'NUTCRACKER', snowman: 'SNOWMAN', penguin: 'PENGUIN' };

  let active = null, done = null, skipHold = 0;
  let snow = [];
  function play(name, onDone) {
    const sc = SCENES[name]; if (!sc) { onDone && onDone(); return; }
    active = { sc, i: 0, t: 0, chars: 0, fired: new Set(), fw: [], shake: 0 }; done = onDone;
    snow = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(1, 4), sp: rnd(0.03, 0.12), p: rnd(0, TAU) }));
    BG.setWorld(sc.world, 3000);
    Snd.music(sc.music); Snd.duck(0.6, 0.1);
    document.getElementById('skip').classList.add('show');
  }
  function finish() {
    document.getElementById('skip').classList.remove('show');
    const d = done; active = null; done = null; skipHold = 0; d && d();
  }
  function advance() {
    const sh = active.sc.shots[active.i];
    if (active.chars < sh.text.length) { active.chars = sh.text.length; return; }
    next();
  }
  function next() {
    active.i++; active.t = 0; active.chars = 0; active.fired = new Set();
    if (active.i >= active.sc.shots.length) finish();
    else Snd.play('whoosh', { vol: 0.3 });
  }
  function update(dt) {
    if (!active) return false;
    BG.update(dt);
    const sh = active.sc.shots[active.i];
    active.t += dt;
    const prev = Math.floor(active.chars);
    active.chars = Math.min(sh.text.length, active.chars + dt * 38);
    if (Math.floor(active.chars) > prev && sh.text[Math.floor(active.chars) - 1] !== ' ' && Math.floor(active.chars) % 2 === 0) Snd.play('click', { vol: 0.12, rate: sh.speaker === 'krampus' || sh.speaker === 'toyking' ? 0.6 : 1.2, minGap: 0.03 });
    (sh.sfx || []).forEach(([at, s], j) => { if (active.t >= at && !active.fired.has('s' + j)) { active.fired.add('s' + j); Snd.play(s, { vol: 0.9 }); } });
    (sh.shake || []).forEach(([at, v], j) => { if (active.t >= at && !active.fired.has('k' + j)) { active.fired.add('k' + j); active.shake = v; Input.rumbleAll(0.6, 300); } });
    active.shake *= Math.pow(0.88, dt * 60);
    if (active.t > sh.dur + Math.max(0, sh.text.length / 38 - sh.dur * 0.7)) next();
    // input
    const P = Input.pointer;
    const skipDown = Input.keys['Escape'] || [0, 1, 2, 3].some(i => Input.padDown(i, 'B')) || P.down;
    skipHold = skipDown ? skipHold + dt : 0;
    document.getElementById('skip-fill').style.width = Math.min(100, skipHold / 0.9 * 100) + '%';
    if (skipHold > 0.9) { finish(); return true; }
    if (Input.keyPressed('Space') || Input.keyPressed('Enter') || [0, 1, 2, 3].some(i => Input.padPressed(i, 'A')) || P.released) { if (active) advance(); }
    if (active && (active.sc.fireworks || (sh.credits)) && Math.random() < dt * 2.5) active.fw.push({ x: rnd(0.1, 0.9), y: rnd(0.12, 0.4), t: 0, c: ['#ff5a6a', '#ffd84a', '#6af0ff', '#9aff6a'][(Math.random() * 4) | 0] });
    if (active) active.fw = active.fw.filter(f => (f.t += dt) < 1.8);
    return true;
  }
  function easeIO(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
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
      c.fillStyle = '#07101f'; c.fillRect(0, 0, W, H);
    } else {
      c.save(); c.translate(W / 2 + ox, H / 2 + oy); c.scale(s, s); c.translate(-W / 2, -H / 2);
      BG.drawFar(c, W, H, { x: 1500, y: 600, zoom: 0.5, levelW: 3000 });
      c.restore();
    }
    // actors
    for (const a of sh.actors || []) drawActor(c, W, H, a, active.t, sh.dur, !!im);
    // fireworks
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const f of active.fw) { const kk = f.t / 1.8; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, r = Math.min(1, f.t * 3) * H * 0.12; c.globalAlpha = 1 - kk; c.fillStyle = f.c; c.beginPath(); c.arc(f.x * W + Math.cos(a) * r, f.y * H + Math.sin(a) * r + f.t * f.t * 20, 3, 0, TAU); c.fill(); } }
    c.restore();
    // snow
    c.fillStyle = '#fff';
    for (const p of snow) { const y = ((p.y + BG.time * p.sp) % 1) * H, x = ((p.x + Math.sin(BG.time + p.p) * 0.01) % 1) * W; c.globalAlpha = 0.7; c.beginPath(); c.arc(x, y, p.s, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    c.restore();
    // letterbox
    const bar = H * 0.1 * Math.min(1, (active.i === 0 ? active.t : 1) * 2);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
    if (sh.credits) { drawCredits(c, W, H, active.t); return; }
    // dialogue box
    const bw = Math.min(1100, W * 0.86), bh = Math.max(120, H * 0.17), bx = (W - bw) / 2, by = H - bh - H * 0.06;
    const pop = Math.min(1, active.t * 5);
    c.save(); c.translate(W / 2, by + bh / 2); c.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop); c.translate(-W / 2, -(by + bh / 2)); c.globalAlpha = pop;
    c.fillStyle = 'rgba(10,20,50,.88)'; c.strokeStyle = '#fff'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(bx, by, bw, bh, 24); c.fill(); c.stroke();
    let tx = bx + 34;
    if (sh.speaker) {
      const pr = bh * 0.62, px = bx + 30 + pr / 2, py = by + bh / 2 + Math.sin(active.t * 10) * (active.chars < sh.text.length ? 4 : 0);
      c.fillStyle = sh.speaker === 'krampus' || sh.speaker === 'toyking' ? '#5a0a14' : '#1d5a2e';
      c.beginPath(); c.arc(px, by + bh / 2, pr * 0.62, 0, TAU); c.fill(); c.strokeStyle = '#ffc93c'; c.lineWidth = 4; c.stroke();
      const talk = active.chars < sh.text.length ? Math.abs(Math.sin(active.t * 16)) : 0;
      c.save(); c.beginPath(); c.arc(px, by + bh / 2, pr * 0.6, 0, TAU); c.clip();
      const villain = ['krampus', 'toyking', 'imp', 'yeti', 'yetiboss', 'golem', 'coal', 'jack', 'frostgiant'].includes(sh.speaker);
      const mouthOpen = active.chars < sh.text.length && Math.sin(active.t * 22) > 0;
      const spose = mouthOpen ? (villain ? 'laugh' : 'yell') : (Math.sin(active.t * 1.3) > 0.985 ? 'blink' : 'idle');
      Art.draw(c, sh.speaker, px, py + pr * 0.06, pr * 0.42, { t: active.t, pose: spose, look: { x: 1, y: 0 }, talk, squash: { x: 1 + talk * 0.04, y: 1 - talk * 0.04 } });
      c.restore();
      c.font = `${Math.round(bh * 0.2)}px "Lilita One", Impact`; c.fillStyle = '#ffc93c'; c.textAlign = 'left';
      c.fillText(NAMES[sh.speaker] || sh.speaker.toUpperCase(), bx + pr + 56, by + bh * 0.3);
      tx = bx + pr + 56;
    }
    c.font = `900 ${Math.round(bh * 0.17)}px Nunito, sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'left';
    wrap(c, sh.text.slice(0, Math.floor(active.chars)), tx, by + bh * (sh.speaker ? 0.55 : 0.42), bx + bw - tx - 30, bh * 0.22);
    if (active.chars >= sh.text.length) { c.fillStyle = '#ffc93c'; c.globalAlpha = 0.5 + 0.5 * Math.sin(active.t * 6); c.beginPath(); const ax = bx + bw - 34, ay = by + bh - 24; c.moveTo(ax - 10, ay - 6); c.lineTo(ax + 10, ay - 6); c.lineTo(ax, ay + 6); c.fill(); }
    c.restore();
  }
  function wrap(c, text, x, y, maxW, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t; }
    c.fillText(line, x, y);
  }
  function drawActor(c, W, H, a, t, dur, hasImg) {
    let x = a.x, y = a.y, r = a.r * Math.min(W / 1600, H / 900) * 1.2, sq = { x: 1, y: 1 }, rot = 0, alpha = 1;
    if (a.anim === 'hop') { const h = Math.abs(Math.sin(t * 5 + a.x * 10)); y -= h * 0.04; sq = { x: 1 + (h < 0.2 ? 0.12 : -0.04), y: 1 - (h < 0.2 ? 0.12 : -0.06) }; }
    if (a.anim === 'walk') { const k = Math.min(1, t / dur); x = a.x + (a.to - a.x) * k; const h = Math.abs(Math.sin(t * 9)); y -= h * 0.02; rot = Math.sin(t * 9) * 0.08; }
    if (a.anim === 'float') { y += Math.sin(t * 2) * 0.015; rot = Math.sin(t * 1.5) * 0.1; }
    if (a.anim === 'shake') { x += rnd(-0.004, 0.004); }
    if (a.anim === 'pop') { const k = Math.min(1, t * 3); const s = k < 1 ? 0.3 + k * 0.9 + Math.sin(k * Math.PI) * 0.25 : 1 + Math.sin(t * 3) * 0.02; sq = { x: s, y: s }; }
    if (alpha <= 0) return;
    const villainA = ['krampus', 'toyking', 'imp', 'yeti', 'golem', 'coal', 'jack', 'frostgiant'].includes(a.k);
    const apose = a.anim === 'hop' ? (villainA ? 'laugh' : 'cheer') : a.anim === 'walk' ? (villainA ? 'laugh' : 'fly') : a.anim === 'shake' ? (villainA ? 'laugh' : 'dizzy') : (Math.sin(t * 1.1 + a.x * 9) > 0.98 ? 'blink' : 'idle');
    Art.draw(c, a.k, x * W, y * H, r, { t, pose: apose, look: { x: a.to > a.x ? 1 : -1, y: 0 }, squash: sq, rot, alpha, flip: a.anim === 'walk' && a.to < a.x });
    if (a.gift) { c.save(); c.translate(x * W + r * 0.6, y * H - r * 0.9); c.rotate(rot); c.fillStyle = '#d6293a'; c.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8); c.fillStyle = '#ffc93c'; c.fillRect(-r * 0.06, -r * 0.4, r * 0.12, r * 0.8); c.restore(); }
  }
  function drawCredits(c, W, H, t) {
    c.save(); c.textAlign = 'center';
    const lines = ['MERRY SLING!', '', 'A Blind Dragon Studios game', 'Game design & direction — The Benn', 'Art — Nano Banana 3 (Google DeepMind)', 'Music & SFX — ElevenLabs', 'Physics — Rapier', '', 'THANK YOU FOR PLAYING!', 'Merry Christmas ★'];
    lines.forEach((l, i) => {
      const y = H * 0.85 - t * 70 + i * 54;
      c.font = i === 0 || i === 8 ? `${Math.round(H * 0.07)}px "Lilita One", Impact` : `900 ${Math.round(H * 0.032)}px Nunito`;
      c.fillStyle = i === 0 ? '#ff5a6a' : i === 8 ? '#ffc93c' : '#fff'; c.fillText(l, W / 2, y);
    });
    c.restore();
  }
  return { play, update, draw, get active() { return !!active; }, SCENES };
})();
