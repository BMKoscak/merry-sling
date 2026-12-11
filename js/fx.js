// Visual effects (O(1) compaction + frustum-culled edition): particles, shockwaves, score popups, banners, screen shake, flashes.
const FX = (() => {
  const P = [], rings = [], pops = [], banners = [], lights = [];
  // Camera shake uses the "trauma" model: hits add trauma (0..1), shake = trauma^2 sampled from
  // smooth noise (translation + a little roll), so small knocks are subtle and big blasts are violent.
  let trauma = 0, shakeT = 0, flash = 0, flashColor = '#fff', overwriteIdx = 0;
  const nz = (() => { const g = new Float32Array(512); for (let i = 0; i < 512; i++) g[i] = Math.random() * 2 - 1; return (seed, x) => { x += seed * 97.13; const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return g[(i & 511)] * (1 - u) + g[((i + 1) & 511)] * u; }; })();
  // Soft round sprites per colour (cached): particles become glowing blobs instead of flat vector dots.
  const softCache = new Map();
  function soft(col, hard = 0.25) {
    const key = col + hard; let cv = softCache.get(key);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, col); g.addColorStop(hard, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      // a transparent end-stop in black can grey the edge: redraw with the colour's own alpha falloff
      x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, 64, 64);
      softCache.set(key, cv);
    }
    return cv;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  const MAXP = 1400;

  function add(p) {
    if (P.length < MAXP) P.push(p);
    else { P[overwriteIdx] = p; overwriteIdx = (overwriteIdx + 1) % MAXP; }
  }
  // kinds: snow, shard, crumb, confetti, spark, smoke, star, fire, candy, glow, note, flake, dark
  function burst(x, y, kind, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const spr = o.spread ?? 1;
      const a = o.angle != null ? o.angle + rnd(-spr, spr) : rnd(0, TAU);
      const sp = rnd(o.min ?? 2, o.max ?? 9);
      add({
        kind, x: x + rnd(-(o.rx || 0), o.rx || 0), y: y + rnd(-(o.ry || 0), o.ry || 0),
        vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0) - (o.up || 0),
        life: 0, max: rnd(o.lmin ?? 0.6, o.lmax ?? 1.4), size: rnd(o.smin ?? 4, o.smax ?? 10),
        rot: rnd(0, TAU), vr: rnd(-0.3, 0.3), g: o.g ?? 0.35, drag: o.drag ?? 0.985,
        color: o.colors ? o.colors[(Math.random() * o.colors.length) | 0] : o.color || '#fff',
      });
    }
  }
  const PALETTE = {
    ice: ['#e9f9ff', '#bfe9ff', '#8fd3f5', '#ffffff'],
    ginger: ['#c26b2a', '#a2561e', '#e8a45e', '#fff'],
    candy: ['#ffffff', '#d6293a', '#ff7a8a'],
    wood: ['#8a5a2b', '#6b4220', '#b07a44'],
    confetti: ['#d6293a', '#2fae4e', '#ffc93c', '#3fa9f5', '#ffffff', '#ff6bd6'],
    fire: ['#fff3a0', '#ffc93c', '#ff7a00', '#ff3d00'],
    gold: ['#fff6c8', '#ffd84a', '#ffb400'],
    dark: ['#c77dff', '#7b2cbf', '#ff6b35', '#240046'],
  };
  function ring(x, y, r, color = '#fff', w = 18, dur = 0.5) { rings.push({ x, y, r, color, w, t: 0, dur }); }
  function popup(x, y, text, o = {}) { pops.push({ x, y, text, t: 0, color: o.color || '#fff', size: o.size || 34, stroke: o.stroke || '#0a1a3a', dur: o.dur || 1.1 }); }
  function banner(text, o = {}) { banners.length = 0; banners.push({ text, t: 0, dur: o.dur || 1.6, color: o.color || '#ffc93c', size: o.size || 110, sub: o.sub }); }
  function addShake(v) { if (Game.settings.shake) trauma = Math.min(1, trauma + v / 30); }
  function doFlash(v, c = '#fff') { flash = Math.max(flash, v); flashColor = c; }
  function light(x, y, r, color, dur) { lights.push({ x, y, r, color, t: 0, dur }); }

  function update(dt) {
    const k = dt * 60;
    // O(1) swap-pop compaction instead of O(N^2) splice!
    let n = P.length;
    for (let i = n - 1; i >= 0; i--) {
      const p = P[i]; p.life += dt;
      if (p.life >= p.max) { P[i] = P[--n]; continue; }
      p.vy += p.g * k * (p.kind === 'smoke' || p.kind === 'glow' || p.kind === 'dark' || p.kind === 'note' ? -0.15 : 1);
      const dr = Math.pow(p.drag, k);
      p.vx *= dr; p.vy *= dr;
      if (p.kind === 'confetti') { p.vx += Math.sin(p.life * 8 + p.rot) * 0.15 * k; p.vy = Math.min(p.vy, 3); }
      else if (p.kind === 'snow' || p.kind === 'flake') p.vx += Math.sin(p.life * 5 + p.rot) * 0.05 * k;
      else if (p.kind === 'note') p.vx += Math.sin(p.life * 4 + p.rot) * 0.08 * k;
      p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k;
      if (p.y > Game.GROUND - 4 && p.kind !== 'smoke' && p.kind !== 'glow' && p.kind !== 'dark' && p.kind !== 'note') {
        p.y = Game.GROUND - 4; p.vy *= -0.3; p.vx *= 0.7;
      }
    }
    P.length = n;
    if (overwriteIdx >= n) overwriteIdx = 0;

    for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt; if (rings[i].t > rings[i].dur) rings.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > pops[i].dur) pops.splice(i, 1); }
    for (let i = banners.length - 1; i >= 0; i--) { banners[i].t += dt; if (banners[i].t > banners[i].dur) banners.splice(i, 1); }
    for (let i = lights.length - 1; i >= 0; i--) { lights[i].t += dt; if (lights[i].t > lights[i].dur) lights.splice(i, 1); }
    trauma = Math.max(0, trauma - dt * 1.35); shakeT += dt; flash *= Math.pow(0.88, k);
  }
  function shakeOffset() {
    const s = trauma * trauma, f = shakeT * 24;
    return { x: 34 * s * nz(1, f), y: 30 * s * nz(2, f), r: 0.018 * s * nz(3, f * 0.8) };
  }

  function drawWorld(c) {
    // Viewport frustum bounds in world space
    let xMin = -1e9, xMax = 1e9, yMin = -1e9, yMax = 1e9;
    if (typeof Game !== 'undefined' && Game.cam && Game.size) {
      const cam = Game.cam, sz = Game.size, hw = sz.W / (2 * cam.zoom) + 260, hh = sz.H / (2 * cam.zoom) + 260;
      xMin = cam.x - hw; xMax = cam.x + hw; yMin = cam.y - hh; yMax = cam.y + hh;
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.x + l.r < xMin || l.x - l.r > xMax) continue;
      const a = 1 - l.t / l.dur, g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * (0.6 + 0.4 * (l.t / l.dur)));
      g.addColorStop(0, l.color.replace('A', (0.55 * a).toFixed(3))); g.addColorStop(1, l.color.replace('A', '0'));
      c.fillStyle = g; c.beginPath(); c.arc(l.x, l.y, l.r, 0, TAU); c.fill();
    }
    c.restore();
    for (const p of P) {
      if (p.x < xMin || p.x > xMax || p.y < yMin || p.y > yMax) continue;
      const a = 1 - p.life / p.max;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, a * 1.6);
      const sp = Math.hypot(p.vx, p.vy);
      switch (p.kind) {
        case 'shard': {
          // tumbling ice shard with a bright facet edge
          c.scale(Math.cos(p.life * 9 + p.rot * 3), 1);
          c.fillStyle = p.color; c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.5, p.size * 0.6); c.lineTo(-p.size * 0.5, p.size * 0.4); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.5, p.size * 0.6); c.stroke();
          break;
        }
        case 'crumb': case 'candy':
          c.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.life * 7 + p.rot)));
          c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
          c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(-p.size / 2, p.size * 0.1, p.size, p.size * 0.2);
          break;
        case 'confetti': c.fillStyle = p.color; c.scale(1, Math.cos(p.life * 10 + p.rot)); c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); break;
        case 'spark': {
          // velocity-aligned streak (cheap motion blur) with a hot core
          c.rotate(-p.rot + Math.atan2(p.vy, p.vx)); c.globalCompositeOperation = 'lighter';
          const len = Math.min(26, Math.max(p.size * a, sp * 1.5)), w = Math.max(1, p.size * a * 0.45);
          c.globalAlpha *= 0.55; c.drawImage(soft(p.color, 0.35), -len, -w * 1.2, len * 2, w * 2.4);
          c.fillStyle = p.color; c.globalAlpha = Math.min(1, a * 1.6); c.fillRect(-len * 0.7, -w * 0.25, len * 1.4, w * 0.5);
          break;
        }
        case 'fire': { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * a * 0.8; const r = p.size * (0.4 + a) * 1.1; c.drawImage(soft(p.color, 0.2), -r, -r, r * 2, r * 2); break; }
        case 'smoke': { c.globalAlpha = a * 0.45; const r = p.size * (2.4 - a * 1.2); c.rotate(p.life * 0.6); c.drawImage(soft(p.color, 0.45), -r, -r, r * 2, r * 2); break; }
        case 'dark': { c.globalAlpha = a * 0.72; const r = p.size * (1.9 - a * 0.6); c.drawImage(soft(p.color, 0.4), -r, -r, r * 2, r * 2); break; }
        case 'glow': { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.4; const r = p.size * 1.3; c.drawImage(soft(p.color, 0.1), -r, -r, r * 2, r * 2); break; }
        case 'snow': { const r = p.size * 0.75; c.drawImage(soft(p.color, 0.5), -r, -r, r * 2, r * 2); break; }
        case 'flake': {
          c.strokeStyle = p.color; c.lineWidth = 2;
          for (let j = 0; j < 3; j++) { const an = j * Math.PI / 3; c.beginPath(); c.moveTo(-Math.cos(an) * p.size, -Math.sin(an) * p.size); c.lineTo(Math.cos(an) * p.size, Math.sin(an) * p.size); c.stroke(); }
          break;
        }
        case 'note': c.rotate(-p.rot); c.fillStyle = p.color; c.font = `900 ${Math.round(p.size * 2.2)}px Nunito, sans-serif`; c.fillText('♪', -p.size * 0.6, p.size * 0.6); break;
        case 'star': c.fillStyle = p.color; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? p.size * 0.45 : p.size; c.lineTo(Math.cos(i * TAU / 10) * r, Math.sin(i * TAU / 10) * r); } c.fill(); break;
        default: c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, p.size * 0.5, 0, TAU); c.fill();
      }
      c.restore();
    }
    for (const r of rings) {
      const k = r.t / r.dur, e = 1 - Math.pow(1 - k, 3);
      c.save(); c.globalAlpha = 1 - k; c.strokeStyle = r.color; c.lineWidth = r.w * (1 - k) + 1;
      c.beginPath(); c.arc(r.x, r.y, r.r * e, 0, TAU); c.stroke(); c.restore();
    }
    for (const p of pops) {
      const k = p.t / p.dur, s = k < 0.15 ? 0.4 + k / 0.15 * 0.9 : 1.3 - Math.min(0.3, (k - 0.15) * 1.5);
      c.save(); c.translate(p.x, p.y - k * 70); c.scale(s, s); c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      c.font = `${p.size}px "Lilita One", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = p.size * 0.22; c.strokeStyle = p.stroke; c.lineJoin = 'round'; c.strokeText(p.text, 0, 0);
      c.fillStyle = p.color; c.fillText(p.text, 0, 0); c.restore();
    }
  }
  function drawScreen(c, W, H) {
    for (const b of banners) {
      const k = b.t / b.dur;
      const s = k < 0.12 ? 2.4 - k / 0.12 * 1.4 : k > 0.85 ? 1 + (k - 0.85) * 2 : 1;
      const a = k > 0.85 ? 1 - (k - 0.85) / 0.15 : Math.min(1, k / 0.08);
      const size = b.size * Math.min(W / 1600, H / 900) * 1.15;
      c.save(); c.translate(W / 2, H * 0.36); c.rotate(Math.sin(b.t * 3) * 0.02); c.scale(s, s); c.globalAlpha = a;
      c.font = `${size}px "Lilita One", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = size * 0.2; c.strokeStyle = '#3a1200'; c.strokeText(b.text, 0, 0);
      const g = c.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#fff6c8'); g.addColorStop(0.5, b.color); g.addColorStop(1, '#c46a00');
      c.fillStyle = g; c.fillText(b.text, 0, 0);
      if (b.sub) { c.font = `${size * 0.32}px "Lilita One", Impact, sans-serif`; c.lineWidth = size * 0.08; c.strokeText(b.sub, 0, size * 0.75); c.fillStyle = '#fff'; c.fillText(b.sub, 0, size * 0.75); }
      c.restore();
    }
    if (flash > 0.01) { c.save(); c.globalAlpha = flash; c.fillStyle = flashColor; c.fillRect(0, 0, W, H); c.restore(); }
  }
  function clear() { P.length = 0; rings.length = 0; pops.length = 0; banners.length = 0; lights.length = 0; trauma = 0; flash = 0; overwriteIdx = 0; }

  function breakFx(x, y, mat, size = 1) {
    const n = Math.round(14 * size);
    if (mat === 'ice') { burst(x, y, 'shard', n, { colors: PALETTE.ice, max: 11, smin: 5, smax: 14 }); burst(x, y, 'spark', 8, { color: '#e9fbff', max: 6, lmax: 0.6 }); }
    else if (mat === 'ginger') { burst(x, y, 'crumb', n, { colors: PALETTE.ginger, max: 8, smin: 4, smax: 11 }); burst(x, y, 'smoke', 4, { color: '#e8c9a0', max: 2, g: 0 }); }
    else if (mat === 'candy') { burst(x, y, 'candy', n, { colors: PALETTE.candy, max: 10, smin: 4, smax: 9 }); burst(x, y, 'spark', 10, { colors: PALETTE.gold, max: 7, lmax: 0.5 }); }
    else if (mat === 'gift') { burst(x, y, 'confetti', 40, { colors: PALETTE.confetti, max: 12, up: 4, lmax: 2.4, g: 0.2 }); burst(x, y, 'star', 6, { colors: PALETTE.gold, max: 8, up: 3, smin: 8, smax: 14 }); }
    else burst(x, y, 'crumb', n, { colors: PALETTE.wood, max: 8 });
    burst(x, y, 'snow', 8, { color: '#fff', max: 4, smin: 3, smax: 7 });
    // billowing dust and a quick hot glint at the point of breakage
    burst(x, y, 'smoke', Math.round(3 + size * 3), { color: mat === 'ginger' || mat === 'wood' ? '#e2c49c' : '#eef4ff', max: 2.2, g: -0.02, lmin: 0.8, lmax: 1.6, smin: 10, smax: 22, rx: 14, ry: 10 });
    burst(x, y, 'glow', 2, { color: mat === 'ice' ? '#bfe9ff' : '#ffe2a8', max: 0.5, g: 0, lmin: 0.1, lmax: 0.2, smin: 12 * size, smax: 18 * size });
  }
  function explode(x, y, r = 220) {
    burst(x, y, 'fire', 30, { colors: PALETTE.fire, max: 13, g: -0.05, lmax: 0.75, smin: 8, smax: 18 });
    burst(x, y, 'smoke', 22, { color: '#2e2834', max: 4.5, g: 0, lmin: 1.1, lmax: 2.6, smin: 14, smax: 32 });
    burst(x, y, 'glow', 3, { color: '#ffd38a', max: 0.6, g: 0, lmin: 0.15, lmax: 0.25, smin: r * 0.16, smax: r * 0.24 });
    burst(x, y, 'spark', 16, { colors: PALETTE.fire, max: 9, g: 0.06, drag: 0.97, lmin: 1.2, lmax: 2.6, smin: 3, smax: 6 }); // lingering embers
    burst(x, y, 'spark', 40, { colors: PALETTE.gold, max: 18, lmax: 0.8 });
    burst(x, y, 'confetti', 20, { colors: PALETTE.confetti, max: 14, up: 4, lmax: 2 });
    ring(x, y, r, '#fff3c0', 26, 0.45); ring(x, y, r * 0.7, '#ff9a3c', 16, 0.6);
    light(x, y, r * 2, 'rgba(255,190,90,A)', 0.5);
    addShake(22); doFlash(0.35, '#fff3d0'); Post.kick(0.55);
  }
  return { get lightList() { return lights; }, get ringList() { return rings; }, burst, ring, popup, banner, addShake, doFlash, light, update, drawWorld, drawScreen, shakeOffset, clear, breakFx, explode, PALETTE };
})();
