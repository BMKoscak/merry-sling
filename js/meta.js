// Meta progression: Advent calendar, presents and cosmetics (trails, slingshot skins, launch bursts),
// achievements with stats. Everything is stored in the main save (UI.save).
const Meta = (() => {
  const $ = id => document.getElementById(id);
  const TAU = Math.PI * 2;
  const ADV0 = 24; // advent levels live at Levels.list[24..47]

  // ---------- cosmetics ----------
  const TRAILS = {
    snow: { name: 'Snowball', icon: '⚪' }, sparkle: { name: 'Gold Sparkle', icon: '✨' }, candy: { name: 'Candy Stripe', icon: '🍬' },
    snowflakes: { name: 'Snowflakes', icon: '❄️' }, rainbow: { name: 'Rainbow', icon: '🌈' }, hearts: { name: 'Hearts', icon: '💖' },
    fire: { name: 'Yule Fire', icon: '🔥' }, bubbles: { name: 'Bubbles', icon: '🫧' }, notes: { name: 'Carols', icon: '🎵' },
    stars: { name: 'Starlight', icon: '⭐' }, aurora: { name: 'Aurora', icon: '🌌' }, ribbons: { name: 'Ribbons', icon: '🎀' }, gold: { name: 'Golden Comet', icon: '☄️' },
  };
  const SLINGS = {
    classic: { name: 'Candy Cane', icon: '🍭', f: 'none' }, gold: { name: 'Solid Gold', icon: '🥇', f: 'sepia(1) saturate(3.2) hue-rotate(-12deg) brightness(1.15)' },
    frost: { name: 'Frost Crystal', icon: '🧊', f: 'hue-rotate(185deg) saturate(.75) brightness(1.25)' }, gingerbread: { name: 'Gingerbread', icon: '🍪', f: 'sepia(.9) saturate(1.6) brightness(.85)' },
    neon: { name: 'Neon Night', icon: '💜', f: 'hue-rotate(260deg) saturate(2.2) brightness(1.1)' }, midnight: { name: 'Midnight', icon: '🌙', f: 'brightness(.62) saturate(1.4) hue-rotate(200deg)' },
    rainbow: { name: 'Rainbow Cane', icon: '🌈', f: 'rainbow' },
  };
  const BURSTS = {
    none: { name: 'None', icon: '·' }, confetti: { name: 'Confetti', icon: '🎊' }, stars: { name: 'Star Burst', icon: '🌟' }, hearts: { name: 'Love Burst', icon: '💗' },
    bells: { name: 'Jingle Bells', icon: '🔔' }, fireworks: { name: 'Fireworks', icon: '🎆' }, snow: { name: 'Snow Puff', icon: '🌨️' },
  };
  const CAT = { trail: TRAILS, sling: SLINGS, burst: BURSTS };
  // one present per Advent day
  const REWARDS = [
    ['trail', 'sparkle'], ['sling', 'gold'], ['burst', 'confetti'], ['trail', 'candy'], ['trail', 'snowflakes'], ['sling', 'frost'],
    ['burst', 'stars'], ['trail', 'rainbow'], ['trail', 'hearts'], ['sling', 'gingerbread'], ['burst', 'hearts'], ['trail', 'fire'],
    ['trail', 'bubbles'], ['sling', 'neon'], ['burst', 'bells'], ['trail', 'notes'], ['trail', 'stars'], ['sling', 'midnight'],
    ['burst', 'fireworks'], ['trail', 'aurora'], ['trail', 'ribbons'], ['burst', 'snow'], ['sling', 'rainbow'], ['trail', 'gold'],
  ];
  const sv = () => { const s = UI.save; s.advent = s.advent || {}; s.cos = s.cos || { trail: 'snow', sling: 'classic', burst: 'none' }; s.unlocks = s.unlocks || {}; s.ach = s.ach || {}; s.stats = s.stats || {}; return s; };
  const DEF = { trail: 'snow', sling: 'classic', burst: 'none' };
  const owned = (cat, id) => DEF[cat] === id || !!sv().unlocks[cat + ':' + id];
  const equipped = cat => sv().cos[cat];

  function drawTrail(c, pts, pi, t) {
    const style = equipped('trail') || 'snow';
    const n = pts.length; if (!n) return;
    c.save();
    if (style === 'ribbons' || style === 'gold') {
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let j = 1; j < n; j++) {
        const k = j / n; c.globalAlpha = 0.25 + 0.65 * k;
        c.strokeStyle = style === 'gold' ? `hsl(${42 + Math.sin(j * 0.5 + t * 6) * 6},95%,${55 + 15 * k}%)` : (j % 4 < 2 ? '#e8283a' : '#1f9a47');
        c.lineWidth = style === 'gold' ? 4 + 10 * k : 7; c.beginPath(); c.moveTo(pts[j - 1].x, pts[j - 1].y); c.lineTo(pts[j].x, pts[j].y); c.stroke();
      }
      c.restore(); return;
    }
    for (let j = 0; j < n; j++) {
      const p = pts[j], k = j / n, big = j % 3 === 0;
      switch (style) {
        case 'sparkle': case 'stars': {
          const tw = 0.5 + 0.5 * Math.sin(t * 9 + j);
          c.fillStyle = style === 'stars' ? '#fff3a0' : '#ffd84a'; c.globalAlpha = 0.4 + 0.6 * tw;
          star(c, p.x, p.y, (big ? 9 : 6) * (0.7 + 0.5 * tw), t + j); break;
        }
        case 'rainbow': c.globalAlpha = 0.85; c.fillStyle = `hsl(${(j * 18 + t * 120) % 360},90%,62%)`; c.beginPath(); c.arc(p.x, p.y, big ? 8 : 5, 0, TAU); c.fill(); break;
        case 'candy': c.globalAlpha = 0.9; c.fillStyle = j % 2 ? '#fff' : '#e8283a'; c.beginPath(); c.arc(p.x, p.y, big ? 8 : 6, 0, TAU); c.fill(); break;
        case 'fire': c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + 0.5 * k; c.fillStyle = k > 0.7 ? '#ffd35a' : '#ff6a1a'; c.beginPath(); c.arc(p.x, p.y, 5 + 9 * k, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; break;
        case 'hearts': if (j % 2 === 0) { c.globalAlpha = 0.85; c.fillStyle = '#ff5a9a'; heart(c, p.x, p.y, big ? 9 : 6); } break;
        case 'bubbles': c.globalAlpha = 0.75; c.strokeStyle = '#bfe9ff'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y + Math.sin(t * 3 + j) * 3, big ? 8 : 5, 0, TAU); c.stroke(); break;
        case 'snowflakes': if (j % 2 === 0) { c.globalAlpha = 0.9; c.strokeStyle = '#eaf8ff'; c.lineWidth = 2; flake(c, p.x, p.y, big ? 9 : 6, t + j); } break;
        case 'notes': if (j % 3 === 0) { c.globalAlpha = 0.9; c.fillStyle = j % 6 ? '#ffd84a' : '#ff7a8a'; c.font = "bold 22px 'Nunito'"; c.fillText(j % 6 ? '♪' : '♫', p.x - 6, p.y + 8); } break;
        case 'aurora': c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; c.fillStyle = `hsl(${150 + Math.sin(j * 0.4 + t * 2) * 30},90%,60%)`; c.beginPath(); c.arc(p.x, p.y, big ? 11 : 8, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; break;
        default: c.globalAlpha = 1; c.fillStyle = pi ? 'rgba(140,200,255,.55)' : 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(p.x, p.y, big ? 5 : 3, 0, TAU); c.fill();
      }
    }
    c.restore();
  }
  function star(c, x, y, r, a) { c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, an = a + i * Math.PI / 5; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.closePath(); c.fill(); }
  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.6); c.bezierCurveTo(x - s * 1.2, y - s * 0.2, x - s * 0.5, y - s * 1.1, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.2, y - s * 0.2, x, y + s * 0.6); c.fill(); }
  function flake(c, x, y, r, a) { for (let i = 0; i < 3; i++) { const an = a * 0.5 + i * Math.PI / 3; c.beginPath(); c.moveTo(x - Math.cos(an) * r, y - Math.sin(an) * r); c.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); c.stroke(); } }
  function slingFilter(t) { const f = (SLINGS[equipped('sling')] || SLINGS.classic).f; return f === 'rainbow' ? `hue-rotate(${(t * 90) % 360}deg) saturate(1.4)` : f; }
  function launchBurst(x, y, dir) {
    const b = equipped('burst'); if (!b || b === 'none') return;
    const o = { angle: Math.atan2(dir.y, dir.x), spread: 0.9, min: 3, max: 11, lmin: 0.5, lmax: 1.1 };
    if (b === 'confetti') FX.burst(x, y, 'confetti', 26, { ...o, colors: ['#ff4a5a', '#ffd84a', '#4ad07a', '#4aa8ff', '#fff'] });
    if (b === 'stars') FX.burst(x, y, 'glow', 22, { ...o, colors: ['#ffe27a', '#fff3b0'], smin: 5, smax: 12 });
    if (b === 'hearts') FX.burst(x, y, 'glow', 20, { ...o, colors: ['#ff5a9a', '#ff9ac0'], smin: 6, smax: 12 });
    if (b === 'bells') { FX.burst(x, y, 'confetti', 20, { ...o, colors: ['#ffd84a', '#e8b030'] }); Snd.play('jingle', { vol: 0.35 }); }
    if (b === 'fireworks') FX.burst(x, y, 'glow', 34, { spread: Math.PI, min: 4, max: 15, lmin: 0.5, lmax: 1.2, colors: ['#ff4a5a', '#4aa8ff', '#ffd84a', '#7aff9a'], smin: 4, smax: 9 });
    if (b === 'snow') FX.burst(x, y, 'snow', 24, { ...o, colors: ['#fff', '#dff3ff'] });
  }

  // ---------- achievements ----------
  const ACH = [
    ['first_win', '🎄', 'Sleigh Ride', 'Win any level'],
    ['combo10', '🔟', 'Ho-Ho-Combo', 'Hit a ×10 combo', s => s.bestCombo >= 10],
    ['combo20', '🌪️', 'Tinsel Tornado', 'Hit a ×20 combo', s => s.bestCombo >= 20],
    ['boss_yetiboss', '❄️', 'Yeti Tamer', 'Defeat the Abominable Yeti'],
    ['boss_toyking', '👑', 'Regicide... Toy-icide', 'Defeat the Toy King'],
    ['boss_frostgiant', '🧊', 'Giant Thaw', 'Defeat the Frost Giant'],
    ['boss_krampus', '😈', 'Christmas Saved', 'Defeat Krampus'],
    ['gifts50', '🎁', 'Gift Grabber', 'Pop 50 presents', s => (s.gifts || 0) >= 50, s => [s.gifts || 0, 50]],
    ['blocks500', '🔨', 'Demolition Elf', 'Break 500 blocks', s => (s.blocks || 0) >= 500, s => [s.blocks || 0, 500]],
    ['kills200', '👹', 'Naughty List Cleared', 'Defeat 200 of Krampus\'s minions', s => (s.kills || 0) >= 200, s => [s.kills || 0, 200]],
    ['perfect', '⭐', 'Perfectionist', 'Get 3 stars on a level'],
    ['stars72', '🌟', 'Star of Wonder', 'Collect all 72 story stars', null, () => [storyStars(), 72]],
    ['bonus10', '🏅', 'Overachiever', 'Complete 10 bonus goals', null, () => [Object.keys(UI.save.goals || {}).length, 10]],
    ['bounce25', '🍭', 'Peppermint Pinball', 'Bounce off bumpers 25 times', s => (s.bounces || 0) >= 25, s => [s.bounces || 0, 25]],
    ['advent1', '🚪', 'First Door', 'Clear an Advent day'],
    ['advent12', '📅', 'Halfway to Christmas', 'Clear 12 Advent days', null, () => [adventDone(), 12]],
    ['advent24', '🎅', 'Christmas Morning', 'Clear all 24 Advent days', null, () => [adventDone(), 24]],
    ['coop', '🤝', 'Better Together', 'Win a co-op level'],
    ['versus', '⚔️', 'Friendly Rivalry', 'Finish a versus match'],
    ['launch500', '🚀', 'Frequent Flyer', 'Launch 500 heroes', s => (s.launches || 0) >= 500, s => [s.launches || 0, 500]],
  ];
  const storyStars = () => (UI.save.stars || []).slice(0, 24).reduce((a, b) => a + (b || 0), 0);
  const adventDone = () => Object.values(sv().advent).filter(v => v && v.stars > 0).length;
  function unlock(id) {
    const s = sv(); if (s.ach[id]) return;
    const a = ACH.find(x => x[0] === id); if (!a) return;
    s.ach[id] = Date.now(); UI.persist();
    trophyToast(a);
  }
  let toastQ = [], toastBusy = false;
  function trophyToast(a) {
    toastQ.push(a); if (toastBusy) return;
    const next = () => {
      const x = toastQ.shift(); if (!x) { toastBusy = false; return; }
      toastBusy = true; const el = $('trophy-toast'); if (!el) return;
      el.innerHTML = `<span class="ti">${x[1]}</span><div><b>ACHIEVEMENT UNLOCKED</b><br>${x[2]}</div>`;
      el.classList.add('show'); Snd.play('star', { vol: 0.8, rate: 1.26 });
      setTimeout(() => { el.classList.remove('show'); setTimeout(next, 400); }, 2600);
    };
    next();
  }
  function check() {
    const s = sv().stats;
    for (const a of ACH) if (a[4] && a[4](s)) unlock(a[0]);
    if (storyStars() >= 72) unlock('stars72');
    if (Object.keys(UI.save.goals || {}).length >= 10) unlock('bonus10');
    const ad = adventDone(); if (ad >= 1) unlock('advent1'); if (ad >= 12) unlock('advent12'); if (ad >= 24) unlock('advent24');
  }
  function ev(name, d) {
    const s = sv().stats;
    switch (name) {
      case 'launch': s.launches = (s.launches || 0) + 1; break;
      case 'combo': s.bestCombo = Math.max(s.bestCombo || 0, d); break;
      case 'kill': s.kills = (s.kills || 0) + 1; break;
      case 'boss': unlock('boss_' + d); break;
      case 'block': s.blocks = (s.blocks || 0) + 1; break;
      case 'gift': s.gifts = (s.gifts || 0) + 1; break;
      case 'bounce': s.bounces = (s.bounces || 0) + 1; break;
      case 'win': unlock('first_win'); if (d.stars >= 3) unlock('perfect'); if (d.mode === 'coop') unlock('coop'); UI.persist(); break;
      case 'versus': unlock('versus'); break;
    }
    if (name !== 'block' && name !== 'launch') check();
    else if (((s.blocks || 0) + (s.launches || 0)) % 25 === 0) { check(); UI.persist(); }
  }

  // ---------- advent calendar ----------
  function dayOpen(d) {
    try { if (localStorage.getItem('merrysling_open_all')) return true; } catch (e) { }
    const now = new Date(), m = now.getMonth();
    if (m === 11) return d <= now.getDate();
    if (m === 0) return true; // the calendar stays open into January
    return false;
  }
  function buildAdvent() {
    const s = sv(), box = $('advent-grid'); box.innerHTML = '';
    const now = new Date();
    $('advent-count').textContent = adventDone() + '/24';
    $('advent-note').textContent = now.getMonth() === 11 ? `A new door opens every day until Christmas Eve. Today is December ${now.getDate()}.` : now.getMonth() === 0 ? 'Every door is open. Merry Christmas!' : 'The calendar opens on December 1st!';
    for (let d = 1; d <= 24; d++) {
      const open = dayOpen(d), rec = s.advent[d], done = rec && rec.stars > 0;
      const [cat, id] = REWARDS[d - 1], it = CAT[cat][id];
      const b = document.createElement('button');
      b.className = 'door' + (open ? '' : ' locked') + (done ? ' done' : '') + (d === 24 ? ' eve' : '') + (open && !done && d === Math.min(24, now.getDate()) && now.getMonth() === 11 ? ' today' : '');
      b.innerHTML = done ? `<span class="dn">${d}</span><span class="dr">${it.icon}</span><span class="ds">${'★'.repeat(rec.stars)}</span>` : `<span class="dn">${d}</span>${open ? '' : '<span class="dl">🔒</span>'}`;
      b.title = open ? Levels.list[ADV0 + d - 1].name : `Opens December ${d}`;
      if (open) b.onclick = () => { Snd.play('click', { vol: 0.5 }); UI.act('advent-day', { day: d }); };
      else b.onclick = () => { Snd.play('thud', { vol: 0.4 }); UI.toast(`Door ${d} opens on December ${d}`); };
      box.appendChild(b);
    }
  }
  // record an advent result; returns the reward if this is the first clear
  function adventResult(day, r) {
    const s = sv(); const prev = s.advent[day];
    s.advent[day] = { stars: Math.max(prev ? prev.stars : 0, r.stars || 0), best: Math.max(prev ? prev.best : 0, r.score || 0) };
    let reward = null;
    if (r.win && !(prev && prev.stars > 0)) { const [cat, id] = REWARDS[day - 1]; s.unlocks[cat + ':' + id] = 1; reward = { cat, id, ...CAT[cat][id] }; }
    UI.persist(); check();
    return reward;
  }

  // ---------- present unwrapping ----------
  let pending = null;
  function showPresent(rw) {
    pending = rw; const el = $('present');
    el.classList.remove('opened');
    $('present-name').textContent = rw.name; $('present-icon').textContent = rw.icon;
    $('present-kind').textContent = rw.cat === 'trail' ? 'NEW SHOT TRAIL' : rw.cat === 'sling' ? 'NEW SLINGSHOT SKIN' : 'NEW LAUNCH BURST';
    UI.modal('present');
  }
  function openPresent() {
    const el = $('present'); if (el.classList.contains('opened')) return;
    el.classList.add('opened'); Snd.play('gift', { vol: 1 }); Snd.play('jingle', { vol: 0.8 }); Input.rumbleAll(0.6, 250);
    const r = $('present-box').getBoundingClientRect();
    for (let i = 0; i < 40; i++) { const s = document.createElement('i'); s.className = 'cf'; s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px'; s.style.setProperty('--dx', (Math.random() * 600 - 300) + 'px'); s.style.setProperty('--dy', (-Math.random() * 400 - 80) + 'px'); s.style.background = ['#ff4a5a', '#ffd84a', '#4ad07a', '#4aa8ff', '#fff'][i % 5]; document.body.appendChild(s); setTimeout(() => s.remove(), 1400); }
  }
  function equipPending() { if (!pending) return; sv().cos[pending.cat] = pending.id; UI.persist(); UI.toast(`${pending.name} equipped!`); }

  // ---------- wardrobe & trophies ----------
  function buildWardrobe() {
    const s = sv(), box = $('wardrobe-list'); box.innerHTML = '';
    for (const [cat, title] of [['trail', 'Shot trail'], ['sling', 'Slingshot'], ['burst', 'Launch burst']]) {
      const sec = document.createElement('div'); sec.className = 'wsec'; sec.innerHTML = `<h3>${title}</h3><div class="wopts"></div>`;
      const opts = sec.querySelector('.wopts');
      for (const [id, it] of Object.entries(CAT[cat])) {
        const has = owned(cat, id), day = REWARDS.findIndex(r => r[0] === cat && r[1] === id) + 1;
        const b = document.createElement('button'); b.className = 'wopt' + (s.cos[cat] === id ? ' on' : '') + (has ? '' : ' locked');
        b.innerHTML = `<span class="wi">${has ? it.icon : '🔒'}</span><span class="wn">${it.name}</span>${has ? '' : `<span class="wd">Advent day ${day}</span>`}`;
        if (has) b.onclick = () => { s.cos[cat] = id; UI.persist(); Snd.play('click', { vol: 0.5 }); buildWardrobe(); };
        opts.appendChild(b);
      }
      box.appendChild(sec);
    }
  }
  function buildTrophies() {
    const s = sv(), box = $('trophy-list'); box.innerHTML = '';
    let n = 0;
    for (const a of ACH) {
      const got = !!s.ach[a[0]]; if (got) n++;
      const pr = !got && a[5] ? a[5](s.stats) : null;
      const d = document.createElement('div'); d.className = 'trophy' + (got ? ' got' : '');
      d.innerHTML = `<span class="ti">${got ? a[1] : '🔒'}</span><div><b>${a[2]}</b><br><small>${a[3]}</small>${pr ? `<div class="tbar"><i style="width:${Math.min(100, pr[0] / pr[1] * 100)}%"></i></div><small>${Math.min(pr[0], pr[1])}/${pr[1]}</small>` : ''}</div>`;
      box.appendChild(d);
    }
    $('trophy-count').textContent = `${n}/${ACH.length}`;
  }

  function badge() {
    const el = $('advent-badge'); if (!el) return;
    let n = 0; for (let d = 1; d <= 24; d++) if (dayOpen(d) && !(sv().advent[d] && sv().advent[d].stars > 0)) n++;
    el.textContent = n ? (n === 1 ? 'NEW DOOR!' : n + ' DOORS') : '';
    el.style.display = n ? '' : 'none';
  }
  const item = (cat, id) => ({ cat, id, ...CAT[cat][id] });
  return { ADV0, REWARDS, item, badge, drawTrail, slingFilter, launchBurst, ev, unlock, dayOpen, buildAdvent, adventResult, showPresent, openPresent, equipPending, buildWardrobe, buildTrophies, adventDone };
})();
