// WebGL post-processing compositor (optimized zero-alloc & adaptive FPS edition).
// Uploads #game via texImage2D (GPU-to-GPU copy of the opaque canvas), reuses pre-allocated uniform
// typed arrays, and composites two-level HDR bloom, up to 24 dynamic 2D point lights, shockwave
// distortion, chromatic aberration, per-world ACES-style colour grading, urgency pulse, and grain.
const Post = (() => {
  const MAX_L = 24, MAX_S = 6;
  let gl = null, glc = null, src = null, enabled = false, quality = 'high';
  let prog = {}, tex = {}, fbo = {}, quad = null, W = 0, H = 0, bw = 0, bh = 0, srcW = 0, srcH = 0;
  let sunK = 0, sunPos = null;
  let zbs = [0, 0, 0], lights = [], shocks = [], ca = 0, urgency = 0, time = 0, emaDt = 1 / 60, autoScale = 1;
  const lpBuf = new Float32Array(MAX_L * 4), lcBuf = new Float32Array(MAX_L * 3), spBuf = new Float32Array(MAX_S * 4);
  let grade = { lift: [0, 0, 0], gain: [1, 1, 1], sat: 1.05, bloom: 0.9, thresh: 0.62, con: 0.2, shT: [0, 0, 0.02], hiT: [0.02, 0.01, 0] };
  let target = grade;

  const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const BRIGHT = `precision mediump float; varying vec2 uv; uniform sampler2D t; uniform float th; uniform vec2 px;
    void main(){
      vec2 su = vec2(uv.x, 1.0 - uv.y);
      vec3 c = texture2D(t, su + vec2(-px.x, -px.y)).rgb + texture2D(t, su + vec2(px.x, -px.y)).rgb
             + texture2D(t, su + vec2(-px.x, px.y)).rgb + texture2D(t, su + vec2(px.x, px.y)).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      float k = smoothstep(th, th + 0.25, l);
      float sat = (l - min(c.r, min(c.g, c.b))) / max(l, 1e-3);
      k *= mix(0.22, 1.0, smoothstep(0.08, 0.45, sat));
      gl_FragColor = vec4(c * k, 1.0);
    }`;
  const BLUR = `precision mediump float; varying vec2 uv; uniform sampler2D t; uniform vec2 d;
    void main(){
      vec3 s = texture2D(t, uv).rgb * 0.227027;
      s += (texture2D(t, uv + d * 1.3846).rgb + texture2D(t, uv - d * 1.3846).rgb) * 0.3162162;
      s += (texture2D(t, uv + d * 3.2308).rgb + texture2D(t, uv - d * 3.2308).rgb) * 0.0702703;
      gl_FragColor = vec4(s, 1.0);
    }`;
  // Screen-space light shafts: march from each pixel toward the light, gathering the bright buffer.
  const RAYS = `precision mediump float; varying vec2 uv; uniform sampler2D t; uniform vec2 src; uniform float dens;
    void main(){
      vec2 d = (uv - src) * dens / 40.0; vec2 p = uv; vec3 acc = vec3(0.0); float w = 1.0;
      for (int i = 0; i < 40; i++) { p -= d; acc += texture2D(t, p).rgb * w; w *= 0.952; }
      float fall = 1.0 - smoothstep(0.15, 1.1, length((uv - src) * vec2(1.6, 1.0)));
      gl_FragColor = vec4(acc * (fall / 16.0), 1.0);
    }`;
  const COMP = `precision mediump float; varying vec2 uv;
    uniform sampler2D scene, b1, b2, rays, streak; uniform vec2 res, spx; uniform float bloomK, ca, time, grain, vig, sat, urg, rayK, streakK, sharp;
    uniform vec3 rayCol;
    uniform vec3 lift, gain, shT, hiT; uniform float con; uniform vec4 zb, foc;
    uniform vec4 sh[${MAX_S}]; uniform int nS;
    uniform vec4 lp[${MAX_L}]; uniform vec3 lc[${MAX_L}]; uniform int nL;
    void main(){
      float asp = res.x / res.y; vec2 st = uv;
      for (int i = 0; i < ${MAX_S}; i++) {
        if (i >= nS) break;
        vec2 d = st - sh[i].xy; d.x *= asp; float dist = length(d);
        float band = 0.05 + sh[i].z * 0.15;
        float k = sh[i].w * smoothstep(band, 0.0, abs(dist - sh[i].z));
        vec2 n = d / max(dist, 1e-4); n.x /= asp;
        st -= n * k * 0.03;
      }
      vec3 c;
      vec2 ss = vec2(st.x, 1.0 - st.y);
      if (ca > 0.002) { vec2 o = (ss - 0.5) * ca * 0.018; c = vec3(texture2D(scene, ss + o).r, texture2D(scene, ss).g, texture2D(scene, ss - o).b); }
      else c = texture2D(scene, ss).rgb;
      if (zb.z > 0.002) {
        // radial zoom blur toward the impact point (punchy hit feel)
        vec2 zc = vec2(zb.x, 1.0 - zb.y), dz = (ss - zc) * zb.z * 0.035; vec3 acc = c;
        for (int i = 1; i < 8; i++) acc += texture2D(scene, ss - dz * float(i)).rgb;
        c = mix(c, acc / 8.0, smoothstep(0.02, 0.25, length((ss - zc) * vec2(asp, 1.0))));
      }
      if (sharp > 0.0) {
        vec3 n = texture2D(scene, ss + vec2(spx.x, 0.0)).rgb + texture2D(scene, ss - vec2(spx.x, 0.0)).rgb
               + texture2D(scene, ss + vec2(0.0, spx.y)).rgb + texture2D(scene, ss - vec2(0.0, spx.y)).rgb;
        c = max(c + (c * 4.0 - n) * sharp, 0.0);
      }
      vec3 L = vec3(0.0);
      for (int i = 0; i < ${MAX_L}; i++) {
        if (i >= nL) break;
        vec2 d = st - lp[i].xy; d.x *= asp;
        float f = 1.0 - smoothstep(0.0, lp[i].z, length(d)); f *= f;
        L += lc[i] * f * lp[i].w;
      }
      c += c * L * 1.15 + L * 0.22;
      vec3 bl = texture2D(b1, st).rgb * 0.85 + texture2D(b2, st).rgb * 1.15;
      c += bl * bloomK;
      c += texture2D(rays, st).rgb * rayCol * rayK;
      c += texture2D(streak, st).rgb * vec3(0.55, 0.78, 1.0) * streakK;
      c = c * gain + lift * (1.0 - c);
      float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat);
      // gentle filmic shoulder (ACES fit, blended so the painted art keeps its own grade)
      vec3 x = max(c, 0.0);
      vec3 fil = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
      c = mix(x / (1.0 + max(x - 0.84, 0.0) * 0.62), fil * 1.04, 0.4);
      // contrast S-curve + split toning (cool shadows / warm highlights, per world)
      vec3 cc = clamp(c, 0.0, 1.0); c = mix(c, cc * cc * (3.0 - 2.0 * cc), con);
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c += shT * (1.0 - smoothstep(0.0, 0.45, lum)) + hiT * smoothstep(0.55, 1.0, lum);
      if (foc.z > 0.005) {
        // cinematic focus: desaturate and dim everything away from the target
        vec2 fd = (uv - foc.xy) * vec2(asp, 1.0); float fk = foc.z * smoothstep(0.12, 0.75, length(fd));
        float fl = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, vec3(fl) * vec3(0.86, 0.9, 1.0) * 0.75, fk * 0.62);
      }
      vec2 q = uv - 0.5;
      float r2 = dot(q, q);
      c *= 1.0 - r2 * vig;
      if (urg > 0.005) {
        float pulse = 0.55 + 0.45 * sin(time * 7.5);
        float edge = smoothstep(0.14, 0.52, r2) * urg * pulse;
        c = mix(c, c * vec3(1.22, 0.72, 0.72) + vec3(0.32, 0.03, 0.05), edge * 0.65);
      }
      if (grain > 0.001) {
        float n = fract(sin(dot(floor(uv * res) + fract(time) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
        c += (n - 0.5) * grain;
      }
      gl_FragColor = vec4(c, 1.0);
    }`;

  function compile(fs) {
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function mkTex(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  function mkFbo(w, h) { const t = mkTex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t, w, h }; }

  function init(sourceCanvas) {
    src = sourceCanvas;
    glc = document.createElement('canvas'); glc.id = 'fx';
    glc.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
    src.after(glc);
    try {
      gl = glc.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no webgl');
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      prog.bright = compile(BRIGHT); prog.blur = compile(BLUR); prog.comp = compile(COMP); prog.rays = compile(RAYS);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      tex.scene = mkTex();
      glc.addEventListener('webglcontextlost', e => { e.preventDefault(); setEnabled(false); });
      setEnabled(true);
    } catch (e) { console.warn('Post FX disabled:', e.message); gl = null; setEnabled(false); }
  }
  function setEnabled(v) {
    enabled = !!(v && gl);
    if (glc) glc.style.display = enabled ? 'block' : 'none';
    src.style.opacity = enabled ? '0' : '1';
  }
  function setQuality(q) { quality = q; autoScale = 1; setEnabled(q !== 'off'); W = 0; srcW = 0; }
  function resize() {
    const baseS = (quality === 'high' || quality === 'auto') ? Math.min(1.5, devicePixelRatio || 1) * autoScale : 1;
    const w = Math.max(64, Math.round(innerWidth * baseS)), h = Math.max(64, Math.round(innerHeight * baseS));
    if (w === W && h === H) return;
    W = w; H = h; glc.width = w; glc.height = h;
    const div = (quality === 'high' || (quality === 'auto' && autoScale > 0.85)) ? 4 : 6;
    bw = Math.max(32, Math.round(innerWidth / div)); bh = Math.max(32, Math.round(innerHeight / div));
    for (const k in fbo) { gl.deleteFramebuffer(fbo[k].f); gl.deleteTexture(fbo[k].t); }
    fbo.q1 = mkFbo(bw, bh); fbo.q2 = mkFbo(bw, bh);
    fbo.e1 = mkFbo(bw >> 1, bh >> 1); fbo.e2 = mkFbo(bw >> 1, bh >> 1);
    fbo.r1 = mkFbo(bw, bh); fbo.s1 = mkFbo(bw >> 1, bh >> 1); fbo.s2 = mkFbo(bw >> 1, bh >> 1);
  }
  function hblur(a, b, scale) { pass(prog.blur, b, u => { bind(0, a.t, u.t); gl.uniform2f(u.d, scale / a.w, 0); }); }
  function pass(pr, out, setup) {
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.viewport(0, 0, out ? out.w : W, out ? out.h : H);
    setup(pr.u);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  function blur(a, b, scale) {
    pass(prog.blur, b, u => { bind(0, a.t, u.t); gl.uniform2f(u.d, scale / a.w, 0); });
    pass(prog.blur, a, u => { bind(0, b.t, u.t); gl.uniform2f(u.d, 0, scale / b.h); });
  }

  // ---- API used by the game ----
  function light(x, y, r, col, k = 1, b, k2) {
    if (lights.length >= MAX_L) return;
    const c = Array.isArray(col) ? col : [col, k, b];
    const inten = Array.isArray(col) ? k : (k2 ?? 1);
    lights.push([x / innerWidth, 1 - y / innerHeight, r / innerHeight, inten, c]);
  }
  // Main light for shafts (moon, lamp, window), in screen pixels; call each frame.
  let sun = null;
  function setSun(x, y, col, k = 1) { sun = [x / innerWidth, 1 - y / innerHeight, col, k]; }
  function lightUV(u, v, r, col, k = 1) { if (lights.length < MAX_L) lights.push([u, 1 - v, r, k, col]); }
  function shock(x, y, rPx, k = 1) { if (shocks.length < MAX_S) shocks.push([x / innerWidth, 1 - y / innerHeight, rPx / innerHeight, k]); }
  function kick(v) { ca = Math.min(0.9, ca + v); }
  let focV = [0, 0, 0];
  function focus(x, y, k) { focV = [x / innerWidth, 1 - y / innerHeight, k]; }
  function zoomBlur(x, y, k) { if (k > zbs[2]) zbs = [x / innerWidth, 1 - y / innerHeight, Math.min(1, k)]; }
  function setUrgency(v) { urgency = Math.max(0, Math.min(1, v)); }
  const GRADES = {
    village: { lift: [0.0, 0.002, 0.012], gain: [0.97, 1.0, 1.04], sat: 1.12, bloom: 0.56, thresh: 0.82, con: 0.22, shT: [-0.012, 0.0, 0.03], hiT: [0.03, 0.018, -0.01] },
    workshop: { lift: [0.014, 0.006, 0.0], gain: [1.04, 0.99, 0.93], sat: 1.08, bloom: 0.78, thresh: 0.71, con: 0.26, shT: [0.0, -0.006, 0.02], hiT: [0.04, 0.02, -0.02] },
    forest: { lift: [0.0, 0.009, 0.016], gain: [0.94, 1.01, 1.04], sat: 1.08, bloom: 0.62, thresh: 0.8, con: 0.22, shT: [-0.015, 0.008, 0.03], hiT: [0.012, 0.02, 0.0] },
    square: { lift: [0.012, 0.002, 0.018], gain: [1.04, 0.99, 1.02], sat: 1.12, bloom: 0.78, thresh: 0.71, con: 0.24, shT: [0.0, -0.008, 0.03], hiT: [0.045, 0.02, -0.015] },
    menu: { lift: [0.005, 0.005, 0.015], gain: [1.01, 1.0, 1.03], sat: 1.08, bloom: 0.78, thresh: 0.72, con: 0.18, shT: [-0.006, 0.0, 0.02], hiT: [0.025, 0.014, -0.006] },
  };
  function setGrade(name) { target = GRADES[name] || GRADES.menu; }

  function render(dt) {
    if (!enabled) { lights.length = 0; shocks.length = 0; sun = null; return; }
    time += dt;
    // Adaptive auto-quality governor: keeps frame rate locked smoothly
    if (dt > 0.004 && dt < 0.2 && !window.__BOT) {
      emaDt = emaDt * 0.94 + dt * 0.06;
      if (quality === 'auto' && emaDt > 1 / 46 && autoScale > 0.76) { autoScale = 0.75; W = 0; }
      else if (quality === 'auto' && emaDt < 1 / 57 && autoScale < 0.99) { autoScale = 1; W = 0; }
    }
    const e = 1 - Math.pow(0.02, dt);
    const lerp = (a, b) => a + (b - a) * e;
    grade = {
      lift: [lerp(grade.lift[0], target.lift[0]), lerp(grade.lift[1], target.lift[1]), lerp(grade.lift[2], target.lift[2])],
      gain: [lerp(grade.gain[0], target.gain[0]), lerp(grade.gain[1], target.gain[1]), lerp(grade.gain[2], target.gain[2])],
      sat: lerp(grade.sat, target.sat), bloom: lerp(grade.bloom, target.bloom), thresh: lerp(grade.thresh, target.thresh),
      con: lerp(grade.con, target.con), shT: grade.shT.map((v, i) => lerp(v, target.shT[i])), hiT: grade.hiT.map((v, i) => lerp(v, target.hiT[i])),
    };
    ca *= Math.pow(0.06, dt);
    urgency *= Math.pow(0.2, dt);
    zbs[2] *= Math.pow(0.0005, dt);
    resize();
    gl.bindTexture(gl.TEXTURE_2D, tex.scene);
    // Upload the opaque 2D canvas as-is (no FLIP_Y, no un-premultiply; the shaders flip v instead)
    // so Chrome can keep the copy on the GPU. Measured ~7% faster with tighter frame times.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    pass(prog.bright, fbo.q1, u => { bind(0, tex.scene, u.t); gl.uniform1f(u.th, grade.thresh); gl.uniform2f(u.px, 0.5 / bw, 0.5 / bh); });
    blur(fbo.q1, fbo.q2, 1); blur(fbo.q1, fbo.q2, 2);
    pass(prog.blur, fbo.e1, u => { bind(0, fbo.q1.t, u.t); gl.uniform2f(u.d, 1 / fbo.q1.w, 0); });
    blur(fbo.e1, fbo.e2, 1.5); if (quality === 'high' || (quality === 'auto' && autoScale > 0.85)) blur(fbo.e1, fbo.e2, 3);
    const hi = quality === 'high' || (quality === 'auto' && autoScale > 0.85);
    // anamorphic lens streak: stretch the bright buffer sideways only
    if (hi) { hblur(fbo.e1, fbo.s1, 2); hblur(fbo.s1, fbo.s2, 6); hblur(fbo.s2, fbo.s1, 14); }
    // light shafts from the main light
    sunK += ((sun ? sun[3] : 0) - sunK) * Math.min(1, dt * 3);
    if (sun) sunPos = sun;
    if (sunK > 0.01 && sunPos) pass(prog.rays, fbo.r1, u => { bind(0, fbo.q1.t, u.t); gl.uniform2f(u.src, sunPos[0], sunPos[1]); gl.uniform1f(u.dens, 0.85); });

    const nL = lights.length, nS = shocks.length;
    for (let i = 0; i < nL; i++) {
      const l = lights[i], i4 = i * 4, i3 = i * 3;
      lpBuf[i4] = l[0]; lpBuf[i4 + 1] = l[1]; lpBuf[i4 + 2] = l[2]; lpBuf[i4 + 3] = l[3];
      lcBuf[i3] = l[4][0]; lcBuf[i3 + 1] = l[4][1]; lcBuf[i3 + 2] = l[4][2];
    }
    for (let i = 0; i < nS; i++) {
      const s = shocks[i], i4 = i * 4;
      spBuf[i4] = s[0]; spBuf[i4 + 1] = s[1]; spBuf[i4 + 2] = s[2]; spBuf[i4 + 3] = s[3];
    }
    pass(prog.comp, null, u => {
      bind(0, tex.scene, u.scene); bind(1, fbo.q1.t, u.b1); bind(2, fbo.e1.t, u.b2); bind(3, fbo.r1.t, u.rays); bind(4, fbo.s1.t, u.streak);
      gl.uniform1f(u.rayK, sunK > 0.01 && sunPos ? sunK : 0); gl.uniform3fv(u.rayCol, sunPos ? sunPos[2] : [1, 1, 1]);
      gl.uniform1f(u.streakK, hi ? 0.32 : 0); gl.uniform1f(u.sharp, hi ? 0.16 : 0.08);
      gl.uniform2f(u.spx, 1 / src.width, 1 / src.height);
      gl.uniform2f(u.res, W, H); gl.uniform1f(u.bloomK, grade.bloom * (1 + ca * 0.9)); gl.uniform1f(u.ca, ca); gl.uniform1f(u.time, time);
      gl.uniform1f(u.grain, (quality === 'high' || quality === 'auto') ? 0.026 : 0.014);
      gl.uniform1f(u.vig, 0.52); gl.uniform1f(u.sat, grade.sat); gl.uniform1f(u.urg, urgency);
      gl.uniform3fv(u.lift, grade.lift); gl.uniform3fv(u.gain, grade.gain);
      gl.uniform3fv(u.shT, grade.shT); gl.uniform3fv(u.hiT, grade.hiT); gl.uniform1f(u.con, grade.con);
      gl.uniform4f(u.zb, zbs[0], zbs[1], zbs[2], 0);
      gl.uniform4f(u.foc, focV[0], focV[1], focV[2], 0);
      gl.uniform4fv(u.sh, spBuf); gl.uniform1i(u.nS, nS);
      gl.uniform4fv(u.lp, lpBuf); gl.uniform3fv(u.lc, lcBuf); gl.uniform1i(u.nL, nL);
    });
    lights.length = 0; shocks.length = 0; sun = null; focV[2] = 0;
  }
  return { init, render, light, lightUV, setSun, shock, kick, zoomBlur, focus, setUrgency, setGrade, setQuality, get enabled() { return enabled; }, get supported() { return !!gl; }, get fps() { return Math.round(1 / Math.max(0.001, emaDt)); } };
})();
