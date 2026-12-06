// Boot, main loop and game flow.
(() => {
  const cv = document.getElementById('game');
  const c = cv.getContext('2d');
  Post.init(cv);
  Game.init(cv);
  let phase = 'loading', last = performance.now(), titleT = 0;
  const $ = id => document.getElementById(id);
  const WORLD_SCENES = { 0: 'intro', 6: 'w2', 12: 'w3', 18: 'w4' };

  const tips = ['Wrapping presents…', 'Polishing jingle bells…', 'Untangling fairy lights…', 'Feeding the reindeer…', 'Waxing the slingshot…'];
  let ti = 0; const tipInt = setInterval(() => { $('load-text').textContent = tips[++ti % tips.length]; }, 700);

  Promise.all([Phys.init(), Assets.loadAll(Snd.ctx, p => { $('load-fill').style.width = Math.round(p * 100) + '%'; })]).then(() => {
    clearInterval(tipInt);
    Art.clearCache();
    UI.loadSettings(); UI.heroesList();
    BG.setWorld('village', 3000);
    phase = 'press'; UI.show('press');
  });

  function startLevel(idx, mode) {
    UI.hideAll();
    const scene = WORLD_SCENES[idx];
    const go = () => { phase = 'game'; Game.load(idx, mode); };
    if (scene && mode === 'story' && !UI.save.seen[scene]) {
      UI.save.seen[scene] = true; UI.persist();
      phase = 'cutscene'; Game.stop(); Cutscene.play(scene, go);
    } else go();
  }
  function toAdvent() { Game.stop(); phase = 'menu'; BG.setWorld('village', 3000); Snd.music('title'); Meta.buildAdvent(); UI.show('advent'); }
  function lastReward() { const L = Levels.list[Game.levelIdx], d = L && L.advent; if (!d) return null; const [cat, id] = Meta.REWARDS[d - 1]; return Meta.item(cat, id); }
  function toMap(mode) { Game.stop(); phase = 'menu'; BG.setWorld('village', 3000); Snd.music('title'); UI.buildMap(mode || UI.mapMode); }

  Game.onEnd = r => { setTimeout(() => UI.results(r), 300); };

  UI.onAction = (a, el) => {
    switch (a) {
      case 'play': toMap('story'); break;
      case 'advent': toAdvent(); break;
      case 'advent-day': startLevel(Meta.ADV0 + el.day - 1, 'story'); break;
      case 'wardrobe': Meta.buildWardrobe(); UI.modal('wardrobe'); break;
      case 'trophies': Meta.buildTrophies(); UI.modal('trophies'); break;
      case 'present': { const rw = lastReward(); if (rw) Meta.showPresent(rw); document.getElementById('btn-present').style.display = 'none'; } break;
      case 'open-present': Meta.openPresent(); break;
      case 'equip-present': Meta.equipPending(); UI.closeModal(); break;
      case 'coop': toMap('coop'); UI.toast('Co-op: two slingshots, fire together! P2 uses pad 2 or W/A/S/D + F', 3800); break;
      case 'versus': toMap('versus'); UI.toast('Versus: take turns on the same fort, highest score wins!', 3800); break;
      case 'howto': UI.modal('howto'); break;
      case 'settings': UI.modal('settings'); break;
      case 'credits': UI.modal('credits'); break;
      case 'close': UI.closeModal(); UI.applySettings(); break;
      case 'back': UI.show('title'); Meta.badge(); phase = 'menu'; break;
      case 'level': startLevel(el.idx, UI.mapMode); break;
      case 'pause': UI.pause(); break;
      case 'resume': UI.closeModal(); Game.pause(false); Snd.duck(1, 0); break;
      case 'restart': UI.hideAll(); Game.pause(false); Snd.duck(1, 0); Game.restart(); break;
      case 'quit': Snd.duck(1, 0); if (Game.levelIdx >= Meta.ADV0) toAdvent(); else toMap(); break;
      case 'next': {
        if (Game.levelIdx >= Meta.ADV0) { toAdvent(); break; }
        const n = Game.levelIdx + 1;
        if (n >= 24) { UI.hideAll(); Game.stop(); phase = 'cutscene'; Cutscene.play('end', () => { phase = 'menu'; Snd.music('title'); UI.show('title'); }); }
        else startLevel(n, Game.mode);
        break;
      }
      case 'fullscreen': document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); break;
      case 'reset-save': if (confirmReset()) { UI.resetSave(); UI.toast('Progress reset'); } break;
    }
  };
  let resetArm = 0;
  function confirmReset() { if (performance.now() - resetArm < 3000) return true; resetArm = performance.now(); UI.toast('Press RESET again to confirm'); return false; }

  function pressStart() { if (phase !== 'press') return; Snd.resume(); Snd.play('jingle', { vol: 0.8 }); Snd.music('title'); phase = 'menu'; UI.show('title'); Meta.badge(); UI.padStatus(); }
  $('press').addEventListener('pointerdown', pressStart);

  // ---------- loop ----------
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    Input.pollPads();
    if (window.__BOT) { requestAnimationFrame(frame); return; }
    if (phase === 'press' && (Input.keyPressed('Space') || Input.keyPressed('Enter') || [0, 1, 2, 3].some(i => Input.padPressed(i, 'A') || Input.padPressed(i, 'START')))) pressStart();
    const W = innerWidth, H = innerHeight, dpr = Game.dpr;
    if (phase === 'cutscene' && Cutscene.active) {
      Cutscene.update(dt);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      Cutscene.draw(c, W, H);
    } else if (phase === 'game' && Game.level) {
      Game.update(dt); Game.render();
      if (Game.state !== 'play') UI.nav(dt);
    } else {
      // animated menu background: the living world behind the menus
      titleT += dt; BG.update(dt); FX.update(dt);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const t = Assets.img.title;
      if (t && (phase === 'press' || UI.top === 'title')) {
        const s = Math.max(W / t.width, H / t.height) * (1.08 + Math.sin(titleT * 0.12) * 0.02);
        c.drawImage(t, (W - t.width * s) / 2 + Math.sin(titleT * 0.08) * 12, (H - t.height * s) / 2, t.width * s, t.height * s);
        BG.drawOverlay(c, W, H);
      } else { BG.drawFar(c, W, H, { x: 1500 + Math.sin(titleT * 0.1) * 400, y: 600, zoom: 0.5, levelW: 3000 }); BG.drawOverlay(c, W, H); }
      // menu mascots hopping along the bottom
      if (phase === 'menu' && UI.top === 'title') {
        const cast = ['santa', 'elf', 'reindeer', 'gingerbread', 'snowman', 'penguin', 'nutcracker', 'ornament', 'candycane'];
        cast.forEach((k, i) => {
          const x = W * (0.08 + i * 0.105), hop = Math.abs(Math.sin(titleT * 3 + i * 0.8)) * 22, r = Math.min(W, H) * 0.045;
          Art.draw(c, k, x, H - r - 12 - hop, r, { t: titleT, pose: Math.sin(titleT * 0.6 + i * 1.7) > 0.8 ? 'cheer' : Math.sin(titleT * 0.9 + i * 2.3) > 0.97 ? 'blink' : 'idle', look: { x: Math.sin(titleT + i), y: 0 }, blink: Math.sin(titleT * 0.8 + i * 2) > 0.97 ? 1 : 0, squash: { x: 1 + (hop < 3 ? 0.1 : -0.03), y: 1 - (hop < 3 ? 0.1 : -0.05) } });
        });
      }
      FX.drawScreen(c, W, H);
      if (phase === 'menu') UI.nav(dt);
      if (phase === 'menu' && Math.random() < dt * 0.3) UI.padStatus();
    }
    Post.setGrade(phase === 'game' && Game.level ? Levels.worlds[Game.level.world].id : phase === 'cutscene' ? BG.world : 'menu');
    Post.render(dt);
    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('gamepadconnected', e => { UI.toast(`🎮 Controller ${e.gamepad.index + 1} connected!`); Snd.play('jingle', { vol: 0.5 }); UI.padStatus && UI.padStatus(); });
  // expose for testing
  window.__MS = { Game, startLevel, toMap, get phase() { return phase; } };
})();
