// Living, layered backgrounds. A Nano Banana painting (when loaded) sits at the back with slow
// parallax and breathing; on top run animated layers: aurora, twinkling stars, snowfall in 3 depths,
// a passing sleigh, shooting stars, fireworks, toy train, villagers, swaying trees, string lights.
const BG = (() => {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const WORLDS = {
    village: { img: 'bg_village', sky: ['#0b1640', '#26407a', '#7b6fb0'], aurora: true, snow: 1, sleigh: true, outdoors: true, ground: 'snow', music: 'village' },
    workshop: { img: 'bg_workshop', sky: ['#2a120a', '#5a2a14', '#a5602a'], indoors: true, motes: true, train: true, ground: 'wood', music: 'workshop' },
    forest: { img: 'bg_forest', sky: ['#020a1e', '#0b2a4a', '#1d5a6a'], aurora: true, snow: 1.6, outdoors: true, wolves: true, ground: 'snow', music: 'forest' },
    square: { img: 'bg_square', sky: ['#0c0f2e', '#2a1f5a', '#a0507a'], snow: 0.8, fireworks: true, sleigh: true, outdoors: true, lights: true, ground: 'cobble', music: 'square' },
  };
  let W = 'village', t = 0;
  let stars = [], snow = [], events = [], trees = [], walkers = [], fw = [], motes = [];
  let nextSleigh = 6, nextShoot = 3, nextFw = 2, nextWalker = 1;

  function setWorld(name, levelW) {
    Scenery.setWorld(name);
    W = name; t = 0; events = []; fw = []; walkers = [];
    stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random() * 0.6, s: rnd(0.6, 2.2), p: rnd(0, TAU), sp: rnd(1, 3) }));
    snow = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), d: Math.random() < 0.6 ? 0 : Math.random() < 0.7 ? 1 : 2, p: rnd(0, TAU), sp: rnd(0.6, 1.4) }));
    motes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), p: rnd(0, TAU), s: rnd(1, 3) }));
    trees = [];
    const lw = levelW || 3000;
    // foreground trees at world edges and behind the structures
    for (let x = -400; x < lw + 600; x += rnd(260, 520)) trees.push({ x, s: rnd(0.7, 1.3), p: rnd(0, TAU), back: Math.random() < 0.5 });
    nextSleigh = rnd(4, 9); nextShoot = rnd(2, 5); nextFw = 1.5; nextWalker = 0.5;
  }

  function update(dt) {
    t += dt;
    Scenery.update(dt);
    const cfg = WORLDS[W];
    if (cfg.sleigh && (nextSleigh -= dt) < 0) { events.push({ type: 'sleigh', t: 0, dur: 11, y: rnd(0.08, 0.22), dir: Math.random() < 0.5 ? 1 : -1 }); nextSleigh = rnd(18, 32); Snd.play('sleigh', { vol: 0.25, verb: 0.6 }); }
    if (cfg.outdoors && (nextShoot -= dt) < 0) { events.push({ type: 'shoot', t: 0, dur: 1.1, x: rnd(0.1, 0.9), y: rnd(0.03, 0.25), a: rnd(0.3, 0.7) }); nextShoot = rnd(4, 10); }
    if (cfg.fireworks && (nextFw -= dt) < 0) { fw.push({ x: rnd(0.08, 0.92), y: 1.0, ty: rnd(0.12, 0.35), t: 0, c: ['#ff5a6a', '#ffd84a', '#6af0ff', '#9aff6a', '#ff8af0'][(Math.random() * 5) | 0], burst: false, parts: [] }); nextFw = rnd(1.2, 3.5); }
    if (cfg.train && !events.some(e => e.type === 'train')) events.push({ type: 'train', t: 0, dur: 16 });
    if ((nextWalker -= dt) < 0) {
      const kinds = cfg.indoors ? ['elf', 'elf', 'toy'] : ['elf', 'penguin', 'villager', 'deer'];
      walkers.push({ k: kinds[(Math.random() * kinds.length) | 0], x: Math.random() < 0.5 ? -0.05 : 1.05, sp: rnd(0.012, 0.03), y: rnd(0.0, 1), p: rnd(0, TAU), gift: Math.random() < 0.6 });
      walkers[walkers.length - 1].dir = walkers[walkers.length - 1].x < 0 ? 1 : -1;
      nextWalker = rnd(3, 7);
    }
    for (const e of events) e.t += dt;
    events = events.filter(e => e.t < e.dur);
    for (const w of walkers) { w.x += w.sp * w.dir * dt; w.p += dt * 9; }
    walkers = walkers.filter(w => w.x > -0.1 && w.x < 1.1);
    for (const f of fw) {
      f.t += dt;
      if (!f.burst) { f.y -= dt * 0.9; if (f.y <= f.ty) { f.burst = true; for (let i = 0; i < 46; i++) { const a = i / 46 * TAU; f.parts.push({ a, v: rnd(0.08, 0.16) }); } f.bt = 0; } }
      else f.bt += dt;
    }
    fw = fw.filter(f => !f.burst || f.bt < 2.2);
  }

  function coverImage(c, im, Wd, H, px, py, extra = 1.12) {
    const s = Math.max(Wd / im.width, H / im.height) * extra;
    const w = im.width * s, h = im.height * s;
    c.drawImage(im, (Wd - w) / 2 + px, (H - h) / 2 + py, w, h);
  }

  // Screen-space far background. cam: {x,y,zoom}, levelW for parallax normalisation
  function drawFar(c, Wd, H, cam) {
    const cfg = WORLDS[W];
    if (Scenery.ready(W)) return drawLayered(c, Wd, H, cam, cfg);
    const im = Assets.img[cfg.img];
    const par = (cam.x - (cam.levelW || 3000) / 2) * 0.04 * cam.zoom;
    if (im) {
      const breathe = 1.12 + Math.sin(t * 0.15) * 0.012; // slow camera drift so the painting never feels static
      coverImage(c, im, Wd, H, -par + Math.sin(t * 0.07) * 14, Math.cos(t * 0.09) * 8 + (cam.y || 0) * 0.02, breathe);
    } else {
      const g = c.createLinearGradient(0, 0, 0, H);
      cfg.sky.forEach((s, i) => g.addColorStop(i / (cfg.sky.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, Wd, H);
      if (!cfg.indoors) {
        // moon
        const mx = Wd * 0.78 - par * 0.3, my = H * 0.17;
        const mg = c.createRadialGradient(mx, my, 10, mx, my, 160); mg.addColorStop(0, 'rgba(255,250,220,.5)'); mg.addColorStop(1, 'rgba(255,250,220,0)');
        c.fillStyle = mg; c.fillRect(mx - 160, my - 160, 320, 320); c.fillStyle = '#fffbe6'; c.beginPath(); c.arc(mx, my, 46, 0, TAU); c.fill();
        // hills
        for (let L = 0; L < 3; L++) {
          c.fillStyle = ['#2b3f78', '#3a5590', '#b8cdee'][L]; c.globalAlpha = [0.7, 0.8, 1][L];
          c.beginPath(); c.moveTo(0, H);
          for (let x = 0; x <= Wd + 40; x += 40) { const wx = x + par * (0.5 + L * 0.5); c.lineTo(x, H * (0.55 + L * 0.09) - Math.sin(wx * 0.004 + L * 2) * 60 - Math.sin(wx * 0.011 + L) * 25); }
          c.lineTo(Wd, H); c.fill(); c.globalAlpha = 1;
        }
      } else {
        // workshop: shelves & warm windows
        c.fillStyle = 'rgba(40,18,8,.6)'; for (let i = 0; i < 4; i++) c.fillRect(0, H * (0.2 + i * 0.17), Wd, 14);
        for (let i = 0; i < 5; i++) { const x = (i * 0.22 + 0.06) * Wd - par * 0.5; c.fillStyle = '#ffcf7a'; c.globalAlpha = 0.25 + Math.sin(t * 3 + i) * 0.05; c.fillRect(x, H * 0.08, 120, 160); c.globalAlpha = 1; }
      }
    }
    // stars twinkle (only visible over dark skies)
    if (cfg.outdoors) {
      for (const s of stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.p));
        c.globalAlpha = a * (im ? 0.55 : 0.9); c.fillStyle = '#fff';
        const x = ((s.x * Wd - par * 0.2) % Wd + Wd) % Wd, y = s.y * H * 0.7;
        c.beginPath(); c.arc(x, y, s.s, 0, TAU); c.fill();
        if (s.s > 1.8) { c.fillRect(x - s.s * 3 * a, y - 0.5, s.s * 6 * a, 1); c.fillRect(x - 0.5, y - s.s * 3 * a, 1, s.s * 6 * a); }
      }
      c.globalAlpha = 1;
    }
    if (cfg.aurora) drawAurora(c, Wd, H, im ? 0.35 : 0.6);
    if (typeof Post !== 'undefined' && Post.enabled) {
      if (W === 'workshop') { const f = 0.75 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05; Post.lightUV(0.67, 0.58, 0.18, [1, 0.55, 0.2], f * 0.28); Post.lightUV(0.5, 0.15, 0.55, [1, 0.75, 0.4], 0.15); }
      if (W === 'square') { const hue = (t * 0.4) % 1, col = [0.6 + 0.4 * Math.sin(hue * 6.28), 0.6 + 0.4 * Math.sin(hue * 6.28 + 2.1), 0.6 + 0.4 * Math.sin(hue * 6.28 + 4.2)]; Post.lightUV(0.5, 0.42, 0.26, col, 0.4 + Math.sin(t * 2.5) * 0.12); }
      if (W === 'forest') Post.lightUV(0.5, 0.12, 0.45, [0.35, 1, 0.7], 0.1 + Math.sin(t * 0.7) * 0.05);
      for (const f of fw) if (f.burst && f.bt < 1.2) Post.lightUV(f.x, f.ty, 0.35, [parseInt(f.c.slice(1, 3), 16) / 255, parseInt(f.c.slice(3, 5), 16) / 255, parseInt(f.c.slice(5, 7), 16) / 255], (1.2 - f.bt) * 0.8);
    }
    for (const e of events) {
      if (e.type === 'shoot') {
        const k = e.t / e.dur, x = (e.x + k * 0.25) * Wd, y = (e.y + k * 0.25 * e.a) * H;
        const g = c.createLinearGradient(x, y, x - 160, y - 160 * e.a); g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 160, y - 160 * e.a); c.stroke();
      }
      if (e.type === 'sleigh') drawSleigh(c, Wd, H, e);
      if (e.type === 'train') drawTrain(c, Wd, H, e);
    }
    for (const f of fw) drawFirework(c, Wd, H, f);
    if (cfg.fireworks || cfg.lights) {/* lights drawn in drawOverlay */}
    // mid-ground walkers (tiny silhouettes, villagers going about their night)
    for (const w of walkers) drawWalker(c, Wd, H, w, cfg);
    // back snow layer
    if (cfg.snow) drawSnow(c, Wd, H, 0, cfg.snow);
    if (cfg.motes) drawMotes(c, Wd, H);
  }

  // layered 2.5D world (see scenery.js): sky -> stars/aurora/fireworks -> flyers -> far strip and depth layers
  function drawLayered(c, Wd, H, cam, cfg) {
    const v = Scenery.drawBack(c, Wd, H, cam, W);
    if (cfg.outdoors) {
      const lim = v.hY + H * 0.05;
      for (const s of stars) {
        const y = s.y * lim; if (y > lim) continue;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.p));
        c.globalAlpha = a * 0.6; c.fillStyle = '#fff';
        const x = ((s.x * Wd - v.drift * v.zoom * 0.05) % Wd + Wd) % Wd;
        c.beginPath(); c.arc(x, y, s.s * 0.8, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      if (cfg.aurora) drawAurora(c, Wd, v.hY + H * 0.1, 0.32);
      for (const e of events) if (e.type === 'shoot') {
        const k = e.t / e.dur, x = (e.x + k * 0.25) * Wd, y = (e.y + k * 0.25 * e.a) * v.hY;
        const g = c.createLinearGradient(x, y, x - 160, y - 160 * e.a); g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 160, y - 160 * e.a); c.stroke();
      }
      for (const f of fw) drawFirework(c, Wd, v.hY + H * 0.15, f);
      Scenery.drawFlyers(c);
    }
    Scenery.drawFarAndLayers(c);
    if (typeof Post !== 'undefined' && Post.enabled) {
      Scenery.lightsForPost();
      if (W === 'forest') Post.lightUV(0.5, 0.12, 0.45, [0.35, 1, 0.7], 0.08 + Math.sin(t * 0.7) * 0.04);
      for (const f of fw) if (f.burst && f.bt < 1.2) Post.light(f.x * Wd, f.ty * (v.hY + H * 0.15), H * 0.3, [parseInt(f.c.slice(1, 3), 16) / 255, parseInt(f.c.slice(3, 5), 16) / 255, parseInt(f.c.slice(5, 7), 16) / 255], (1.2 - f.bt) * 0.7);
    }
    if (cfg.snow) drawSnow(c, Wd, H, 0, cfg.snow);
    if (cfg.motes) drawMotes(c, Wd, H);
  }

  function drawAurora(c, Wd, H, alpha) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      c.beginPath();
      const base = H * (0.12 + b * 0.07);
      for (let x = 0; x <= Wd; x += 24) { const y = base + Math.sin(x * 0.003 + t * 0.4 + b) * 40 + Math.sin(x * 0.009 - t * 0.7) * 18; x === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      for (let x = Wd; x >= 0; x -= 24) { const y = base + 130 + Math.sin(x * 0.004 + t * 0.3 + b * 2) * 30; c.lineTo(x, y); }
      const g = c.createLinearGradient(0, base - 40, 0, base + 160);
      const col = [['80,255,180', '60,140,255'], ['140,255,140', '170,90,255'], ['90,220,255', '255,90,200']][b];
      g.addColorStop(0, `rgba(${col[0]},0)`); g.addColorStop(0.35, `rgba(${col[0]},${alpha * (0.35 + 0.15 * Math.sin(t + b))})`); g.addColorStop(1, `rgba(${col[1]},0)`);
      c.fillStyle = g; c.fill();
    }
    c.restore();
  }
  function drawSleigh(c, Wd, H, e) {
    const k = e.t / e.dur, x = e.dir > 0 ? -0.15 * Wd + k * 1.3 * Wd : 1.15 * Wd - k * 1.3 * Wd, y = e.y * H + Math.sin(k * 9) * 14;
    c.save(); c.translate(x, y); c.scale(e.dir * 0.9, 0.9);
    c.fillStyle = 'rgba(10,15,40,.85)';
    for (let i = 0; i < 4; i++) { // reindeer team, galloping
      const rx = 40 + i * 46, ry = Math.sin(e.t * 12 + i) * 4;
      c.beginPath(); c.ellipse(rx, ry, 16, 7, 0, 0, TAU); c.fill();
      c.fillRect(rx + 10, ry - 12, 4, 10); c.beginPath(); c.arc(rx + 16, ry - 13, 5, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(10,15,40,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(rx + 15, ry - 17); c.lineTo(rx + 12, ry - 26); c.moveTo(rx + 18, ry - 17); c.lineTo(rx + 22, ry - 25); c.stroke();
      const lg = Math.sin(e.t * 14 + i) * 6; c.lineWidth = 2.5; c.beginPath(); c.moveTo(rx - 8, ry + 4); c.lineTo(rx - 12 - lg, ry + 16); c.moveTo(rx + 8, ry + 4); c.lineTo(rx + 12 + lg, ry + 16); c.stroke();
    }
    c.strokeStyle = 'rgba(255,220,140,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(180, 0); c.stroke();
    c.beginPath(); c.moveTo(-50, -18); c.lineTo(0, -14); c.lineTo(6, 8); c.lineTo(-56, 10); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(10,15,40,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-60, 16); c.lineTo(8, 16); c.quadraticCurveTo(18, 16, 16, 6); c.stroke();
    c.beginPath(); c.arc(-30, -24, 9, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-44, -24, 12, 9, 0, 0, TAU); c.fill();
    // sparkle trail
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) { const tx = x - e.dir * (40 + i * 20), ty = y + 8 + Math.sin(e.t * 8 + i) * 6; c.globalAlpha = (1 - i / 14) * 0.8; c.fillStyle = i % 2 ? '#ffe68a' : '#fff'; c.beginPath(); c.arc(tx, ty, 3 - i * 0.15, 0, TAU); c.fill(); }
    c.restore();
  }
  function drawTrain(c, Wd, H, e) {
    const k = e.t / e.dur, x = -300 + k * (Wd + 600), y = H * 0.31;
    c.save(); c.translate(x, y);
    const cars = ['#d6293a', '#2fae4e', '#ffc93c', '#3fa9f5'];
    for (let i = 0; i < 4; i++) {
      const cx = -i * 70; c.fillStyle = cars[i]; c.fillRect(cx - 30, -26, 60, 26);
      c.fillStyle = '#222'; for (const wx of [-18, 18]) { c.beginPath(); c.arc(cx + wx, 3, 8, 0, TAU); c.fill(); }
      if (i === 0) { c.fillStyle = '#333'; c.fillRect(cx + 10, -48, 12, 22); }
    }
    c.restore();
    c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ddd';
    for (let i = 0; i < 6; i++) { const sx = x + 16 - i * 22, sy = y - 54 - i * 10 + Math.sin(e.t * 4 + i) * 4; c.beginPath(); c.arc(sx, sy, 8 + i * 3, 0, TAU); c.fill(); }
    c.restore();
  }
  function drawFirework(c, Wd, H, f) {
    c.save(); c.globalCompositeOperation = 'lighter';
    if (!f.burst) { c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(f.x * Wd, f.y * H, 3, 0, TAU); c.fill(); }
    else {
      const k = f.bt / 2.2;
      for (const p of f.parts) {
        const r = p.v * Math.min(1, f.bt * 2.4) * H, x = f.x * Wd + Math.cos(p.a) * r, y = f.ty * H + Math.sin(p.a) * r + f.bt * f.bt * 18;
        c.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(f.bt * 30 + p.a * 7)); c.fillStyle = f.c; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill();
      }
      if (f.bt < 0.3) { c.globalAlpha = (0.3 - f.bt); const g = c.createRadialGradient(f.x * Wd, f.ty * H, 0, f.x * Wd, f.ty * H, 200); g.addColorStop(0, f.c); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(f.x * Wd - 200, f.ty * H - 200, 400, 400); }
    }
    c.restore();
  }
  function drawWalker(c, Wd, H, w, cfg) {
    const x = w.x * Wd, y = H * (cfg.indoors ? 0.66 : 0.72) + w.y * 8, b = Math.abs(Math.sin(w.p)) * 4;
    c.save(); c.translate(x, y - b); c.scale(w.dir, 1); c.globalAlpha = 0.75;
    c.fillStyle = cfg.indoors ? 'rgba(50,20,8,.8)' : 'rgba(18,26,60,.8)';
    if (w.k === 'penguin') { c.beginPath(); c.ellipse(0, -14, 9, 14, 0, 0, TAU); c.fill(); }
    else if (w.k === 'deer') { c.beginPath(); c.ellipse(0, -18, 18, 8, 0, 0, TAU); c.fill(); c.fillRect(12, -32, 4, 14); c.beginPath(); c.arc(16, -33, 5, 0, TAU); c.fill(); const l = Math.sin(w.p) * 5; c.fillRect(-12 + l, -12, 3, 12); c.fillRect(10 - l, -12, 3, 12); }
    else { c.beginPath(); c.ellipse(0, -14, 7, 12, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -30, 6, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-6, -33); c.lineTo(9, -46); c.lineTo(6, -32); c.fill(); const l = Math.sin(w.p) * 4; c.fillRect(-4 + l, -4, 3, 6); c.fillRect(2 - l, -4, 3, 6); }
    if (w.gift) { c.globalAlpha = 0.9; c.fillStyle = ['#d6293a', '#2fae4e', '#ffc93c'][(w.y * 3) | 0]; c.fillRect(6, -26, 12, 12); c.fillStyle = '#fff'; c.fillRect(11, -26, 2, 12); }
    c.restore();
  }
  function drawSnow(c, Wd, H, layer, density) {
    const wind = Math.sin(t * 0.3) * 0.6 + 0.4;
    c.fillStyle = '#fff';
    for (const s of snow) {
      if (s.d !== layer && !(layer === 2 && s.d === 2)) continue;
      if (layer === 0 && s.d !== 0) continue;
      const sp = [0.035, 0.07, 0.13][s.d] * s.sp, sz = [1.4, 2.6, 4.5][s.d];
      const y = ((s.y + t * sp) % 1.05) * H, x = (((s.x + t * sp * 0.4 * wind + Math.sin(t * 0.8 + s.p) * 0.01) % 1) + 1) % 1 * Wd;
      c.globalAlpha = [0.6, 0.8, 0.85][s.d] * Math.min(1, density);
      c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  function drawMotes(c, Wd, H) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const x = (m.x * Wd + Math.sin(t * 0.3 + m.p) * 40), y = ((m.y - t * 0.01 * m.s) % 1 + 1) % 1 * H;
      c.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + m.p); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, m.s, 0, TAU); c.fill();
    }
    c.restore();
  }

  // World-space: trees and ground (drawn with the camera transform)
  function drawWorldBack(c, cam, levelW) {
    const cfg = WORLDS[W];
    if (cfg.outdoors && !Assets.img[cfg.img]) for (const tr of trees) if (tr.back) drawTree(c, tr, 0.55);
  }
  function drawTree(c, tr, alpha) {
    const sway = Math.sin(t * 1.2 + tr.p) * 0.03;
    c.save(); c.translate(tr.x, Game.GROUND); c.scale(tr.s, tr.s); c.rotate(sway); c.globalAlpha = alpha;
    c.fillStyle = '#3a2412'; c.fillRect(-12, -40, 24, 40);
    for (let i = 0; i < 4; i++) {
      const w = 120 - i * 24, y = -40 - i * 60;
      c.fillStyle = i % 2 ? '#1f6b3a' : '#17552e'; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, y - 110); c.lineTo(w, y); c.closePath(); c.fill();
      c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(-w * 0.6, y - 40); c.quadraticCurveTo(0, y - 70, w * 0.6, y - 40); c.lineTo(0, y - 108); c.closePath(); c.fill();
    }
    // twinkling bulbs
    for (let i = 0; i < 10; i++) { const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i * 1.7 + tr.p)); c.globalAlpha = alpha * a; c.fillStyle = ['#ff4a5a', '#ffd84a', '#5ad8ff', '#7aff7a'][i % 4]; c.beginPath(); c.arc(Math.sin(i * 2.3) * (90 - i * 7), -60 - i * 22, 6, 0, TAU); c.fill(); }
    c.restore();
  }
  function drawGround(c, cam, levelW) {
    const cfg = WORLDS[W], G = Game.GROUND, x0 = -2000, x1 = levelW + 2000;
    if (cfg.ground === 'wood') {
      const g = c.createLinearGradient(0, G, 0, G + 500); g.addColorStop(0, '#9a5a2a'); g.addColorStop(1, '#3a1a08');
      c.fillStyle = g; c.fillRect(x0, G, x1 - x0, 1200);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; for (let y = G + 40; y < G + 600; y += 46) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
      c.fillStyle = '#b8402a'; c.fillRect(x0, G, x1 - x0, 14); c.fillStyle = '#ffc93c'; c.fillRect(x0, G + 14, x1 - x0, 5);
    } else {
      const g = c.createLinearGradient(0, G - 30, 0, G + 400);
      if (cfg.ground === 'cobble') { g.addColorStop(0, '#f4fbff'); g.addColorStop(0.08, '#dce9f7'); g.addColorStop(0.1, '#6b6478'); g.addColorStop(1, '#2a2438'); }
      else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#d8ebfb'); g.addColorStop(1, '#7c9cc8'); }
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x0, G + 1500);
      for (let x = x0; x <= x1; x += 60) c.lineTo(x, G - 8 - Math.sin(x * 0.01) * 7 - Math.sin(x * 0.037) * 4);
      c.lineTo(x1, G + 1500); c.fill();
      // sparkles in the snow
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 60; i++) { const sx = (i * 397) % (x1 - x0) + x0, sy = G + ((i * 131) % 120); const a = Math.max(0, Math.sin(t * 3 + i * 2.1)); c.globalAlpha = a * 0.8; c.fillStyle = '#fff'; c.fillRect(sx - 3 * a, sy, 6 * a, 1.5); c.fillRect(sx, sy - 3 * a, 1.5, 6 * a); }
      c.restore();
    }
  }
  function drawWorldFront(c, cam, levelW) {
    const cfg = WORLDS[W];
    if (cfg.outdoors && !Assets.img[cfg.img]) for (const tr of trees) if (!tr.back && (tr.x < 120 || tr.x > levelW - 200)) drawTree(c, tr, 1);
  }
  // screen-space overlay: front snow, string lights, vignette
  function drawOverlay(c, Wd, H) {
    const cfg = WORLDS[W];
    if (cfg.snow) { drawSnow(c, Wd, H, 1, cfg.snow); drawSnow(c, Wd, H, 2, cfg.snow); }
    if (cfg.lights || cfg.indoors) {
      c.strokeStyle = '#1d3a1d'; c.lineWidth = 3; c.beginPath();
      const sag = 26, seg = Wd / 6;
      for (let i = 0; i < 6; i++) { c.moveTo(i * seg, 0); c.quadraticCurveTo(i * seg + seg / 2, sag * 2, (i + 1) * seg, 0); }
      c.stroke();
      for (let i = 0; i < 6; i++) for (let j = 1; j < 8; j++) {
        const u = j / 8, x = i * seg + u * seg, y = 2 * u * (1 - u) * sag * 2;
        const on = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + (i * 8 + j) * 0.9));
        const col = ['#ff4a5a', '#ffd84a', '#5ad8ff', '#7aff7a'][(i * 8 + j) % 4];
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = on * 0.5; const g = c.createRadialGradient(x, y + 10, 0, x, y + 10, 26); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(x - 26, y - 16, 52, 52); c.restore();
        c.fillStyle = col; c.globalAlpha = 0.5 + on * 0.5; c.beginPath(); c.ellipse(x, y + 10, 5, 8, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
      }
    }
    const v = c.createRadialGradient(Wd / 2, H / 2, Math.min(Wd, H) * 0.45, Wd / 2, H / 2, Math.max(Wd, H) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, cfg.indoors ? 'rgba(30,10,0,.45)' : 'rgba(0,5,25,.45)');
    c.fillStyle = v; c.fillRect(0, 0, Wd, H);
  }
  return { WORLDS, setWorld, update, drawFar, drawWorldBack, drawGround, drawWorldFront, drawOverlay, get world() { return W; }, get time() { return t; } };
})();
