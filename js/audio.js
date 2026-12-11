// Audio: plays ElevenLabs-generated files when present; otherwise a warm synthesized fallback
// (bells, sleigh jingles, soft pads) with random pitch/timing so nothing sounds robotic.
const Snd = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp); comp.connect(ctx.destination);
  const musicGain = ctx.createGain(); musicGain.connect(master);
  const sfxGain = ctx.createGain(); sfxGain.connect(master);
  // reverb (generated impulse response)
  const verb = ctx.createConvolver();
  (function makeIR() {
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir;
  })();
  const verbGain = ctx.createGain(); verbGain.gain.value = 0.28; verb.connect(verbGain); verbGain.connect(master);
  const noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();

  let settings = { music: 0.6, sfx: 0.85 };
  function setVolumes(m, s) { settings.music = m; settings.sfx = s; musicGain.gain.setTargetAtTime(m, ctx.currentTime, 0.05); sfxGain.gain.setTargetAtTime(s, ctx.currentTime, 0.05); }
  function resume() { if (ctx.state !== 'running') ctx.resume(); }
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- SFX ----------
  const lastPlay = {};
  function play(name, o = {}) {
    const now = ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < (o.minGap ?? 0.04)) return; // avoid machine-gun stacking
    lastPlay[name] = now;
    const vol = o.vol ?? 1, pan = Math.max(-1, Math.min(1, o.pan ?? 0));
    const out = ctx.createGain(); out.gain.value = vol;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; out.connect(p); p.connect(sfxGain); } else out.connect(sfxGain);
    const send = ctx.createGain(); send.gain.value = o.verb ?? 0.3; out.connect(send); send.connect(verb);
    const buf = Assets.audioBuf['s_' + name];
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf;
      s.playbackRate.value = (o.rate ?? 1) * (['combo', 'star'].includes(name) ? 1 : rnd(0.93, 1.07));
      s.connect(out); s.start(now);
      return;
    }
    const f = SYN[name]; if (f) f(out, now, o);
  }

  // tiny synth helpers
  function osc(type, freq, t, dur, dest, g = 0.3, a = 0.005, detune = 0) {
    const o = ctx.createOscillator(), e = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  function noise(t, dur, dest, g = 0.3, ftype = 'bandpass', f = 1000, q = 1, fEnd) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rnd(0.8, 1.2);
    const fl = ctx.createBiquadFilter(); fl.type = ftype; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    const e = ctx.createGain(); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(e); e.connect(dest); s.start(t, rnd(0, 0.5)); s.stop(t + dur + 0.05);
  }
  function bell(freq, t, dest, g = 0.18, dur = 1.6) { // FM-ish bell: inharmonic partials
    [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(([m, a]) => osc('sine', freq * m, t, dur / m ** 0.4, dest, g * a, 0.002));
  }
  function jingle(t, dest, n = 6, g = 0.12) { // sleigh bells
    for (let i = 0; i < n; i++) { const tt = t + i * rnd(0.035, 0.06); noise(tt, 0.12, dest, g, 'bandpass', rnd(6000, 9000), 8); osc('sine', rnd(4200, 5200), tt, 0.09, dest, g * 0.4); }
  }
  const SYN = {
    stretch: (d, t, o) => { const s = osc('sawtooth', 120, t, 0.35, d, 0.05); s.frequency.linearRampToValueAtTime(260 * (o.rate || 1), t + 0.3); noise(t, 0.3, d, 0.05, 'bandpass', 900, 3); },
    launch: (d, t) => { noise(t, 0.4, d, 0.35, 'bandpass', 600, 1.2, 3000); const s = osc('triangle', 300, t, 0.25, d, 0.2); s.frequency.exponentialRampToValueAtTime(900, t + 0.2); jingle(t + 0.05, d, 4, 0.08); },
    whoosh: (d, t) => noise(t, 0.5, d, 0.2, 'bandpass', 400, 2, 2400),
    ice: (d, t) => { for (let i = 0; i < 7; i++) { const tt = t + i * rnd(0.01, 0.04); osc('sine', rnd(2500, 6000), tt, rnd(0.1, 0.35), d, 0.08); } noise(t, 0.3, d, 0.3, 'highpass', 3000, 1); },
    wood: (d, t) => { noise(t, 0.25, d, 0.5, 'bandpass', rnd(300, 500), 2); osc('triangle', rnd(110, 160), t, 0.2, d, 0.3); noise(t + 0.03, 0.15, d, 0.2, 'bandpass', 1800, 4); },
    candy: (d, t) => { osc('square', rnd(500, 700), t, 0.12, d, 0.08); bell(rnd(700, 900), t, d, 0.1, 0.6); },
    thud: (d, t, o) => { const s = osc('sine', 90, t, 0.3, d, 0.5 * (o.vol || 1)); s.frequency.exponentialRampToValueAtTime(40, t + 0.25); noise(t, 0.12, d, 0.2, 'lowpass', 500, 1); },
    pop: (d, t) => { const s = osc('sine', 300, t, 0.18, d, 0.35); s.frequency.exponentialRampToValueAtTime(1200, t + 0.08); noise(t, 0.12, d, 0.25, 'bandpass', 2000, 2); bell(1320, t + 0.05, d, 0.08, 0.6); },
    gift: (d, t) => { noise(t, 0.08, d, 0.3, 'highpass', 2500, 1); [0, 0.06, 0.12].forEach((dt, i) => bell([1047, 1319, 1568][i], t + dt, d, 0.12, 0.9)); },
    boom: (d, t) => { noise(t, 1.2, d, 0.9, 'lowpass', 1800, 0.7, 80); const s = osc('sine', 120, t, 0.8, d, 0.7); s.frequency.exponentialRampToValueAtTime(30, t + 0.7); noise(t + 0.05, 0.6, d, 0.2, 'bandpass', 3000, 1); },
    jingle: (d, t) => jingle(t, d, 10, 0.12),
    star: (d, t, o) => { const base = 784 * Math.pow(2, (o.i || 0) * 4 / 12); bell(base, t, d, 0.2, 2); bell(base * 2, t + 0.05, d, 0.08, 1.6); jingle(t, d, 5, 0.06); },
    combo: (d, t, o) => { const f = 523 * Math.pow(2, Math.min(o.n || 1, 12) * 2 / 12); bell(f, t, d, 0.16, 1); bell(f * 1.5, t + 0.07, d, 0.1, 0.8); },
    ability: (d, t) => { const s = osc('sine', 400, t, 0.4, d, 0.2); s.frequency.exponentialRampToValueAtTime(1600, t + 0.3); jingle(t, d, 6, 0.08); },
    freeze: (d, t) => { for (let i = 0; i < 12; i++) osc('sine', rnd(1800, 4000), t + i * 0.025, 0.6, d, 0.05); noise(t, 0.8, d, 0.15, 'highpass', 5000, 1); },
    hoho: (d, t) => { [0, 0.28].forEach(dt => { const s = osc('sawtooth', 140, t + dt, 0.22, d, 0.12); s.frequency.exponentialRampToValueAtTime(100, t + dt + 0.2); }); },
    laugh: (d, t) => { for (let i = 0; i < 4; i++) { const s = osc('square', rnd(500, 620), t + i * 0.09, 0.07, d, 0.05); s.frequency.exponentialRampToValueAtTime(380, t + i * 0.09 + 0.07); } },
    roar: (d, t) => { noise(t, 1.4, d, 0.7, 'lowpass', 700, 2, 150); const s = osc('sawtooth', 90, t, 1.2, d, 0.25); s.frequency.linearRampToValueAtTime(55, t + 1.1); },
    click: (d, t) => { osc('sine', 1400, t, 0.06, d, 0.15); bell(2093, t, d, 0.04, 0.3); },
    cheer: (d, t) => { for (let i = 0; i < 18; i++) noise(t + rnd(0, 0.5), rnd(0.3, 0.8), d, 0.06, 'bandpass', rnd(800, 2600), 3); jingle(t + 0.1, d, 8, 0.06); },
    sleigh: (d, t) => { for (let i = 0; i < 8; i++) jingle(t + i * 0.25, d, 4, 0.05); },
  };

  // ---------- MUSIC ----------
  let cur = null; // {name, src?, gain, seq?}
  function music(name) {
    if (cur && cur.name === name) return;
    const now = ctx.currentTime;
    if (cur) { const c = cur; c.gain.gain.setTargetAtTime(0, now, 0.4); setTimeout(() => { c.src && c.src.stop(); c.seq && clearInterval(c.seq); }, 2000); }
    cur = null;
    if (!name) return;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(musicGain);
    g.gain.setTargetAtTime(1, now, 0.5);
    const buf = Assets.audioBuf['m_' + name];
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = !['win', 'lose'].includes(name); s.connect(g); s.start();
      cur = { name, src: s, gain: g };
    } else {
      cur = { name, gain: g, seq: synthMusic(name, g) };
    }
  }

  // Fallback: gentle procedural score built on public-domain carol motifs + original phrases
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONGS = {
    // [melody notes (midi, 0 = rest) in 8ths], chord roots per bar, tempo
    title: { bpm: 104, mel: [76,76,76,0,76,76,76,0,76,79,72,74,76,0,0,0,77,77,77,77,77,76,76,76,76,74,74,76,74,0,79,0], ch: [60, 60, 65, 67], bell: true },
    village: { bpm: 112, mel: [72,0,71,69,67,0,65,64,62,0,64,65,67,0,64,0,69,0,71,72,74,0,72,71,69,0,67,0,67,0,0,0], ch: [60, 57, 65, 67], bell: true },
    workshop: { bpm: 132, mel: [67,72,72,74,72,71,69,69,69,74,74,76,74,72,71,67,67,76,76,77,76,74,72,69,67,67,69,74,71,72,0,0], ch: [60, 62, 64, 67], bell: true },
    forest: { bpm: 84, mel: [69,0,72,0,76,0,74,72,71,0,0,0,67,0,71,0,74,0,72,71,69,0,0,0,69,72,76,79,77,76,74,0], ch: [57, 53, 60, 64], bell: false },
    square: { bpm: 120, mel: [64,64,64,0,64,64,64,0,64,67,60,62,64,0,0,0,65,65,65,65,65,64,64,64,67,67,65,62,60,0,0,0], ch: [60, 65, 55, 60], bell: true },
    boss: { bpm: 148, mel: [57,0,57,60,59,0,57,0,55,0,57,0,52,0,0,0,57,0,57,60,62,0,64,0,65,64,62,60,59,0,56,0], ch: [45, 41, 43, 40], bell: false, dark: true },
    krampus: { bpm: 162, mel: [76,75,76,72,0,0,76,75,76,72,0,0,79,78,79,76,0,0,79,78,79,76,0,0,81,79,77,76,74,72,71,0], ch: [57, 55, 53, 52], bell: true, dark: true },
    urgency: { bpm: 176, mel: [57,59,60,62,64,60,64,0,63,59,63,0,62,58,62,0,57,59,60,62,64,60,64,69,67,64,60,64,67,0,0,0], ch: [45, 44, 43, 40], bell: false, dark: true },
    advent: { bpm: 96, mel: [79,0,78,79,75,0,76,0,72,73,74,0,71,0,0,0,79,0,78,79,83,0,81,0,79,76,74,0,72,0,0,0], ch: [64, 60, 62, 59], bell: true },
    editor: { bpm: 118, mel: [72,72,74,72,69,67,69,0,67,69,72,74,76,0,74,0,76,76,77,76,74,72,74,0,72,69,67,71,72,0,0,0], ch: [60, 65, 67, 60], bell: true },
    cutscene: { bpm: 76, mel: [72,0,0,74,76,0,79,0,77,0,76,0,74,0,0,0,71,0,0,72,74,0,77,0,76,0,74,0,72,0,0,0], ch: [60, 64, 65, 67], bell: true },
    win: { bpm: 140, mel: [72,76,79,84,0,79,84,0,0,0,0,0,0,0,0,0], ch: [60, 60], bell: true, once: true },
    lose: { bpm: 90, mel: [67,0,66,0,65,0,64,0,0,0,0,0,0,0,0,0], ch: [55, 48], bell: false, once: true },
  };
  function synthMusic(name, out) {
    const baseName = name.replace(/2$/, '');
    const song = SONGS[name] || SONGS[baseName] || SONGS.title;
    const step = 60 / song.bpm / 2;
    let i = 0, t0 = ctx.currentTime + 0.1;
    const loopLen = song.mel.length;
    function schedule() {
      while (t0 < ctx.currentTime + 0.5) {
        if (song.once && i >= loopLen) return;
        const idx = i % loopLen, n = song.mel[idx];
        const sw = (idx % 2) ? step * 0.12 : 0; // swing so it breathes
        const tt = t0 + sw + rnd(-0.006, 0.006);
        if (n) {
          if (song.bell) bell(N(n + 12), tt, out, 0.07 * rnd(0.8, 1.1), 1.2);
          osc(song.dark ? 'sawtooth' : 'triangle', N(n), tt, step * 1.6, out, song.dark ? 0.04 : 0.07, 0.01, rnd(-6, 6));
        }
        const bar = Math.floor(idx / 8) % song.ch.length, root = song.ch[bar];
        if (idx % 8 === 0) { // pad chord
          const third = song.dark ? 3 : 4;
          [0, third, 7, 12].forEach(iv => osc('sine', N(root + iv), tt, step * 8.5, out, 0.03, 0.25, rnd(-8, 8)));
          osc('triangle', N(root - 12), tt, step * 3.5, out, 0.12, 0.01);
        }
        if (idx % 8 === 4) osc('triangle', N(root - 5), tt, step * 3.5, out, 0.09, 0.01);
        if (!song.once && idx % 2 === 0) noise(tt, 0.05, out, idx % 4 === 0 ? 0.05 : 0.025, 'highpass', 7000, 1); // shaker
        if (song.dark && idx % 4 === 0) { const k = osc('sine', 110, tt, 0.25, out, 0.3); k.frequency.exponentialRampToValueAtTime(40, tt + 0.2); }
        t0 += step; i++;
      }
    }
    schedule();
    return setInterval(schedule, 100);
  }
  // character voice channel: one line at a time, natural pitch, music dips under it; supports variant lists!
  let curVoice = null, voicesOn = true; const lastVoice = {}, lastPick = {};
  function pickVoiceKey(nameOrList) {
    if (!Array.isArray(nameOrList)) return nameOrList;
    const avail = nameOrList.filter(k => Assets.audioBuf['s_v_' + k]);
    if (!avail.length) return nameOrList[0];
    if (avail.length === 1) return avail[0];
    const tag = nameOrList.join('|'), prev = lastPick[tag];
    const pool = avail.filter(k => k !== prev);
    const chosen = (pool.length ? pool : avail)[(Math.random() * (pool.length || avail.length)) | 0];
    lastPick[tag] = chosen;
    return chosen;
  }
  function voice(nameOrList, o = {}) {
    if (!voicesOn || ctx.state !== 'running') return false;
    const name = pickVoiceKey(nameOrList);
    const buf = Assets.audioBuf['s_v_' + name]; if (!buf) return false;
    const now = ctx.currentTime, prio = o.prio ?? 1, at = now + (o.delay || 0);
    if (curVoice && curVoice.end > now && curVoice.prio > prio) return false;
    const gapKey = o.group || name;
    if (lastVoice[gapKey] && now - lastVoice[gapKey] < (o.minGap ?? 4)) return false;
    if (curVoice && curVoice.end > now) { try { curVoice.src.stop(); } catch (e) { } }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = (o.vol ?? 1) * 1.22;
    const send = ctx.createGain(); send.gain.value = 0.12; g.connect(send); send.connect(verb);
    src.connect(g); g.connect(sfxGain); src.start(at);
    curVoice = { src, name, start: at, end: at + buf.duration, prio }; lastVoice[gapKey] = now;
    if (!o.noDuck) { const t = ctx.currentTime; musicGain.gain.cancelScheduledValues(t); musicGain.gain.setTargetAtTime(settings.music * 0.46, at, 0.06); musicGain.gain.setTargetAtTime(settings.music, at + buf.duration, 0.35); }
    return true;
  }
  function stopVoice() {
    if (curVoice && curVoice.end > ctx.currentTime) {
      try { curVoice.src.stop(); } catch (e) { }
      curVoice = null;
      musicGain.gain.setTargetAtTime(settings.music, ctx.currentTime, 0.15);
    }
  }
  function voiceRemaining() {
    if (!curVoice) return 0;
    return Math.max(0, curVoice.end - ctx.currentTime);
  }
  // tap of the final mix for recording replay clips (created on first use)
  let sdest = null;
  function stream() { if (!sdest) { sdest = ctx.createMediaStreamDestination(); comp.connect(sdest); } return sdest.stream; }
  function setVoices(v) { voicesOn = !!v; if (!v) stopVoice(); }
  function duck(amount = 0.35, dur = 1.2) {
    const t = ctx.currentTime; musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(settings.music * amount, t, 0.05);
    musicGain.gain.setTargetAtTime(settings.music, t + dur, 0.4);
  }
  return {
    ctx, play, voice, stopVoice, voiceRemaining, setVoices, music, setVolumes, resume, duck, stream,
    get voiceActive() { return !!(curVoice && ctx.currentTime >= curVoice.start && ctx.currentTime < curVoice.end); },
    get current() { return cur && cur.name; },
  };
})();
