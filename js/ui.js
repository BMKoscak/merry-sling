// Menus, HUD, results, settings, save data, gamepad-navigable focus.
const UI = (() => {
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'merrysling_save_v1';
  let save = { stars: [], best: [], unlocked: 1, seen: {}, goals: {}, settings: { music: 50, sfx: 85, shake: true, aim: false, fx: 'high', voice: true, replay: true } };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) save = { ...save, ...s, settings: { ...save.settings, ...(s.settings || {}) } }; } catch (e) { }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }

  let stack = []; // open screen ids (top = active)
  let mapMode = 'story';
  let focusIdx = 0;
  let onAction = null;

  function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); $(id).classList.add('show'); stack = [id]; focusIdx = 0; refocus(); if (id === 'title') updatePlayNext(); }
  function modal(id) { navBlockUntil = performance.now() + 180; $('toast').classList.remove('show'); $(id).classList.add('show'); stack.push(id); focusIdx = 0; refocus(); }
  function closeModal() { const id = stack.pop(); if (id) $(id).classList.remove('show'); focusIdx = 0; refocus(); }
  function hideAll() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); stack = []; }
  const top = () => stack[stack.length - 1];
  function focusables() { const el = top() && $(top()); return el ? [...el.querySelectorAll('button:not([disabled]), .lvl:not(.locked), input.switch, input[type=range]')].filter(b => b.offsetParent !== null) : []; }
  function setFocus(f, i) { document.querySelectorAll('.focus').forEach(e => e.classList.remove('focus')); const el = f[Math.min(i, f.length - 1)]; if (!el) return; el.classList.add('focus'); el.dispatchEvent(new Event('navfocus')); if (Input.lastDevice !== 'mouse') el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function refocus() { document.querySelectorAll('.focus').forEach(e => e.classList.remove('focus')); if (Input.lastDevice === 'mouse') return; const f = focusables(); if (f.length) setFocus(f, focusIdx); }
  let navBlockUntil = 0;
  function nav(dt) {
    if (!top() || Cutscene.active || performance.now() < navBlockUntil) return;
    const n = Input.menuNav(dt), f = focusables(); if (!f.length) return;
    const curEl = f[Math.min(focusIdx, f.length - 1)];
    if (n.dx && curEl && curEl.type === 'range' && Input.lastDevice !== 'mouse') {
      curEl.value = Math.max(+curEl.min, Math.min(+curEl.max, +curEl.value + n.dx * 10)); curEl.dispatchEvent(new Event('input')); Snd.play('click', { vol: 0.3, rate: 1 + curEl.value / 200 }); return;
    }
    // settings is a vertical list: step through it in order rather than spatially
    if ((n.dx || n.dy) && top() === 'settings' && Input.lastDevice !== 'mouse') {
      const wasShown = !!document.querySelector('#settings .focus');
      if (wasShown) focusIdx = (Math.min(focusIdx, f.length - 1) + (n.dy || n.dx) + f.length) % f.length;
      Snd.play('click', { vol: 0.3, rate: 1.3 }); setFocus(f, focusIdx); return;
    }
    if (n.dx || n.dy) {
      if (Input.lastDevice === 'mouse') { focusIdx = 0; }
      // spatial navigation
      const cur = f[Math.min(focusIdx, f.length - 1)].getBoundingClientRect();
      let best = -1, bd = 1e9;
      f.forEach((b, i) => {
        const r = b.getBoundingClientRect(), dx = (r.left + r.width / 2) - (cur.left + cur.width / 2), dy = (r.top + r.height / 2) - (cur.top + cur.height / 2);
        if (n.dx && Math.sign(dx) !== n.dx || n.dy && Math.sign(dy) !== n.dy) return;
        if (n.dx && Math.abs(dx) < 4 || n.dy && Math.abs(dy) < 4) return;
        const d = n.dx ? Math.abs(dx) + Math.abs(dy) * 2.5 : Math.abs(dy) + Math.abs(dx) * 2.5;
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) { focusIdx = best; Snd.play('click', { vol: 0.3, rate: 1.3 }); }
      setFocus(f, focusIdx);
    }
    if (n.ok && Input.lastDevice !== 'mouse') { const b = f[Math.min(focusIdx, f.length - 1)]; b && b.click(); }
    if (n.back || (n.start && top() === 'pause')) back();
  }
  function back() {
    const t = top();
    if (['settings', 'howto', 'credits'].includes(t)) { closeModal(); applySettings(); }
    else if (t === 'pause') act('resume');
    else if (t === 'replay') act('replay-close');
    else if (t === 'map') show('title');
  }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    Snd.resume(); Snd.play('click', { vol: 0.5 });
    act(b.dataset.act, b);
  });
  document.addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b && !b.dataset.hov) { b.dataset.hov = 1; Snd.play('click', { vol: 0.12, rate: 1.6, minGap: 0.05 }); setTimeout(() => delete b.dataset.hov, 300); } });
  function act(a, el) { onAction && onAction(a, el); }

  // ---------- map ----------
  function buildMap(mode) {
    mapMode = mode;
    $('map-mode').textContent = mode === 'coop' ? 'CO-OP' : mode === 'versus' ? 'VERSUS' : 'STORY';
    const box = $('worlds'); box.innerHTML = '';
    let total = 0; save.stars.slice(0, 24).forEach(s => total += s || 0); $('total-stars').textContent = total;
    const SCENE_FOR = ['intro', 'w2', 'w3', 'w4'];
    const nextIdx = nextLevel();
    Levels.worlds.forEach((w, wi) => {
      const d = document.createElement('div'); d.className = 'world';
      const im = Assets.img['bg_' + w.id];
      d.style.backgroundImage = im ? `url(${im.src})` : `linear-gradient(135deg, ${BG.WORLDS[w.id].sky.join(',')})`;
      const first = wi * 6;
      const worldLocked = first >= save.unlocked && mode === 'story';
      if (worldLocked) d.classList.add('locked');
      let wStars = 0, wGifts = 0;
      for (let i = 0; i < 6; i++) { wStars += save.stars[first + i] || 0; if ((save.goals || {})[first + i]) wGifts++; }
      d.innerHTML = `<div class="world-head"><div><h3>${wi + 1}. ${w.name}</h3><div class="wsub">${w.sub}</div></div>`
        + `<div class="w-badges"><span class="w-stat">★ ${wStars}/18</span><span class="w-stat">🎁 ${wGifts}/6</span>`
        + `${!worldLocked ? `<button class="w-cs" title="Replay World Cutscene">🎬</button>` : ''}</div></div><div class="lvls"></div>`;
      const csBtn = d.querySelector('.w-cs');
      if (csBtn) csBtn.onclick = e => { e.stopPropagation(); Snd.play('click', { vol: 0.5 }); act('cutscene', { scene: SCENE_FOR[wi] }); };
      const lv = d.querySelector('.lvls');
      for (let i = 0; i < 6; i++) {
        const idx = first + i, L = Levels.list[idx];
        const b = document.createElement('button'); b.className = 'lvl' + (L.boss ? ' boss' : '');
        const locked = idx >= save.unlocked && mode !== 'versus' && !(mode === 'coop' && idx < save.unlocked);
        const st = save.stars[idx] || 0;
        if (locked) b.classList.add('locked');
        b.innerHTML = `<span>${L.boss ? '👑' : wi + 1 + '-' + (i + 1)}</span><div class="st">${'<b>★</b>'.repeat(st)}${'★'.repeat(3 - st)}</div>${(save.goals || {})[idx] ? '<span class="gb">🎁</span>' : ''}`;
        b.dataset.idx = idx;
        if (idx === nextIdx && mode === 'story') { b.classList.add('next'); b.insertAdjacentHTML('beforeend', '<em class="next-tag">NEXT</em>'); }
        const det = () => lvlDetail(idx, locked, worldLocked);
        b.addEventListener('mouseenter', det); b.addEventListener('navfocus', det);
        if (!locked) b.onclick = () => { Snd.play('click', { vol: 0.5 }); act('level', { idx }); };
        lv.appendChild(b);
      }
      box.appendChild(d);
    });
    show('map');
    lvlDetail(nextIdx, false, false);
    // start keyboard / pad focus on the level you are most likely to play next
    const f = focusables(), ni = f.findIndex(b => +b.dataset.idx === nextIdx); if (ni >= 0) { focusIdx = ni; refocus(); }
  }
  // first unlocked story level without stars, else the furthest unlocked one
  function nextLevel() {
    const top = Math.min(23, Math.max(0, (save.unlocked || 1) - 1));
    for (let i = 0; i <= top; i++) if (!save.stars[i]) return i;
    return top;
  }
  function lvlDetail(idx, locked, worldLocked) {
    const L = Levels.list[idx], el = $('lvl-detail'); if (!L || !el) return;
    const code = L.boss ? 'BOSS' : (L.world + 1) + '-' + (idx % 6 + 1), st = save.stars[idx] || 0, best = save.best[idx] || 0;
    const prev = idx > 0 ? (Levels.list[idx - 1].boss ? `the ${Levels.worlds[Levels.list[idx - 1].world].name} boss` : (Levels.list[idx - 1].world + 1) + '-' + ((idx - 1) % 6 + 1)) : '';
    const goal = Game.goalPreview(idx), gotGift = (save.goals || {})[idx];
    el.className = 'lvl-detail show' + (locked ? ' locked' : '');
    el.innerHTML = locked
      ? `<span class="ld-code">${code}</span><span class="ld-name">🔒 Locked</span><span class="ld-meta">Clear ${prev} to unlock${worldLocked ? ' this world' : ''}</span>`
      : `<span class="ld-code">${code}</span><span class="ld-name">${esc(L.name)}</span>`
        + `<span class="ld-stars">${'<b>★</b>'.repeat(st)}${'<i>★</i>'.repeat(3 - st)}</span>`
        + `<span class="ld-meta">${best ? 'Best ' + best.toLocaleString() : 'Not played yet'}${goal ? ` · <span class="${gotGift ? 'got' : ''}">🎁 ${goal}${gotGift ? ' ✓' : ''}</span>` : ''}</span>`
        + `<span class="ld-go">${Input.lastDevice === 'pad' ? 'Ⓐ' : Input.lastDevice === 'keys' ? '⏎' : ''} PLAY</span>`;
  }
  function updatePlayNext() {
    const el = $('play-next'); if (!el) return;
    const played = save.stars.some(s => s) ; const i = nextLevel(), L = Levels.list[i];
    el.textContent = played && L ? `Continue · ${L.boss ? 'Boss' : (L.world + 1) + '-' + (i % 6 + 1)} ${L.name}` : '';
  }

  // ---------- HUD ----------
  let lastScore = -1;
  function hud(v) { $('hud').classList.toggle('show', v); if (!v) { $('boss-bar').classList.remove('show', 'danger'); $('hero-hint')?.classList.remove('show', 'live'); } }
  function updateHeroHint() {
    const el = $('hero-hint'); if (!el) return;
    const G = Game; if (!G.level || G.state !== 'play') { el.classList.remove('show', 'live'); return; }
    const P = G.players;
    // Priority 1: a flying hero whose tap special is ready right now!
    let liveHero = null;
    for (const p of P) {
      if (p.last && !p.last.done && !p.last.used && (!p.last.firstHit || p.last.k === 'penguin') && G.HEROES[p.last.k]) {
        liveHero = p.last; break;
      }
    }
    if (liveHero) {
      const hd = G.HEROES[liveHero.k];
      el.className = 'hero-hint show live';
      el.innerHTML = `<i style="background-image:url(${Art.portrait(liveHero.k, 56)})"></i><span><b>⚡ TAP FOR SPECIAL!</b> ${hd.name}: ${hd.desc.replace(/^Bouncy\.\s*|^Tap:\s*/i, '')}</span>`;
      return;
    }
    // Priority 2: currently loaded hero in the active sling
    const activeP = G.mode === 'versus' ? (P[G.turn % 2] || P[0]) : (P.find(p => p.loaded) || P[0]);
    if (activeP && activeP.loaded && G.HEROES[activeP.loaded]) {
      const k = activeP.loaded, hd = G.HEROES[k];
      el.className = 'hero-hint show';
      el.innerHTML = `<i style="background-image:url(${Art.portrait(k, 56)})"></i><span><b>${hd.name.toUpperCase()}</b> · ${hd.desc}</span>`;
    } else {
      el.classList.remove('show', 'live');
    }
  }
  function updateHud(bump) {
    const G = Game; if (!G.level) return;
    const L = G.level, idx = G.levelIdx;
    $('lvl-name').textContent = L.custom ? '🛠 ' + L.name : L.advent ? '🎄 ' + L.name : (L.world + 1) + '-' + (idx % 6 + 1) + '  ' + L.name;
    if (G.mode === 'versus') {
      const [a, b] = G.vsScores; $('score-label').textContent = 'P1 vs P2';
      $('score').innerHTML = `<span style="color:#ff6a7a">${a.toLocaleString()}</span> <small style="font-size:.5em">vs</small> <span style="color:#6ab4ff">${b.toLocaleString()}</span>`;
    } else { $('score-label').textContent = 'SCORE'; if (G.score !== lastScore) { $('score').textContent = G.score.toLocaleString(); lastScore = G.score; if (bump) { const s = $('score'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); } } }
    $('best').textContent = (save.best[idx] || 0).toLocaleString();
    const t = G.mode !== 'versus' && G.starTargets(), sm = $('star-meter');
    sm.style.display = t ? '' : 'none';
    if (t) {
      $('sm-fill').style.width = Math.min(100, G.score / t[1] * 100) + '%';
      $('sm-p2').style.left = (t[0] / t[1] * 100) + '%';
      $('sm-p2').classList.toggle('on', G.score >= t[0]); $('sm-p3').classList.toggle('on', G.score >= t[1]);
    }
    const nf = G.enemiesLeft(), fe = $('foes');
    if (+$('foes-n').textContent !== nf) { $('foes-n').textContent = nf; fe.classList.remove('hit'); void fe.offsetWidth; fe.classList.add('hit'); }
    fe.classList.toggle('last', nf === 1); fe.style.display = G.mode === 'versus' ? 'none' : '';
    const q = (el, p, tag) => {
      if (!p) { el.innerHTML = ''; return; }
      const list = [...(p.loaded ? [p.loaded] : []), ...p.queue];
      el.innerHTML = (tag ? `<div class="tag">${tag}</div>` : '') + list.map((k, i) => `<div class="qi ${i === 0 && p.loaded ? 'next' : ''}" style="background-image:url(${Art.portrait(k)})"></div>`).join('');
    };
    const P = G.players;
    q($('queue-p1'), P[0], P.length > 1 ? 'P1' : '');
    q($('queue-p2'), P[1], 'P2');
    $('hud-center').textContent = G.mode === 'versus' ? `PLAYER ${(G.turn % 2) + 1}'S TURN` : G.mode === 'coop' ? 'CO-OP' : '';
    updateHeroHint();
  }
  function boss(frac, name, escFrac = 0, escLbl = '') {
    const bar = $('boss-bar');
    bar.classList.add('show');
    bar.classList.toggle('danger', escFrac > 0.62 && frac > 0);
    $('boss-name').textContent = name;
    const pct = $('boss-pct'); if (pct) pct.textContent = Math.max(0, Math.ceil(frac * 100)) + '% HP';
    $('boss-fill').style.width = Math.max(0, frac * 100) + '%';
    const ef = Math.max(0, Math.min(1, escFrac || 0));
    const escFill = $('boss-esc-fill'), escIco = $('boss-esc-ico'), lbl = $('boss-esc-lbl');
    if (escFill) escFill.style.width = (ef * 100).toFixed(1) + '%';
    if (escIco) escIco.style.left = (2 + ef * 92).toFixed(1) + '%';
    if (lbl && escLbl) {
      lbl.textContent = escLbl;
      lbl.classList.toggle('stagger', escLbl.includes('STAGGER') || escLbl.includes('FROZEN'));
    }
  }
  let toastT = null;
  // cinematic level title card: world, number and name sweep in, hold, then clear (not repeated on quick restarts)
  let introLast = -1, introAt = 0;
  function introCard(idx) {
    const L = Levels.list[idx], el = $('intro-card'); if (!L || !el || L.custom || L.boss) return;
    if (idx === introLast && performance.now() - introAt < 120000) return;
    introLast = idx; introAt = performance.now();
    const w = Levels.worlds[L.world];
    el.querySelector('.ic-world').textContent = L.advent ? 'Advent Calendar' : (w ? w.name : '');
    el.querySelector('.ic-num').textContent = L.advent ? 'Day ' + L.advent : (L.world + 1) + '-' + (idx % 6 + 1);
    el.querySelector('.ic-name').textContent = L.name;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function toast(msg, ms = 2000) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }

  // ---------- results ----------
  function results(r) {
    const idx = Game.levelIdx, mode = Game.mode;
    const stars = $('res-stars').children; [...stars].forEach(s => s.classList.remove('on'));
    $('btn-next').style.display = '';
    let title, sub = '', target;
    const rg = $('res-goal'); rg.style.display = 'none'; rg.className = 'res-goal';
    $('btn-present').style.display = 'none'; $('btn-present').classList.remove('pop');
    const adv = !!Levels.list[idx].advent, cust = !!Levels.list[idx].custom; $('btn-next').textContent = 'NEXT ▶'; $('btn-quit').textContent = adv ? 'CALENDAR' : cust ? (Editor.testing ? 'EDITOR' : 'MENU') : 'MAP';
    lastCtx = { best: false, rank: null, levelLink: null, r }; $('res-lb').className = 'res-lb'; $('res-lb').innerHTML = '';
    if (mode === 'versus') Meta.ev('versus');
    if (mode === 'versus') {
      const [a, b] = r.vsScores; title = a === b ? "IT'S A TIE!" : a > b ? 'PLAYER 1 WINS!' : 'PLAYER 2 WINS!';
      sub = `P1 ${a.toLocaleString()}  —  P2 ${b.toLocaleString()}`; target = Math.max(a, b);
      $('res-stars').style.display = 'none';
      Snd.music('win');
    } else if (r.win) {
      title = Levels.list[idx].boss ? 'BOSS DEFEATED!' : 'LEVEL CLEAR!';
      sub = r.spare ? `+${(r.spare * 10000).toLocaleString()} for ${r.spare} spare hero${r.spare > 1 ? 'es' : ''}!` : '';
      target = r.score; $('res-stars').style.display = '';
      const isBest = !cust && r.score > (save.best[idx] || 0); lastCtx.best = isBest;
      if (!cust) { save.stars[idx] = Math.max(save.stars[idx] || 0, r.stars); save.best[idx] = Math.max(save.best[idx] || 0, r.score); }
      leaderboard(idx, mode, r);
      if ((mode === 'story' || mode === 'coop') && idx < 24) save.unlocked = Math.max(save.unlocked, Math.min(24, idx + 2));
      if (Levels.list[idx].advent) { const rw = Meta.adventResult(Levels.list[idx].advent, r); if (rw) setTimeout(() => { const b = $('btn-present'); b.style.display = ''; b.classList.add('pop'); }, 900 + r.stars * 520); }
      Meta.ev('win', { stars: r.stars, mode });
      persist();
      if (isBest) sub += (sub ? '  ·  ' : '') + 'NEW BEST!';
      if (r.goal) { save.goals = save.goals || {}; if (r.goal.done) save.goals[idx] = 1; persist(); rg.style.display = ''; rg.classList.add(r.goal.done ? 'done' : 'miss'); rg.textContent = r.goal.done ? `🎁 Bonus goal complete: ${r.goal.text}  +20,000` : `🎁 Bonus goal missed: ${r.goal.text}`; }
      Snd.music('win');
      for (let i = 0; i < r.stars; i++) setTimeout(() => { stars[i].classList.add('on'); Snd.play('star', { i, rate: [1, 1.122, 1.26][i], vol: 1 }); Input.rumbleAll(0.4, 120); }, 700 + i * 520);
      if (r.stars === 3) setTimeout(() => { Snd.play('cheer', { vol: 0.9 }); Snd.voice('stars3', { prio: 4, minGap: 0 }); }, 700 + 3 * 520);
    } else {
      if (r.reason === 'boss_escaped') {
        title = 'BOSS ESCAPED!';
        sub = `${Levels.list[idx].boss?.name || 'The boss'} slipped through the shadow portal! Hit harder to stagger & knock them back!`;
      } else if (r.reason === 'minion_escaped') {
        title = 'GETAWAY SUCCEEDED!';
        sub = 'A Balloon Imp airlifted the last minion away! Pop getaway balloons before extraction!';
      } else {
        title = 'BAH, HUMBUG!';
        sub = 'The imps are laughing… try again!';
      }
      target = r.score; $('res-stars').style.display = '';
      $('btn-next').style.display = 'none'; Snd.music('lose'); Snd.play('laugh', { vol: 0.8 });
    }
    if (idx === 23 && mode !== 'versus') $('btn-next').style.display = r.win ? '' : 'none';
    if (Levels.list[idx].advent) $('btn-next').style.display = 'none';
    if (cust) { $('btn-next').style.display = Editor.testing ? 'none' : ''; $('btn-next').textContent = 'REMIX ✏️'; }
    $('res-title').textContent = title; $('res-sub').textContent = sub;
    const rn = $('res-next'), tg = mode !== 'versus' && !cust && Game.starTargets();
    rn.className = 'res-next'; rn.textContent = '';
    if (r.win && tg && mode !== 'versus') {
      if (r.stars < 3) { const need = tg[r.stars - 1] - r.score; if (need > 0) { rn.textContent = `${need.toLocaleString()} more points for ${'★'.repeat(r.stars + 1)}. Spare heroes and big combos score most.`; rn.classList.add('show'); } }
      else { rn.textContent = 'Perfect run!'; rn.classList.add('show', 'perfect'); }
    } else if (!r.win && mode !== 'versus') {
      const tips = ['Aim for the supports at the bottom of a tower: the whole thing comes down.', 'Tap mid-flight to trigger each hero\'s special.', 'Coal sprites and TNT chain-react; hit them first.', 'Ice shatters easily, candy cane is tough. Pick your hero for the material.'];
      rn.textContent = '💡 ' + tips[(idx + (r.score | 0)) % tips.length]; rn.classList.add('show', 'tip');
    }
    // count-up
    const el = $('res-score'), t0 = performance.now(), dur = 1100;
    (function tick() { const k = Math.min(1, (performance.now() - t0) / dur); el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(tick); })();
    modal('results');
    // best-shot replay card (the clip finishes encoding a moment after the level ends)
    { const rr = $('res-replay'); rr.hidden = true;
      Replay.ready().then(() => { const b = Replay.best; if (!b || b.score <= 0 || top() !== 'results') return;
        const rv = $('res-rv'); rv.src = b.url; rv.defaultPlaybackRate = 0.6; rv.playbackRate = 0.6; rv.play().catch(() => { });
        $('rr-score').textContent = '+' + b.score.toLocaleString() + (b.kills ? ` · ${b.kills} KO` : ''); rr.hidden = false; }); }
    // pad / keyboard focus starts on the most likely choice: NEXT after a win, RETRY after a loss
    { const f = focusables(), want = $('btn-next').style.display !== 'none' ? $('btn-next') : $('btn-retry'), i = f.indexOf(want); if (i >= 0) { focusIdx = i; refocus(); } }
  }

  // ---------- global leaderboard ----------
  let lastCtx = null, lbSeq = 0;
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  function leaderboard(idx, mode, r) {
    const key = Online.on && Online.key(idx, Levels.list[idx], mode), box = $('res-lb'), seq = ++lbSeq;
    if (!key) return;
    box.className = 'res-lb show';
    const list = (rows, myScore) => {
      const me = Online.getName(); let marked = false;
      return rows.length ? '<ol>' + rows.map((x, i) => { const isMe = !marked && x.name === me && x.score === myScore; if (isMe) marked = true; return `<li class="${isMe ? 'me' : ''}"><i>#${i + 1}</i><span>${esc(x.name)}</span><span>${x.score.toLocaleString()}</span><span>${'★'.repeat(x.stars)}</span></li>`; }).join('') + '</ol>' : '<div class="muted">No scores yet: you could be first!</div>';
    };
    const head = rank => `<h4><span>🌍 WORLD LEADERBOARD</span><span>${rank ? 'You: #' + rank : ''}</span></h4>`;
    const go = async () => {
      box.innerHTML = head() + '<div class="muted">Sending your score to the North Pole…</div>';
      try {
        const rank = await Online.submit(key, r.score, r.stars);
        const rows = await Online.top(key, 10);
        if (seq !== lbSeq) return;
        lastCtx.rank = rank; box.innerHTML = head(rank) + list(rows, Math.max(r.score, (rows.find(x => x.name === Online.getName()) || {}).score || 0)); const mine = box.querySelector('li.me'); if (mine) mine.scrollIntoView({ block: 'nearest' });
        if (rank === 1) toast('🏆 #1 IN THE WORLD!', 2600);
      } catch (e) { if (seq === lbSeq) box.innerHTML = head() + '<div class="muted">Leaderboard is snowed in right now. Try again later.</div>'; console.warn(e); }
    };
    if (Online.getName()) go();
    else {
      box.innerHTML = head() + '<div class="nm"><input id="lb-name" type="text" maxlength="16" placeholder="Your name" spellcheck="false"><button class="btn small green" id="lb-go">POST SCORE</button></div><div class="muted">Letters, numbers, spaces. Shown publicly.</div>';
      const inp = $('lb-name'), btn = $('lb-go');
      const submit = () => { if (!Online.setName(inp.value)) { inp.focus(); return; } go(); };
      btn.onclick = submit; inp.onkeydown = e => { if (e.key === 'Enter') submit(); };
    }
  }

  // ---------- settings ----------
  function applySettings() {
    const s = save.settings;
    s.music = +$('set-music').value; s.sfx = +$('set-sfx').value; s.shake = $('set-shake').checked; s.aim = $('set-aim').checked; s.fx = $('set-fx').value; s.voice = $('set-voice').checked; Snd.setVoices(s.voice); s.replay = $('set-replay').checked; Replay.enabled = s.replay;
    if (Post.supported) { Post.setQuality(s.fx); Game.resize(); }
    if (typeof Scenery !== 'undefined') Scenery.setLite(!['high', 'auto'].includes(Post.supported ? s.fx : 'off'));
    Game.settings.shake = s.shake; Game.settings.aim = s.aim;
    Snd.setVolumes(s.music / 100, s.sfx / 100); persist();
    syncSettingsUI();
  }
  const FX_NOTE = { high: 'Bloom, dynamic lights, light shafts and distortion.', auto: 'Full effects, trimming resolution to hold 60 FPS.', medium: 'Lighter effects for older GPUs.', off: 'Plain rendering, fastest.' };
  function syncSettingsUI() {
    $('out-music').textContent = $('set-music').value + '%'; $('out-sfx').textContent = $('set-sfx').value + '%';
    for (const id of ['set-music', 'set-sfx']) $(id).style.setProperty('--p', $(id).value + '%');
    const v = $('set-fx').value;
    document.querySelectorAll('#seg-fx .seg-b').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.disabled = !Post.supported && b.dataset.v !== 'off'; });
    $('fx-note').textContent = Post.supported ? FX_NOTE[v] || '' : 'Your browser has no WebGL, so effects are off.';
  }
  function loadSettings() {
    const s = save.settings;
    $('set-music').value = s.music; $('set-sfx').value = s.sfx; $('set-shake').checked = s.shake; $('set-aim').checked = s.aim; $('set-fx').value = s.fx || 'high'; $('set-voice').checked = s.voice !== false; $('set-replay').checked = s.replay !== false && Replay.supported; $('set-replay').disabled = !Replay.supported; Replay.enabled = s.replay !== false;
    if (!Post.supported) { $('set-fx').value = 'off'; $('set-fx').disabled = true; }
    ['set-music', 'set-sfx', 'set-shake', 'set-aim', 'set-fx', 'set-voice', 'set-replay'].forEach(id => $(id).addEventListener('input', applySettings));
    document.querySelectorAll('#seg-fx .seg-b').forEach(b => b.addEventListener('click', e => { e.preventDefault(); $('set-fx').value = b.dataset.v; Snd.play('click', { vol: 0.5 }); applySettings(); }));
    applySettings();
  }
  function heroesList() {
    $('heroes-list').innerHTML = Object.entries(Game.HEROES).map(([k, h]) => `<div class="hero-chip"><i style="background-image:url(${Art.portrait(k, 72)})"></i><span><b>${h.name}</b><br>${h.desc}</span></div>`).join('');
  }
  function pause() {
    if (Game.state !== 'play') return; Game.pause(true);
    const L = Game.level, idx = Game.levelIdx, t = Game.mode !== 'versus' && Game.starTargets(), sc = Game.score;
    const code = L.custom ? '🛠' : L.advent ? '🎄' : (L.world + 1) + '-' + (idx % 6 + 1);
    const goal = $('goal') && $('goal').classList.contains('show') ? $('goal').innerHTML : '';
    $('pause-info').innerHTML = `<div class="pi-name"><b>${code}</b> ${esc(L.name)}</div>`
      + (t ? `<div class="pi-stars">${[0, t[0], t[1]].map((v, i) => `<span class="${i === 0 || sc >= v ? 'on' : ''}">${'★'.repeat(i + 1)} <small>${i ? v.toLocaleString() : 'clear'}</small></span>`).join('')}</div>` : '')
      + (goal ? `<div class="pi-goal">${goal}</div>` : '')
      + `<div class="pi-foes">👹 ${Game.enemiesLeft()} enemies left · score ${sc.toLocaleString()}</div>`;
    modal('pause'); Snd.duck(0.3, 9999);
  }
  function padStatus() { const n = Input.connectedCount(); $('pad-status').textContent = n ? `🎮 ${n} controller${n > 1 ? 's' : ''} connected` : '🎮 Plug in controllers for Wii-style couch play'; }

  return { introCard,
    get lastCtx() { return lastCtx; },
    act, show, modal, closeModal, hideAll, nav, buildMap, hud, updateHud, updateHeroHint, boss, toast, results, loadSettings, applySettings, heroesList, pause, padStatus, persist,
    get save() { return save; }, get top() { return top(); }, get mapMode() { return mapMode; },
    set onAction(f) { onAction = f; },
    resetSave() { save = { stars: [], best: [], unlocked: 1, seen: {}, goals: {}, settings: save.settings }; persist(); },
  };
})();
