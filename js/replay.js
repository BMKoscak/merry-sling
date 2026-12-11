// Instant replay: records every shot from the final composited frame (post effects included) plus the
// game audio, keeps the best shot of the level, and plays it back from three "camera angles"
// (live wide, slow-motion tracking close-up, push-in crane) by re-framing the recorded video.
// The clip can be saved or shared from the replay screen. Recording only runs while a shot is live.
const Replay = (() => {
  const MIME = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || null;
  const supported = !!(MIME && HTMLCanvasElement.prototype.captureStream);
  const MAXLEN = 14, TAIL = 1.4, LONG = 1280;
  let rc = null, rx = null, vtrack = null, rec = null, cur = null, best = null, enabled = true, settleAt = 0;
  let wmFont = false, pending = 0, waiters = [];

  function source() { return Post.enabled ? document.getElementById('fx') : document.getElementById('game'); }

  function prepare(src) {
    const k = LONG / Math.max(src.width, src.height);
    const w = Math.round(src.width * k / 2) * 2, h = Math.round(src.height * k / 2) * 2;
    if (!rc) { rc = document.createElement('canvas'); rx = rc.getContext('2d', { alpha: false }); }
    if (rc.width !== w || rc.height !== h || !vtrack || vtrack.readyState === 'ended') {
      if (vtrack) vtrack.stop();
      rc.width = w; rc.height = h;
      vtrack = rc.captureStream(30).getVideoTracks()[0];
    }
  }

  function shotStart(meta) {
    if (!enabled || !supported) return;
    if (rec) end(); // a co-op shot while one is still recording: close the old clip first
    const src = source(); if (!src || !src.width) return;
    prepare(src);
    const tracks = [vtrack];
    const a = Snd.stream && Snd.ctx.state === 'running' ? Snd.stream() : null;
    if (a) tracks.push(...a.getAudioTracks());
    const chunks = [];
    try { rec = new MediaRecorder(new MediaStream(tracks), { mimeType: MIME, videoBitsPerSecond: 9e6, audioBitsPerSecond: 160e3 }); }
    catch (e) { rec = null; return; }
    cur = { t0: performance.now(), track: [], hitT: null, hit: null, score0: meta.score, kills: 0, level: meta.level || '', chunks, w: rc.width, h: rc.height };
    settleAt = 0;
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const clip = cur;
    rec.onstop = () => finishClip(clip);
    rec.start(250);
  }

  function now() { return cur ? (performance.now() - cur.t0) / 1000 : 0; }

  // the first scoring hit after launch marks the "impact" the slow-motion camera centres on
  function hit(nx, ny) {
    if (!cur) return;
    cur.hit = { x: nx, y: ny };
    if (cur.hitT == null) cur.hitT = now();
  }
  function mark(nx, ny) {
    if (!cur) return;
    const t = now(), last = cur.track[cur.track.length - 1];
    if (!last || t - last.t > 0.05) cur.track.push({ t, x: nx, y: ny });
  }

  // called every frame while the shot is live; ends the clip once everything has settled
  function tick(settled, score, kills) {
    if (!cur) return;
    cur.score = score - cur.score0; cur.kills = kills;
    if (settled && !settleAt) settleAt = performance.now() + TAIL * 1000;
    if (!settled) settleAt = 0;
    if ((settleAt && performance.now() > settleAt) || now() > MAXLEN) end();
  }

  function end() {
    if (!rec) return;
    try { if (rec.state !== 'inactive') { pending++; rec.stop(); } } catch (e) { }
    rec = null; cur = null; settleAt = 0;
  }
  function cancel() {
    if (rec) { rec.onstop = null; try { rec.stop(); } catch (e) { } }
    rec = null; cur = null; settleAt = 0;
  }

  function finishClip(c) {
    store(c);
    pending = Math.max(0, pending - 1);
    if (!pending) { const w = waiters; waiters = []; w.forEach(f => f()); }
  }
  // resolves once every stopped recording has been turned into a clip
  function ready() { return pending ? new Promise(r => { waiters.push(r); setTimeout(r, 1500); }) : Promise.resolve(); }
  function store(c) {
    const dur = (performance.now() - c.t0) / 1000;
    if (!c.chunks.length || dur < 0.8) return;
    const value = (c.score || 0) + c.kills * 4000;
    if (best && best.value >= value) return;
    if (best) { URL.revokeObjectURL(best.url); if (best.fixedUrl && best.fixedUrl !== best.url) URL.revokeObjectURL(best.fixedUrl); }
    const blob = new Blob(c.chunks, { type: MIME.split(';')[0] });
    best = { blob, url: URL.createObjectURL(blob), mime: MIME.split(';')[0], value, score: c.score || 0, kills: c.kills, track: c.track,
      hitT: c.hitT == null ? Math.min(1.2, dur * 0.3) : c.hitT, hit: c.hit, dur, level: c.level, w: c.w, h: c.h };
  }

  function reset() {
    cancel();
    const rv = document.getElementById('res-rv'); if (rv) { rv.pause(); rv.removeAttribute('src'); rv.load(); }
    if (best) { URL.revokeObjectURL(best.url); if (best.fixedUrl && best.fixedUrl !== best.url) URL.revokeObjectURL(best.fixedUrl); } best = null;
  }

  // copy the finished frame (right after the post pass, so the WebGL buffer is still valid)
  function frame() {
    if (!rec || !rc) return;
    const src = source(); if (!src || !src.width) return;
    rx.drawImage(src, 0, 0, rc.width, rc.height);
    watermark(rx, rc.width, rc.height);
  }

  function watermark(x, w, h) {
    const s = Math.max(w, h) / 1280;
    if (!wmFont) wmFont = document.fonts ? document.fonts.check(`20px "Lilita One"`) : true;
    x.save();
    x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    x.font = `${Math.round(30 * s)}px "Lilita One", Impact, sans-serif`;
    x.lineWidth = 6 * s; x.strokeStyle = 'rgba(10,20,45,.85)'; x.fillStyle = '#ffd84a';
    const px = w - 22 * s, py = h - h * 0.1 - 14 * s;
    x.strokeText('MERRY SLING!', px, py); x.fillText('MERRY SLING!', px, py);
    x.font = `700 ${Math.round(14 * s)}px Nunito, sans-serif`; x.lineWidth = 4 * s; x.fillStyle = '#fff';
    x.strokeText('play free · thebenn.me/merry-sling', px, py + 19 * s); x.fillText('play free · thebenn.me/merry-sling', px, py + 19 * s);
    x.restore();
  }

  // ---------- replay theatre ----------
  const $ = id => document.getElementById(id);
  let playing = null;
  const ease = t => t * t * (3 - 2 * t);

  function focusAt(t) {
    const tr = best.track; if (!tr.length) return best.hit || { x: 0.6, y: 0.5 };
    const lastT = tr[tr.length - 1].t;
    if (best.hit && t > lastT) { const l = tr[tr.length - 1], k = Math.min(1, (t - lastT) / 0.5); return { x: l.x + (best.hit.x - l.x) * k, y: l.y + (best.hit.y - l.y) * k }; }
    let i = 0; while (i < tr.length - 1 && tr[i + 1].t < t) i++;
    const a = tr[i], b = tr[Math.min(tr.length - 1, i + 1)], k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  function shots() {
    const d = best.dur, h = best.hitT;
    return [
      { cam: 'CAM 1 · LIVE', from: 0, to: d, rate: 1, zoom: () => 1, tilt: 0 },
      { cam: 'CAM 2 · SUPER SLOW-MO', from: Math.max(0, h - 0.5), to: Math.min(d, h + 1.6), rate: 0.3, zoom: () => 2.1, follow: true, tilt: 0 },
      { cam: 'CAM 3 · CRANE', from: Math.max(0, h - 0.2), to: Math.min(d, h + 2.6), rate: 0.65, zoom: k => 1.7 - 0.6 * ease(k), follow: true, tilt: -2.5 },
    ].filter(s => s.to - s.from > 0.4);
  }

  function open() {
    if (!best) return false;
    const v = $('rp-video'), box = $('replay');
    v.src = best.url; v.muted = false;
    const st = UI.save.settings; v.volume = Math.max(0, Math.min(1, (st.sfx ?? 85) / 100));
    $('rp-score').textContent = best.score > 0 ? '+' + best.score.toLocaleString() + (best.kills ? ` · ${best.kills} KO` : '') : '';
    $('rp-level').textContent = best.level;
    UI.modal('replay'); box.classList.remove('ended'); document.body.classList.add('replaying');
    Snd.duck(0.2, 600);
    playing = { list: shots(), i: -1, raf: 0, seekOk: true };
    next();
    loop();
    return true;
  }

  function next() {
    const p = playing; if (!p) return;
    p.i++;
    const v = $('rp-video');
    if (p.i >= p.list.length) { // end card: hold the last frame and surface the actions
      v.pause(); $('replay').classList.add('ended'); $('rp-cam').textContent = 'THAT WAS A GOOD ONE';
      return;
    }
    const s = p.list[p.i];
    $('replay').classList.remove('ended');
    $('rp-cam').textContent = s.cam; $('rp-cam').classList.remove('swap'); void $('rp-cam').offsetWidth; $('rp-cam').classList.add('swap');
    $('rp-flash').classList.remove('go'); void $('rp-flash').offsetWidth; $('rp-flash').classList.add('go');
    v.playbackRate = s.rate;
    try { v.currentTime = s.from; } catch (e) { }
    v.play().catch(() => { v.muted = true; v.play().catch(() => { }); });
  }

  function loop() {
    const p = playing; if (!p) return;
    p.raf = requestAnimationFrame(loop);
    const v = $('rp-video'), s = p.list[p.i]; if (!s) return;
    const k = Math.max(0, Math.min(1, (v.currentTime - s.from) / Math.max(0.01, s.to - s.from)));
    const z = s.zoom(k);
    let tx = 0, ty = 0;
    if (s.follow && z > 1) {
      const f = focusAt(v.currentTime);
      const lim = (1 - 1 / z) / 2; // keep the frame inside the video
      tx = Math.max(-lim, Math.min(lim, 0.5 - f.x)) * 100; ty = Math.max(-lim, Math.min(lim, 0.5 - f.y)) * 100;
      p.tx = p.tx == null ? tx : p.tx + (tx - p.tx) * 0.12; p.ty = p.ty == null ? ty : p.ty + (ty - p.ty) * 0.12;
      tx = p.tx; ty = p.ty;
    } else { p.tx = p.ty = null; }
    v.style.transform = `rotate(${s.tilt * (1 - k * 0.6)}deg) scale(${z}) translate(${tx}%, ${ty}%)`;
    $('rp-prog').style.transform = `scaleX(${(p.i + k) / p.list.length})`;
    if (v.currentTime >= s.to - 0.02 || v.ended) next();
  }

  function close() {
    if (!playing) return;
    cancelAnimationFrame(playing.raf); playing = null;
    const v = $('rp-video'); v.pause(); v.removeAttribute('src'); v.load();
    $('replay').classList.remove('ended'); document.body.classList.remove('replaying');
    if (UI.top === 'replay') UI.closeModal();
    Snd.duck(1, 0);
  }

  // MediaRecorder writes fragmented MP4 with a zero duration; fill in mvhd/tkhd/mdhd and add an mehd box
  // so phones, chat apps and players show the clip's length (sample data is untouched).
  async function finalize(blob) {
    if (!blob.type.includes('mp4')) return blob;
    try {
      let d = new Uint8Array(await blob.arrayBuffer());
      const dv = () => new DataView(d.buffer, d.byteOffset, d.byteLength);
      const CONT = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'mvex', 'moof', 'traf', 'edts']);
      const list = [];
      (function walk(off, end, depth) {
        const v = dv();
        while (off + 8 <= end) {
          let size = v.getUint32(off), hdr = 8; const typ = String.fromCharCode(d[off + 4], d[off + 5], d[off + 6], d[off + 7]);
          if (size === 1) { size = Number(v.getBigUint64(off + 8)); hdr = 16; } if (size === 0) size = end - off;
          if (size < 8) break;
          list.push({ typ, off, size, depth }); if (CONT.has(typ)) walk(off + hdr, off + size, depth + 1); off += size;
        }
      })(0, d.length, 0);
      const v = dv(), u32 = o => v.getUint32(o), ver = o => d[o + 8];
      const tracks = {}; let cur = null, tid = 0, tfDur = 0;
      for (const b of list) {
        if (b.typ === 'tkhd') { const id = u32(b.off + (ver(b.off) ? 28 : 20)); cur = tracks[id] = tracks[id] || { total: 0 }; cur.tkhd = b.off; }
        if (b.typ === 'mdhd' && cur) { cur.mdhd = b.off; cur.ts = u32(b.off + (ver(b.off) ? 28 : 20)); }
        if (b.typ === 'trex') { const id = u32(b.off + 12); (tracks[id] = tracks[id] || { total: 0 }).trex = u32(b.off + 20); }
      }
      for (const b of list) {
        if (b.typ === 'tfhd') {
          const fl = u32(b.off + 8) & 0xffffff; tid = u32(b.off + 12); let q = b.off + 16;
          if (fl & 1) q += 8; if (fl & 2) q += 4; tfDur = fl & 8 ? u32(q) : (tracks[tid] && tracks[tid].trex) || 0;
        }
        if (b.typ === 'trun' && tracks[tid]) {
          const fl = u32(b.off + 8) & 0xffffff, n = u32(b.off + 12); let q = b.off + 16 + (fl & 1 ? 4 : 0) + (fl & 4 ? 4 : 0);
          const per = (fl & 0x100 ? 4 : 0) + (fl & 0x200 ? 4 : 0) + (fl & 0x400 ? 4 : 0) + (fl & 0x800 ? 4 : 0);
          if (fl & 0x100) for (let i = 0; i < n; i++) tracks[tid].total += u32(q + i * per); else tracks[tid].total += n * tfDur;
        }
      }
      const mv = list.find(b => b.typ === 'mvhd'), mvex = list.find(b => b.typ === 'mvex'), moov = list.find(b => b.typ === 'moov');
      if (!mv || !mvex || !moov || list.some(b => b.typ === 'mehd')) return blob;
      const mts = u32(mv.off + (ver(mv.off) ? 28 : 20));
      let secs = 0; for (const id in tracks) if (tracks[id].ts) secs = Math.max(secs, tracks[id].total / tracks[id].ts);
      if (!secs) return blob;
      const put = (o, v0, v1, val) => { if (ver(o)) v.setBigUint64(o + v1, BigInt(Math.round(val))); else v.setUint32(o + v0, Math.round(val)); };
      put(mv.off, 24, 32, secs * mts);
      for (const id in tracks) { const t = tracks[id]; if (t.tkhd && t.ts) put(t.tkhd, 28, 36, t.total / t.ts * mts); if (t.mdhd) put(t.mdhd, 24, 32, t.total); }
      const mehd = new Uint8Array(16), mvw = new DataView(mehd.buffer);
      mvw.setUint32(0, 16); mehd.set([109, 101, 104, 100], 4); mvw.setUint32(8, 0); mvw.setUint32(12, Math.round(secs * mts));
      v.setUint32(mvex.off, mvex.size + 16); v.setUint32(moov.off, moov.size + 16);
      const at = mvex.off + mvex.size, out = new Uint8Array(d.length + 16);
      out.set(d.subarray(0, at)); out.set(mehd, at); out.set(d.subarray(at), at + 16);
      return new Blob([out], { type: blob.type });
    } catch (e) { return blob; }
  }

  function fileName() {
    const ext = best.mime.includes('mp4') ? 'mp4' : 'webm';
    const slug = (best.level || 'shot').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `merry-sling-${slug || 'shot'}.${ext}`;
  }

  async function ready_file() {
    if (!best.fixed) { const fb = await finalize(best.blob); best.fixed = fb; best.fixedUrl = fb === best.blob ? best.url : URL.createObjectURL(fb); }
    return best;
  }
  async function download() {
    if (!best) return;
    const b = await ready_file();
    const a = document.createElement('a'); a.href = b.fixedUrl; a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
  }

  async function share() {
    if (!best) return;
    const url = 'https://thebenn.me/merry-sling/';
    const text = `Check out this shot in Merry Sling!${best.score > 0 ? ' +' + best.score.toLocaleString() + ' points' : ''} 🎅🎄 Play free:`;
    const file = new File([(await ready_file()).fixed], fileName(), { type: best.mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Merry Sling!', text: text + ' ' + url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    download();
    try { await navigator.clipboard.writeText(text + ' ' + url); UI.toast('🎬 Clip saved · caption copied, paste it with the video!'); }
    catch (e) { UI.toast('🎬 Clip saved to your downloads!'); }
  }

  return {
    supported, shotStart, hit, mark, tick, end, cancel, reset, ready, frame, open, close, download, share,
    get recording() { return !!cur; }, get best() { return best; }, get playing() { return !!playing; },
    set enabled(v) { enabled = !!v && supported; if (!enabled) cancel(); }, get enabled() { return enabled; },
    finalize,
  };
})();
