// Score cards and level links: draw a 1200x630 card from the live game frame, then copy / save / share / post.
const Share = (() => {
  const $ = id => document.getElementById(id);
  const SITE = 'thebenn.me/merry-sling';
  const HOME = 'https://thebenn.me/merry-sling/';
  let blob = null, url = '', text = '', fileName = 'merry-sling.png';

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function outlined(c, s, x, y, size, fill, stroke, sw, align = 'left') {
    c.font = `${size}px 'Lilita One', Impact, sans-serif`; c.textAlign = align; c.lineJoin = 'round';
    c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y);
  }
  // o: { label, title, big, sub, stars (0-3 or null), chips: [..], heroes: [keys] }
  function card(o) {
    const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), src = Game.canvas;
    // live frame, cover-fit
    c.fillStyle = '#0b1a38'; c.fillRect(0, 0, W, H);
    if (src && src.width) { const s = Math.max(W / src.width, H / src.height); c.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s); }
    // left wash for legibility
    const g = c.createLinearGradient(0, 0, W * 0.75, 0); g.addColorStop(0, 'rgba(8,18,44,.94)'); g.addColorStop(0.55, 'rgba(8,18,44,.72)'); g.addColorStop(1, 'rgba(8,18,44,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const v = c.createLinearGradient(0, H * 0.7, 0, H); v.addColorStop(0, 'rgba(8,18,44,0)'); v.addColorStop(1, 'rgba(8,18,44,.85)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    // frame + lights
    c.lineWidth = 10; c.strokeStyle = '#fff'; rr(c, 12, 12, W - 24, H - 24, 30); c.stroke();
    const bulbs = ['#ff4a5a', '#ffd84a', '#45cc66', '#3fa0ff'];
    for (let i = 0; i < 26; i++) { const x = 40 + i * 43.6; c.fillStyle = bulbs[i % 4]; c.shadowColor = bulbs[i % 4]; c.shadowBlur = 14; c.beginPath(); c.ellipse(x, 30, 7, 10, 0, 0, Math.PI * 2); c.fill(); }
    c.shadowBlur = 0;
    // logo
    outlined(c, 'MERRY', 64, 112, 50, '#fff7e6', '#7a1020', 10);
    outlined(c, 'SLING!', 64, 168, 64, '#ff4a5a', '#fff', 12);
    // level + score
    let y = 236;
    if (o.label) { c.font = "900 24px Nunito, sans-serif"; c.fillStyle = '#ffd84a'; c.textAlign = 'left'; c.fillText(o.label.toUpperCase(), 66, y); y += 46; }
    if (o.title) { outlined(c, o.title, 64, y, 44, '#fff', '#0a1a3a', 8); y += 24; }
    if (o.stars != null) {
      y += 54;
      for (let i = 0; i < 3; i++) { outlined(c, '★', 64 + i * 66, y, 70, i < o.stars ? '#ffc93c' : 'rgba(255,255,255,.18)', i < o.stars ? '#8a4b00' : 'rgba(0,0,0,.3)', 8); }
      y += 22;
    }
    if (o.big) { y += 86; outlined(c, o.big, 62, y, 96, '#fff', '#0a1a3a', 12); }
    if (o.sub) { y += 46; c.font = "900 28px Nunito, sans-serif"; c.fillStyle = '#bfe9ff'; c.fillText(o.sub, 66, y); }
    // chips
    let cx = 64; const cy = H - 104;
    for (const ch of o.chips || []) {
      c.font = "900 22px Nunito, sans-serif"; const w = c.measureText(ch).width + 34;
      c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, cx, cy, w, 42, 21); c.fill(); c.strokeStyle = 'rgba(255,216,74,.8)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#fff'; c.fillText(ch, cx + 17, cy + 29); cx += w + 12;
    }
    // footer
    c.font = "900 24px Nunito, sans-serif"; c.fillStyle = '#ffd84a'; c.textAlign = 'right'; c.fillText('▶ Play free: ' + SITE, W - 50, H - 42);
    // hero lineup
    (o.heroes || []).slice(0, 8).forEach((k, i) => { try { Art.draw(c, k, W - 80 - i * 74, H - 120, 32, { t: 0, pose: i % 3 ? 'idle' : 'cheer' }); } catch (e) { } });
    return cv;
  }
  const toBlob = cv => new Promise(res => cv.toBlob(res, 'image/png'));

  async function open(cv, opts) {
    blob = await toBlob(cv); url = opts.url; text = opts.text; fileName = opts.file || 'merry-sling.png';
    const img = $('share-img'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob);
    $('share-title').textContent = opts.heading;
    $('share-link').value = url;
    $('share-link-row').style.display = opts.showLink ? '' : 'none';
    const f = new File([blob], fileName, { type: 'image/png' });
    $('share-native').style.display = navigator.share && (!navigator.canShare || navigator.canShare({ files: [f] }) || navigator.canShare({ url })) ? '' : 'none';
    $('share-copyimg').style.display = window.ClipboardItem && navigator.clipboard && navigator.clipboard.write ? '' : 'none';
    UI.modal('share');
  }

  function results(r, ctx) {
    const L = Game.level, idx = Game.levelIdx;
    const label = L.custom ? 'Custom level' : L.advent ? `Advent day ${L.advent}` : `Level ${L.world + 1}-${idx % 6 + 1}`;
    const vs = Game.mode === 'versus';
    const chips = [];
    if (ctx && ctx.best) chips.push('🏅 NEW BEST');
    if (r.goal && r.goal.done) chips.push('🎁 Bonus goal');
    if (ctx && ctx.rank) chips.push(`🌍 #${ctx.rank} worldwide`);
    if (Game.mode === 'coop') chips.push('👥 Co-op');
    const cv = card({
      label, title: L.name, stars: vs || !r.win ? null : r.stars,
      big: vs ? `${r.vsScores[0].toLocaleString()} – ${r.vsScores[1].toLocaleString()}` : r.score.toLocaleString(),
      sub: vs ? 'Player 1 vs Player 2' : r.win ? (r.spare ? `${r.spare} hero${r.spare > 1 ? 'es' : ''} to spare` : 'Fort flattened!') : 'So close…',
      chips, heroes: L.heroes,
    });
    const link = L.custom && ctx && ctx.levelLink ? ctx.levelLink : HOME;
    const st = '★'.repeat(r.stars || 0);
    const t = vs ? `Snowball showdown on "${L.name}" in Merry Sling! 🎄 ${r.vsScores[0].toLocaleString()} vs ${r.vsScores[1].toLocaleString()}`
      : `I scored ${r.score.toLocaleString()} ${st} on "${L.name}" in Merry Sling! 🎄 Can you beat it?`;
    open(cv, { heading: '📸 SHARE YOUR SCORE', url: link, text: t, file: 'merry-sling-score.png', showLink: !!L.custom });
  }
  function level(L, link) {
    const enemies = L.items.filter(i => i.t === 'enemy').length;
    const cv = card({ label: 'Custom level', title: L.name, big: 'BEAT MY FORT', sub: `${enemies} baddie${enemies > 1 ? 's' : ''} · ${L.heroes.length} hero${L.heroes.length > 1 ? 'es' : ''} · ${Levels.worlds[L.world].name}`, chips: ['🛠 Made in the level editor'], heroes: L.heroes });
    open(cv, { heading: '🔗 SHARE YOUR LEVEL', url: link, text: `I built a level in Merry Sling! 🎄 Can you clear "${L.name}"?`, file: 'merry-sling-level.png', showLink: true });
  }

  async function copyLink() { try { await navigator.clipboard.writeText(url); UI.toast('Link copied!'); } catch (e) { $('share-link').select(); document.execCommand && document.execCommand('copy'); UI.toast('Link copied!'); } }
  async function copyImage() { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); UI.toast('Image copied! Paste it anywhere'); } catch (e) { UI.toast('Copy failed: try SAVE instead'); } }
  function save() { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  async function native() {
    const f = new File([blob], fileName, { type: 'image/png' });
    const data = navigator.canShare && navigator.canShare({ files: [f] }) ? { files: [f], text: text + ' ' + url } : { text, url };
    try { await navigator.share(data); } catch (e) { }
  }
  function post() { window.open('https://x.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url) + '&hashtags=MerrySling', '_blank', 'noopener'); }

  return { results, level, card, copyLink, copyImage, save, native, post };
})();
