// Character & prop rendering. Uses Nano Banana sprites when loaded, otherwise draws
// expressive vector fallbacks (with blinking eyes) so the game always looks finished.
const Art = (() => {
  const TAU = Math.PI * 2;
  function circ(c, x, y, r, fill, stroke, lw = 0.06) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } }
  function ell(c, x, y, rx, ry, rot, fill) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); }
  function eyes(c, x1, x2, y, r, st, color = '#1a1020') {
    // st: {blink 0..1, look {x,y}, mood}
    const bl = st.blink || 0, lx = (st.look?.x || 0) * r * 0.35, ly = (st.look?.y || 0) * r * 0.35;
    for (const x of [x1, x2]) {
      c.save(); c.translate(x, y);
      c.scale(1, Math.max(0.08, 1 - bl));
      circ(c, 0, 0, r, '#fff', '#1a1020', 0.04);
      circ(c, lx, ly, r * 0.55, color);
      circ(c, lx + r * 0.2, ly - r * 0.22, r * 0.18, '#fff');
      c.restore();
    }
    if (st.mood === 'angry') { c.strokeStyle = '#1a1020'; c.lineWidth = 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1 - r, y - r * 1.4); c.lineTo(x1 + r * 0.8, y - r * 0.8); c.moveTo(x2 + r, y - r * 1.4); c.lineTo(x2 - r * 0.8, y - r * 0.8); c.stroke(); }
  }
  function smile(c, y, w, open, color = '#5a1020') {
    c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + w * (open ? 1.3 : 0.8), w, y);
    if (open) { c.closePath(); c.fillStyle = color; c.fill(); } else { c.strokeStyle = color; c.lineWidth = 0.07; c.lineCap = 'round'; c.stroke(); }
  }
  function grad(c, r0, r1, stops) { const g = c.createRadialGradient(-0.3, -0.35, r0, 0, 0, r1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

  const V = {
    santa(c, s) {
      circ(c, 0, 0.05, 0.95, grad(c, 0.1, 1, ['#ff6b6b', '#d6293a', '#8e1220']), '#5a0a14');
      ell(c, 0, 0.42, 0.75, 0.45, 0, '#fff'); circ(c, -0.4, 0.2, 0.3, '#fff'); circ(c, 0.4, 0.2, 0.3, '#fff');
      circ(c, 0, -0.05, 0.46, '#ffd7b8');
      eyes(c, -0.18, 0.18, -0.12, 0.12, s);
      circ(c, 0, 0.05, 0.1, '#f08a8a');
      ell(c, -0.18, 0.18, 0.2, 0.09, -0.3, '#fff'); ell(c, 0.18, 0.18, 0.2, 0.09, 0.3, '#fff');
      c.beginPath(); c.moveTo(-0.62, -0.38); c.quadraticCurveTo(0.1, -1.3, 0.75, -1.05); c.lineTo(0.55, -0.4); c.closePath(); c.fillStyle = '#d6293a'; c.fill();
      ell(c, 0, -0.42, 0.7, 0.17, 0, '#fff'); circ(c, 0.8, -1.05, 0.17, '#fff');
    },
    elf(c, s) {
      circ(c, 0, 0.1, 0.9, grad(c, 0.1, 1, ['#6fe08a', '#2fae4e', '#16672b']), '#0d3d1a');
      c.beginPath(); c.moveTo(-0.85, -0.05); c.lineTo(-1.25, -0.4); c.lineTo(-0.75, 0.2); c.fillStyle = '#ffd7b8'; c.fill();
      c.beginPath(); c.moveTo(0.85, -0.05); c.lineTo(1.25, -0.4); c.lineTo(0.75, 0.2); c.fill();
      circ(c, 0, 0.05, 0.62, '#ffd7b8');
      eyes(c, -0.22, 0.22, -0.02, 0.14, s);
      smile(c, 0.25, 0.22, true); circ(c, -0.38, 0.18, 0.08, '#ffa3a3'); circ(c, 0.38, 0.18, 0.08, '#ffa3a3');
      c.beginPath(); c.moveTo(-0.7, -0.35); c.quadraticCurveTo(0, -1.4, 0.9, -1.2); c.lineTo(0.7, -0.35); c.closePath(); c.fillStyle = '#2fae4e'; c.fill();
      ell(c, 0, -0.38, 0.72, 0.14, 0, '#d6293a'); circ(c, 0.92, -1.2, 0.14, '#ffc93c');
    },
    reindeer(c, s) {
      c.strokeStyle = '#7a4a1d'; c.lineWidth = 0.13; c.lineCap = 'round';
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.35 * k, -0.7); c.quadraticCurveTo(0.8 * k, -1.2, 0.75 * k, -1.45); c.moveTo(0.6 * k, -1.05); c.lineTo(0.95 * k, -1.1); c.moveTo(0.48 * k, -0.85); c.lineTo(0.35 * k, -1.2); c.stroke(); }
      ell(c, -0.85, -0.45, 0.3, 0.14, -0.5, '#a0662e'); ell(c, 0.85, -0.45, 0.3, 0.14, 0.5, '#a0662e');
      circ(c, 0, 0, 0.92, grad(c, 0.1, 1, ['#c98a4e', '#9a5b26', '#5e3410']), '#3d2008');
      ell(c, 0, 0.42, 0.5, 0.38, 0, '#f2d2a8');
      eyes(c, -0.27, 0.27, -0.15, 0.15, s);
      ell(c, 0, 0.25, 0.17, 0.12, 0, '#3b2416'); circ(c, -0.05, 0.21, 0.04, '#fff');
      smile(c, 0.5, 0.16, false, '#3b2416');
      c.beginPath(); c.arc(0, 0.86, 0.5, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = '#d6293a'; c.lineWidth = 0.14; c.stroke();
      circ(c, 0, 1.0, 0.13, '#ffc93c', '#a87000');
    },
    gingerbread(c, s) {
      const g = grad(c, 0.1, 1, ['#e8a45e', '#c26b2a', '#7a3d10']);
      c.fillStyle = g; c.beginPath();
      c.arc(0, -0.45, 0.48, 0, TAU); c.fill();
      c.beginPath(); c.roundRect(-0.48, -0.1, 0.96, 0.85, 0.3); c.fill();
      ell(c, -0.7, 0.05, 0.32, 0.18, -0.4, g); ell(c, 0.7, 0.05, 0.32, 0.18, 0.4, g);
      ell(c, -0.3, 0.78, 0.2, 0.3, 0.2, g); ell(c, 0.3, 0.78, 0.2, 0.3, -0.2, g);
      c.strokeStyle = '#fff'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.85, 0.0); c.quadraticCurveTo(-0.7, 0.1, -0.55, 0.0); c.moveTo(0.85, 0.0); c.quadraticCurveTo(0.7, 0.1, 0.55, 0.0); c.stroke();
      eyes(c, -0.16, 0.16, -0.5, 0.11, s);
      smile(c, -0.28, 0.17, false, '#fff');
      circ(c, 0, 0.1, 0.07, '#d6293a'); circ(c, 0, 0.32, 0.07, '#2fae4e'); circ(c, 0, 0.54, 0.07, '#d6293a');
    },
    snowman(c, s) {
      circ(c, 0, 0.35, 0.72, grad(c, 0.1, 0.8, ['#ffffff', '#e4f2ff', '#a9c6e6']), '#7c9cc2');
      circ(c, 0, -0.45, 0.5, grad(c, 0.05, 0.6, ['#ffffff', '#e8f4ff', '#b0cbe8']), '#7c9cc2');
      eyes(c, -0.17, 0.17, -0.52, 0.1, s);
      c.beginPath(); c.moveTo(0, -0.4); c.lineTo(0.42, -0.33); c.lineTo(0, -0.3); c.fillStyle = '#ff8a1f'; c.fill();
      for (let i = -2; i <= 2; i++) circ(c, i * 0.08, -0.18 + Math.abs(i) * -0.03, 0.03, '#333');
      c.fillStyle = '#d6293a'; c.beginPath(); c.roundRect(-0.5, -0.08, 1.0, 0.16, 0.08); c.fill(); c.fillRect(0.2, -0.02, 0.16, 0.45);
      c.fillStyle = '#1b1b2a'; c.fillRect(-0.36, -1.25, 0.72, 0.55); c.fillRect(-0.55, -0.75, 1.1, 0.1);
      c.fillStyle = '#2fae4e'; c.fillRect(-0.36, -0.86, 0.72, 0.1);
      circ(c, 0, 0.25, 0.06, '#333'); circ(c, 0, 0.5, 0.06, '#333');
    },
    penguin(c, s) {
      circ(c, 0, 0.05, 0.95, grad(c, 0.1, 1, ['#4a5a7a', '#232c45', '#0e1220']), '#05070d');
      ell(c, 0, 0.25, 0.65, 0.68, 0, '#fff');
      ell(c, -0.22, -0.3, 0.3, 0.3, 0, '#fff'); ell(c, 0.22, -0.3, 0.3, 0.3, 0, '#fff');
      eyes(c, -0.22, 0.22, -0.3, 0.13, s);
      c.beginPath(); c.moveTo(-0.15, -0.08); c.lineTo(0.15, -0.08); c.lineTo(0, 0.12); c.fillStyle = '#ffa31a'; c.fill();
      circ(c, -0.45, 0.0, 0.08, '#ffb0b0'); circ(c, 0.45, 0.0, 0.08, '#ffb0b0');
      c.fillStyle = '#d6293a'; c.beginPath(); c.roundRect(-0.7, 0.22, 1.4, 0.18, 0.09); c.fill();
      c.fillStyle = '#2fae4e'; for (let i = -3; i <= 3; i++) c.fillRect(i * 0.2 - 0.04, 0.22, 0.08, 0.18);
      c.fillStyle = '#d6293a'; c.fillRect(0.3, 0.3, 0.2, 0.5);
    },
    nutcracker(c, s) {
      c.fillStyle = '#d6293a'; c.beginPath(); c.roundRect(-0.55, 0.15, 1.1, 0.85, 0.15); c.fill();
      c.fillStyle = '#ffc93c'; c.fillRect(-0.55, 0.45, 1.1, 0.1); circ(c, 0, 0.3, 0.06, '#ffc93c'); circ(c, 0, 0.7, 0.06, '#ffc93c');
      c.fillStyle = '#ffd7b8'; c.beginPath(); c.roundRect(-0.42, -0.5, 0.84, 0.72, 0.12); c.fill();
      c.fillStyle = '#1a1a1a'; c.beginPath(); c.roundRect(-0.48, -1.3, 0.96, 0.85, 0.12); c.fill();
      c.fillStyle = '#ffc93c'; c.fillRect(-0.48, -0.55, 0.96, 0.1); circ(c, 0, -1.0, 0.13, '#ffc93c'); circ(c, 0, -1.32, 0.12, '#d6293a');
      eyes(c, -0.16, 0.16, -0.22, 0.1, s);
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-0.3, 0.0, 0.6, 0.18, 0.04); c.fill(); c.strokeStyle = '#999'; c.lineWidth = 0.02; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 0.1, 0); c.lineTo(i * 0.1, 0.18); c.stroke(); }
      ell(c, 0, -0.04, 0.3, 0.08, 0, '#fff');
    },
    ornament(c, s) {
      circ(c, 0, 0.08, 0.9, grad(c, 0.05, 1, ['#d8fbff', '#3fc0d8', '#14708e']), '#0a3a4d');
      c.strokeStyle = '#ffc93c'; c.lineWidth = 0.1; c.beginPath(); c.ellipse(0, 0.08, 0.9, 0.25, 0, 0, TAU); c.stroke();
      c.fillStyle = '#c9c9c9'; c.fillRect(-0.22, -0.98, 0.44, 0.22);
      c.strokeStyle = '#4a3a2a'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0, -0.98); c.quadraticCurveTo(0.3, -1.3, 0.45, -1.25); c.stroke();
      const sp = (s.t * 9) % 1; circ(c, 0.45, -1.25, 0.08 + sp * 0.08, sp < 0.5 ? '#ffec80' : '#ff8a1f');
      ell(c, -0.35, -0.35, 0.22, 0.12, -0.6, 'rgba(255,255,255,.7)');
      eyes(c, -0.25, 0.25, 0.25, 0.13, { ...s, mood: 'angry' });
    },
    candycane(c, s) {
      c.lineCap = 'round'; c.lineWidth = 0.42;
      const path = () => { c.beginPath(); c.moveTo(0.1, 1.0); c.lineTo(0.1, -0.35); c.arc(-0.25, -0.35, 0.35, 0, Math.PI, true); c.lineTo(-0.6, -0.1); };
      c.strokeStyle = '#fff'; path(); c.stroke();
      c.setLineDash([0.18, 0.18]); c.strokeStyle = '#d6293a'; path(); c.stroke(); c.setLineDash([]);
      eyes(c, 0.0, 0.25, 0.2, 0.11, s); smile(c, 0.45, 0.12, true);
    },
    // ---------- enemies ----------
    imp(c, s) {
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.3 * k, -0.6); c.quadraticCurveTo(0.9 * k, -1.0, 0.7 * k, -1.35); c.quadraticCurveTo(0.55 * k, -0.95, 0.12 * k, -0.75); c.fillStyle = '#e8d9b8'; c.fill(); }
      circ(c, 0, 0.05, 0.85, grad(c, 0.1, 1, ['#c25a3a', '#7d2a1a', '#3d0f08']), '#220603');
      ell(c, -0.85, -0.15, 0.25, 0.12, 0.4, '#7d2a1a'); ell(c, 0.85, -0.15, 0.25, 0.12, -0.4, '#7d2a1a');
      eyes(c, -0.26, 0.26, -0.1, 0.17, { ...s, mood: 'angry' }, '#b30000');
      c.beginPath(); c.moveTo(-0.35, 0.35); c.quadraticCurveTo(0, 0.6 + (s.talk || 0) * 0.2, 0.35, 0.35); c.closePath(); c.fillStyle = '#2a0505'; c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-0.25, 0.36); c.lineTo(-0.18, 0.48); c.lineTo(-0.1, 0.37); c.moveTo(0.1, 0.37); c.lineTo(0.18, 0.48); c.lineTo(0.25, 0.36); c.fill();
      c.strokeStyle = '#555'; c.lineWidth = 0.07; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(-0.6 + i * 0.32, 0.8); c.arc(-0.45 + i * 0.32, 0.8, 0.13, Math.PI, 0); } c.stroke();
    },
    golem(c, s) {
      c.fillStyle = grad(c, 0.1, 1, ['#f0fbff', '#9fdcf5', '#3d8fbf']);
      c.beginPath(); c.moveTo(-0.85, 0.9); c.lineTo(-0.95, -0.2); c.lineTo(-0.55, -0.85); c.lineTo(0.1, -1.0); c.lineTo(0.7, -0.75); c.lineTo(0.95, 0.0); c.lineTo(0.8, 0.9); c.closePath(); c.fill();
      c.strokeStyle = '#2a6f9a'; c.lineWidth = 0.05; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(-0.6, -0.6); c.lineTo(-0.2, -0.2); c.lineTo(-0.4, 0.3); c.moveTo(0.5, -0.5); c.lineTo(0.3, 0.1); c.stroke();
      eyes(c, -0.28, 0.28, -0.25, 0.15, { ...s, mood: 'angry' }, '#1aa8e0');
      c.fillStyle = '#1d4e6e'; c.beginPath(); c.moveTo(-0.35, 0.4); c.lineTo(-0.15, 0.3); c.lineTo(0, 0.42); c.lineTo(0.15, 0.3); c.lineTo(0.35, 0.4); c.lineTo(0.3, 0.52); c.lineTo(-0.3, 0.52); c.fill();
    },
    coal(c, s) {
      const fl = Math.sin(s.t * 18) * 0.06;
      for (let i = 0; i < 5; i++) { ell(c, (i - 2) * 0.28, -0.75 - Math.abs(Math.sin(s.t * 12 + i)) * 0.25, 0.15, 0.35 + fl, 0, i % 2 ? '#ffb400' : '#ff5a00'); }
      c.fillStyle = grad(c, 0.1, 1, ['#5a5560', '#232026', '#0a080b']);
      c.beginPath(); c.moveTo(-0.9, 0.2); c.lineTo(-0.6, -0.65); c.lineTo(0.2, -0.85); c.lineTo(0.85, -0.4); c.lineTo(0.9, 0.5); c.lineTo(0.2, 0.9); c.lineTo(-0.6, 0.75); c.closePath(); c.fill();
      ell(c, -0.25, -0.1, 0.17, 0.12, 0, '#ff7a00'); ell(c, 0.25, -0.1, 0.17, 0.12, 0, '#ff7a00');
      circ(c, -0.25, -0.1, 0.07, '#fff3a0'); circ(c, 0.25, -0.1, 0.07, '#fff3a0');
      smile(c, 0.3, 0.25, true, '#ff5a00');
    },
    jack(c, s) {
      c.fillStyle = '#6a2fae'; c.fillRect(-0.85, 0.05, 1.7, 0.95);
      c.fillStyle = '#ffc93c'; c.fillRect(-0.85, 0.05, 1.7, 0.12); c.fillRect(-0.08, 0.05, 0.16, 0.95);
      const bounce = Math.sin(s.t * 6) * 0.1;
      c.strokeStyle = '#bbb'; c.lineWidth = 0.08; c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(-0.25, 0.05 - i * 0.1 + bounce * i / 5); c.lineTo(0.25, 0.0 - i * 0.1 + bounce * i / 5); } c.stroke();
      c.save(); c.translate(0, -0.55 + bounce);
      circ(c, 0, 0, 0.42, '#fff4e6', '#555', 0.04);
      ell(c, -0.17, -0.05, 0.1, 0.1, 0, '#000'); ell(c, 0.17, -0.05, 0.1, 0.1, 0, '#000');
      c.beginPath(); c.arc(0, 0.12, 0.18, 0, Math.PI); c.fillStyle = '#c8102e'; c.fill();
      circ(c, 0, 0.03, 0.07, '#d6293a');
      c.fillStyle = '#d6293a'; c.beginPath(); c.moveTo(-0.4, -0.2); c.lineTo(-0.6, -0.7); c.lineTo(-0.1, -0.4); c.lineTo(0, -0.8); c.lineTo(0.1, -0.4); c.lineTo(0.6, -0.7); c.lineTo(0.4, -0.2); c.fill();
      c.restore();
    },
    yeti(c, s) {
      c.fillStyle = grad(c, 0.1, 1, ['#ffffff', '#dfe9f5', '#93a8c4']);
      c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 0.92 + (i % 2) * 0.08; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.45 * k, -0.7); c.quadraticCurveTo(1.0 * k, -1.0, 0.85 * k, -1.35); c.quadraticCurveTo(0.7 * k, -1.0, 0.3 * k, -0.85); c.fillStyle = '#c9b48a'; c.fill(); }
      ell(c, 0, 0.0, 0.62, 0.5, 0, '#8fb4dc');
      eyes(c, -0.25, 0.25, -0.12, 0.14, { ...s, mood: 'angry' }, '#2a3a8a');
      c.beginPath(); c.moveTo(-0.38, 0.2); c.quadraticCurveTo(0, 0.55 + (s.talk || 0) * 0.25, 0.38, 0.2); c.closePath(); c.fillStyle = '#2a1030'; c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-0.3, 0.22); c.lineTo(-0.22, 0.38); c.lineTo(-0.14, 0.24); c.moveTo(0.14, 0.24); c.lineTo(0.22, 0.38); c.lineTo(0.3, 0.22); c.fill();
    },
  };
  V.krampus = (c, s) => {
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.3 * k, -0.55); c.bezierCurveTo(1.1 * k, -0.9, 1.0 * k, -1.6, 0.55 * k, -1.7); c.quadraticCurveTo(0.8 * k, -1.1, 0.12 * k, -0.7); c.fillStyle = '#3a2a1a'; c.fill(); }
    V.imp(c, { ...s });
    c.fillStyle = '#e8e0d0'; c.beginPath(); c.moveTo(-0.4, 0.55); c.quadraticCurveTo(0, 1.4, 0.4, 0.55); c.fill();
  };
  V.toyking = (c, s) => {
    V.jack(c, s);
    c.save(); c.translate(0, -1.15 + Math.sin(s.t * 6) * 0.1);
    c.fillStyle = '#ffc93c'; c.beginPath(); c.moveTo(-0.35, 0.15); c.lineTo(-0.4, -0.25); c.lineTo(-0.18, -0.05); c.lineTo(0, -0.35); c.lineTo(0.18, -0.05); c.lineTo(0.4, -0.25); c.lineTo(0.35, 0.15); c.closePath(); c.fill();
    c.restore();
  };
  V.frostgiant = (c, s) => { V.golem(c, s); c.fillStyle = '#e8fbff'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 0.3 - 0.12, -0.9); c.lineTo(i * 0.3, -1.4 + Math.abs(i) * 0.15); c.lineTo(i * 0.3 + 0.12, -0.9); c.fill(); } };

  // sprite scale tweaks for generated images (how big the image is relative to physics radius)
  const IMG_SCALE = { candycane: 2.5, nutcracker: 2.5, gingerbread: 2.5, snowman: 2.5, imp: 2.6, jack: 2.6, yeti: 2.5, yetiboss: 2.6, toyking: 2.6, krampus: 2.8, coal: 2.5, golem: 2.6, frostgiant: 2.7 };

  // ---- Scene lighting for sprites ----
  // Each sprite frame gets cached masks (built once, ~200px): a white silhouette (hit flash), a rim-light
  // band on the edge facing the world's key light (moon / window) and a soft shade band on the far side.
  // The light direction is worked out per draw in the sprite's own space, so rotated, flipped and
  // tumbling characters stay lit from the right side.
  const LIGHT = {
    village: { rim: '#dceaff', shade: '#16244e', rk: 0.62, sk: 0.34 },
    forest: { rim: '#b8fff0', shade: '#0a2c46', rk: 0.6, sk: 0.34 },
    square: { rim: '#ffd8b4', shade: '#2a1640', rk: 0.62, sk: 0.34 },
    workshop: { rim: '#ffcf96', shade: '#3c1606', rk: 0.66, sk: 0.32 },
  };
  const NB = 16, maskCache = new Map();
  let maskOrder = [];
  function mask(img, mode, b, col) {
    const id = img.__mid || (img.__mid = Math.random().toString(36).slice(2));
    const key = id + mode + b + col; let cv = maskCache.get(key);
    if (cv) return cv;
    const R = Math.min(1, 200 / Math.max(img.width, img.height)), w = Math.max(2, Math.round(img.width * R)), h = Math.max(2, Math.round(img.height * R));
    cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, w, h);
    if (mode !== 'sil') {
      const a = b / NB * TAU, d = (mode === 'rim' ? 0.05 : 0.2) * Math.max(w, h), lx = Math.cos(a), ly = Math.sin(a);
      x.globalCompositeOperation = 'destination-out'; x.filter = `blur(${(d * (mode === 'rim' ? 0.35 : 0.5)).toFixed(1)}px)`;
      // rim: keep pixels whose neighbour toward the light is empty; shade: the same on the far side
      const s = mode === 'rim' ? -1 : 1;
      x.drawImage(img, s * lx * d, s * ly * d, w, h);
      x.filter = 'none';
    }
    maskCache.set(key, cv); maskOrder.push(key);
    if (maskOrder.length > 240) maskCache.delete(maskOrder.shift());
    return cv;
  }
  // which of the NB directions the key light comes from, in the sprite's local space
  function lightBucket(c) {
    const kl = typeof Scenery !== 'undefined' && Scenery.keyLight;
    if (!kl) return -1;
    const m = c.getTransform(), dpr = (typeof Game !== 'undefined' && Game.dpr) || 1;
    const vx = kl.x - m.e / dpr, vy = kl.y - m.f / dpr;
    const det = m.a * m.d - m.b * m.c; if (!det) return -1;
    const lx = (m.d * vx - m.c * vy) / det, ly = (-m.b * vx + m.a * vy) / det;
    return ((Math.round(Math.atan2(ly, lx) / TAU * NB) % NB) + NB) % NB;
  }
  function lightSprite(c, img, x, y, w, h, st) {
    if (st.lit) {
      const L = LIGHT[typeof BG !== 'undefined' && BG.world] || LIGHT.village, b = lightBucket(c);
      if (b >= 0) {
        const ga = c.globalAlpha;
        c.globalAlpha = ga * L.sk; c.drawImage(mask(img, 'shade', b, L.shade), x, y, w, h);
        c.globalAlpha = ga * L.rk * (st.litK ?? 1); c.drawImage(mask(img, 'rim', b, L.rim), x, y, w, h);
        c.globalAlpha = ga;
      }
    }
    if (st.flash > 0) { const ga = c.globalAlpha; c.globalAlpha = ga * Math.min(1, st.flash); c.drawImage(mask(img, 'sil', 0, '#fff'), x, y, w, h); c.globalAlpha = ga; }
  }

  // Draw a character centered at (x,y) with radius r. st: {t, blink, look, mood, squash:{x,y}, rot, flash, alpha, flip}
  function draw(c, key, x, y, r, st = {}) {
    c.save(); c.translate(x, y);
    if (st.rot) c.rotate(st.rot);
    const sq = st.squash || { x: 1, y: 1 };
    // secondary motion: idle breathing + weight shift, nervous trembling when scared
    let bx = 1, by = 1;
    if (st.t != null && !st.still) {
      const seed = (key.charCodeAt(0) * 7.3 + x * 0.013 + y * 0.007) % TAU;
      const pose0 = st.pose || 'idle';
      if (pose0 === 'idle' || pose0 === 'blink' || pose0 === 'laugh') { const b = Math.sin(st.t * 2.3 + seed); bx = 1 - b * 0.018; by = 1 + b * 0.028; c.rotate(Math.sin(st.t * 0.9 + seed) * 0.035); }
      else if (pose0 === 'scared') { c.translate(Math.sin(st.t * 47 + seed) * 0.025, 0); by = 0.97; }
      else if (pose0 === 'cheer') { const b = Math.abs(Math.sin(st.t * 8 + seed)); by = 1 + b * 0.06; bx = 1 - b * 0.04; }
    }
    c.scale(r * sq.x * bx * (st.flip ? -1 : 1), r * sq.y * by);
    if (st.alpha != null) c.globalAlpha *= st.alpha;
    const meta = Assets.animMeta[key];
    const pose = st.pose || (st.blink > 0.5 ? 'blink' : 'idle');
    const fr = meta && (Assets.img['anim_' + key + '_' + pose] || Assets.img['anim_' + key + '_idle']);
    const im = Assets.img[key];
    if (fr) {
      // frames share one crop box per character: size them so the idle body matches the old sprite width
      const k = IMG_SCALE[key] || 2.35, w = k / meta.bodyW, h = w * meta.h / meta.w;
      c.drawImage(fr, -w * meta.cx, -h * meta.cy - k * 0.04, w, h);
      lightSprite(c, fr, -w * meta.cx, -h * meta.cy - k * 0.04, w, h, st);
    } else if (im) {
      const k = IMG_SCALE[key] || 2.35, w = k, h = k * im.height / im.width;
      c.drawImage(im, -w / 2, -h / 2 - (h - k) * 0.25, w, h);
      lightSprite(c, im, -w / 2, -h / 2 - (h - k) * 0.25, w, h, st);
      if (st.blink > 0.5 && !st.noBlink) { /* generated art can't blink; a quick squint squash sells it instead */ }
    } else {
      (V[key] || V.imp)(c, st);
      if (st.flash > 0) { c.globalAlpha *= Math.min(1, st.flash) * 0.8; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 0.95, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  // Portrait for DOM (data URL), cached
  const portraitCache = {};
  function portrait(key, size = 96) {
    if (portraitCache[key + size]) return portraitCache[key + size];
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d');
    draw(c, key, size / 2, size / 2 + size * 0.06, size * 0.36, { t: 0, blink: 0, look: { x: 0.3, y: 0 } });
    return (portraitCache[key + size] = cv.toDataURL());
  }
  function clearCache() { for (const k in portraitCache) delete portraitCache[k]; }
  return { draw, portrait, clearCache, V };
})();
