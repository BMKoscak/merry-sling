// Unified input: pointer, keyboard (P1 arrows+Space, P2 WASD+F) and up to 4 gamepads.
const Input = (() => {
  const keys = {}, pressed = {};
  const pointer = { x: 0, y: 0, down: false, pressed: false, released: false, id: null, cancel: false };
  const touches = new Map(); let pinchD = 0;
  const api = { wheel: 0, pinch: 1 };
  const pads = [{}, {}, {}, {}];
  let padPrev = [{}, {}, {}, {}];
  let lastDevice = 'mouse';

  const typing = e => { const t = e.target; return t && ((t.tagName === 'INPUT' && /^(text|search|url)$/.test(t.type)) || t.tagName === 'TEXTAREA'); };
  addEventListener('keydown', e => {
    if (typing(e)) return;
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true; lastDevice = 'keys';
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  const cv = () => document.getElementById('game');
  function setPos(e) { pointer.x = e.clientX; pointer.y = e.clientY; }
  const tdist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  addEventListener('pointerdown', e => {
    if (e.target !== cv()) return;
    if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { pinchD = tdist(); pointer.down = false; pointer.cancel = true; return; } if (touches.size > 2) return; }
    setPos(e); pointer.down = true; pointer.pressed = true; pointer.id = e.pointerId; lastDevice = 'mouse'; Snd.resume();
  });
  addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { const d = tdist(); if (pinchD > 0) api.pinch *= d / pinchD; pinchD = d; return; } }
    if (e.pointerId === pointer.id || !pointer.down) setPos(e);
  });
  addEventListener('pointerup', e => { const wasPinch = touches.size >= 2; touches.delete(e.pointerId); if (wasPinch) return; if (e.pointerId !== pointer.id) return; setPos(e); if (pointer.down) { pointer.down = false; pointer.released = true; } });
  addEventListener('pointercancel', e => { touches.delete(e.pointerId); pointer.down = false; });
  addEventListener('wheel', e => { if (e.target === cv()) { api.wheel += e.deltaY; e.preventDefault(); } }, { passive: false });
  addEventListener('contextmenu', e => e.preventDefault());

  const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
  function pollPads() {
    const gp = navigator.getGamepads ? navigator.getGamepads() : [];
    padPrev = pads.map(p => ({ ...p.btn }));
    for (let i = 0; i < 4; i++) {
      const g = gp[i];
      if (!g || !g.connected) { pads[i] = { connected: false, btn: {}, lx: 0, ly: 0 }; continue; }
      const btn = {};
      g.buttons.forEach((b, j) => btn[j] = b.pressed || b.value > 0.5);
      const dz = v => Math.abs(v) < 0.15 ? 0 : v;
      pads[i] = { connected: true, btn, lx: dz(g.axes[0] || 0), ly: dz(g.axes[1] || 0), rx: dz(g.axes[2] || 0), ry: dz(g.axes[3] || 0), raw: g };
      if (Object.values(btn).some(Boolean) || Math.abs(pads[i].lx) > 0.3 || Math.abs(pads[i].ly) > 0.3) lastDevice = 'pad';
    }
  }
  const padDown = (i, b) => !!pads[i]?.btn?.[BTN[b]];
  const padPressed = (i, b) => padDown(i, b) && !padPrev[i]?.[BTN[b]];
  const keyPressed = code => !!pressed[code];
  function rumble(i, strong = 0.5, ms = 120) {
    const g = pads[i]?.raw; const va = g && g.vibrationActuator;
    if (va && va.playEffect) va.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => { });
  }
  function rumbleAll(s, ms) { for (let i = 0; i < 4; i++) if (pads[i].connected) rumble(i, s, ms); }
  function endFrame() { for (const k in pressed) delete pressed[k]; pointer.pressed = false; pointer.released = false; pointer.cancel = false; }
  function connectedCount() { return pads.filter(p => p.connected).length; }

  // menu-level helpers (any device)
  let navHold = 0;
  function menuNav(dt) {
    let dx = 0, dy = 0, ok = false, back = false, start = keyPressed('KeyP');
    if (keyPressed('ArrowUp') || keyPressed('KeyW')) dy = -1;
    if (keyPressed('ArrowDown') || keyPressed('KeyS')) dy = 1;
    if (keyPressed('ArrowLeft') || keyPressed('KeyA')) dx = -1;
    if (keyPressed('ArrowRight') || keyPressed('KeyD')) dx = 1;
    if (keyPressed('Enter') || keyPressed('Space')) ok = true;
    if (keyPressed('Escape') || keyPressed('Backspace')) back = true;
    for (let i = 0; i < 4; i++) {
      if (!pads[i].connected) continue;
      if (padPressed(i, 'UP')) dy = -1; if (padPressed(i, 'DOWN')) dy = 1;
      if (padPressed(i, 'LEFT')) dx = -1; if (padPressed(i, 'RIGHT')) dx = 1;
      if (padPressed(i, 'A')) ok = true; if (padPressed(i, 'B')) back = true; if (padPressed(i, 'START')) start = true;
      const ax = pads[i].lx, ay = pads[i].ly;
      if (Math.abs(ax) > 0.6 || Math.abs(ay) > 0.6) {
        navHold -= dt;
        if (navHold <= 0) { if (Math.abs(ax) > Math.abs(ay)) dx = Math.sign(ax); else dy = Math.sign(ay); navHold = 0.22; }
      } else if (i === 0) navHold = 0;
    }
    return { dx, dy, ok, back, start };
  }
  Object.assign(api, { keys, pointer, pads, pollPads, padDown, padPressed, keyPressed, rumble, rumbleAll, endFrame, connectedCount, menuNav });
  Object.defineProperty(api, 'lastDevice', { get: () => lastDevice });
  return api;
})();
