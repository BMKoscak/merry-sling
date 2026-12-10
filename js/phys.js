// Physics adapter: exposes the small Matter.js-style surface the game uses, implemented on Rapier
// (Rust physics compiled to WebAssembly). Units stay in pixels; velocities are exposed per 60 Hz step
// (like Matter) and converted to px/s internally. Collision callbacks receive the PRE-step velocities so
// impact damage is computed from how hard things hit, not from what is left after the solver resolves it.
const Phys = (() => {
  let R = null, ready = false, nextId = 1;
  const STEP = 60; // px/step <-> px/s
  // interaction groups: (membership << 16) | filter
  const G_WORLD = 0x0001, G_DEBRIS = 0x0002, G_GROUND = 0x0004;
  const groups = (m, f) => ((m & 0xffff) << 16) | (f & 0xffff);

  async function init() { if (ready) return; R = window.RAPIER; await R.init(); ready = true; }

  // ---------- Vector (same names as Matter.Vector) ----------
  const Vector = {
    add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
    sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
    mult: (a, k) => ({ x: a.x * k, y: a.y * k }),
    magnitude: a => Math.hypot(a.x, a.y),
    normalise: a => { const m = Math.hypot(a.x, a.y) || 1; return { x: a.x / m, y: a.y / m }; },
  };

  // ---------- Body proxy ----------
  class PBody {
    constructor(shape, x, y, o = {}) {
      this.id = nextId++; this.shape = shape; this.opts = o; this.parent = this; this.plugin = {};
      this.isStatic = !!o.isStatic; this._x = x; this._y = y; this._a = o.angle || 0;
      this.rb = null; this.col = null; this.engine = null; this._velOverride = null; this._lockRot = false;
    }
    get position() { if (!this.rb) return { x: this._x, y: this._y }; const t = this.rb.translation(); return { x: t.x, y: t.y }; }
    get angle() { return this.rb ? this.rb.rotation() : this._a; }
    get velocity() {
      if (this._velOverride) return this._velOverride;
      if (!this.rb || this.isStatic) return { x: 0, y: 0 };
      const v = this.rb.linvel(); return { x: v.x / STEP, y: v.y / STEP };
    }
    get mass() { return this.isStatic ? Infinity : (this.rb ? this.rb.mass() : 1); }
    get bounds() {
      const p = this.position, a = this.angle, s = this.shape;
      if (s.type === 'circle') return { min: { x: p.x - s.r, y: p.y - s.r }, max: { x: p.x + s.r, y: p.y + s.r } };
      const pts = s.type === 'rect' ? [[-s.w / 2, -s.h / 2], [s.w / 2, -s.h / 2], [s.w / 2, s.h / 2], [-s.w / 2, s.h / 2]] : s.pts;
      const c = Math.cos(a), sn = Math.sin(a); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [px, py] of pts) { const X = p.x + px * c - py * sn, Y = p.y + px * sn + py * c; x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); }
      return { min: { x: x0, y: y0 }, max: { x: x1, y: y1 } };
    }
  }

  const Bodies = {
    rectangle: (x, y, w, h, o) => new PBody({ type: 'rect', w, h }, x, y, o),
    circle: (x, y, r, o) => new PBody({ type: 'circle', r }, x, y, o),
    fromVertices: (cx, cy, sets, o) => new PBody({ type: 'poly', pts: sets[0].map(v => [v.x - cx, v.y - cy]) }, cx, cy, o),
  };

  const Body = {
    setVelocity(b, v) { if (b.rb && !b.isStatic) b.rb.setLinvel({ x: v.x * STEP, y: v.y * STEP }, true); },
    setPosition(b, p) { b._x = p.x; b._y = p.y; if (b.rb) b.rb.setTranslation({ x: p.x, y: p.y }, true); },
    setDensity(b, d) { b.opts.density = d; if (b.col) b.col.setDensity(d); },
    setInertia(b, v) { if (v === Infinity) { b._lockRot = true; if (b.rb) b.rb.lockRotations(true, true); } },
    setAngularVelocity(b, w) { if (b.rb) b.rb.setAngvel(w * STEP, true); },
    setNextPos(b, x, y) { if (b.rb) b.rb.setNextKinematicTranslation({ x, y }); },
  };

  function create(engine, b) {
    const W = engine.world.raw, o = b.opts;
    const rbd = o.kinematic ? R.RigidBodyDesc.kinematicPositionBased() : b.isStatic ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic();
    rbd.setTranslation(b._x, b._y).setRotation(b._a);
    if (!b.isStatic) {
      rbd.setLinearDamping((o.frictionAir ?? 0.01) * STEP * 0.5);
      rbd.setAngularDamping(0.25);
      if (b.shape.type === 'circle' && b.shape.r < 40) rbd.setCcdEnabled(true);
      if (o.debris) rbd.setCcdEnabled(false);
    }
    b.rb = W.createRigidBody(rbd);
    let cd;
    const s = b.shape;
    if (s.type === 'rect') cd = R.ColliderDesc.cuboid(s.w / 2, s.h / 2);
    else if (s.type === 'circle') cd = R.ColliderDesc.ball(s.r);
    else cd = R.ColliderDesc.convexHull(new Float32Array(s.pts.flat()));
    cd.setDensity(o.density ?? 0.001).setFriction(o.friction ?? 0.6).setRestitution(o.restitution ?? 0.05);
    if (o.debris) cd.setCollisionGroups(groups(G_DEBRIS, G_GROUND | G_DEBRIS));
    else {
      cd.setCollisionGroups(groups(b.isStatic ? (G_WORLD | G_GROUND) : G_WORLD, 0xffff));
      cd.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
    }
    b.col = W.createCollider(cd, b.rb);
    if (b._lockRot) b.rb.lockRotations(true, true);
    b.engine = engine;
    engine.byCol.set(b.col.handle, b);
    engine.bodies.add(b);
  }
  function destroy(engine, b) {
    if (!b.rb) return;
    const bb = b.bounds, W = engine.world.raw;
    engine.byCol.delete(b.col.handle); engine.bodies.delete(b);
    W.removeRigidBody(b.rb); b.rb = null; b.col = null;
    // wake anything that might have been resting on it so stacks don't float
    for (const o of engine.bodies) {
      if (o.isStatic || !o.rb) continue;
      const ob = o.bounds;
      if (ob.max.x > bb.min.x - 60 && ob.min.x < bb.max.x + 60 && ob.max.y > bb.min.y - 400 && ob.min.y < bb.max.y + 60) o.rb.wakeUp();
    }
  }
  const Composite = {
    add(world, b) { create(world.engine, b); },
    remove(world, b) { destroy(world.engine, b); },
  };

  const Engine = {
    create(o = {}) {
      const raw = new R.World({ x: 0, y: 1000 });
      raw.lengthUnit = 100;              // ~100 px per metre so tolerances suit pixel-sized objects
      raw.numSolverIterations = o.velocityIterations || 8;
      raw.numInternalPgsIterations = 2;
      const engine = { gravity: { y: 1 }, byCol: new Map(), bodies: new Set(), handlers: { collisionStart: [] }, queue: new R.EventQueue(true) };
      engine.world = { raw, engine };
      return engine;
    },
    update(engine, ms) {
      const W = engine.world.raw;
      W.gravity = { x: 0, y: 1000 * engine.gravity.y };
      W.timestep = ms / 1000;
      // remember pre-step velocities for impact damage
      const pre = new Map();
      for (const b of engine.bodies) if (b.rb && !b.isStatic) { const v = b.rb.linvel(); pre.set(b, { x: v.x / STEP, y: v.y / STEP }); }
      W.step(engine.queue);
      const pairs = [];
      engine.queue.drainCollisionEvents((h1, h2, started) => {
        if (!started) return;
        const a = engine.byCol.get(h1), b = engine.byCol.get(h2);
        if (!a || !b) return;
        let pt = null;
        try { W.contactPair(a.col, b.col, (m) => { if (!pt && m.numSolverContacts() > 0) { const p = m.solverContactPoint(0); pt = { x: p.x, y: p.y }; } }); } catch (e) { }
        if (!pt) { const pa = a.position, pb = b.position; pt = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }; }
        pairs.push({ bodyA: a, bodyB: b, collision: { supports: [pt] } });
      });
      if (pairs.length && engine.handlers.collisionStart.length) {
        for (const p of pairs) { p.bodyA._velOverride = pre.get(p.bodyA) || { x: 0, y: 0 }; p.bodyB._velOverride = pre.get(p.bodyB) || { x: 0, y: 0 }; }
        for (const h of engine.handlers.collisionStart) h({ pairs });
        for (const p of pairs) { p.bodyA._velOverride = null; p.bodyB._velOverride = null; }
      }
    },
    free(engine) { try { engine.queue.free(); engine.world.raw.free(); } catch (e) { } },
  };
  const Events = { on(engine, name, fn) { (engine.handlers[name] = engine.handlers[name] || []).push(fn); } };

  return { init, Engine, Bodies, Body, Composite, Events, Vector, get ready() { return ready; } };
})();
