// Asset manifest + loader. Every asset is optional: if a file is missing, the game falls back to
// code-drawn art (art.js) or synthesized audio (audio.js), so the game always runs.
const Assets = (() => {
  const IMG = {
    // heroes
    santa: 'heroes/santa.png', elf: 'heroes/elf.png', reindeer: 'heroes/reindeer.png',
    gingerbread: 'heroes/gingerbread.png', snowman: 'heroes/snowman.png', penguin: 'heroes/penguin.png',
    nutcracker: 'heroes/nutcracker.png', ornament: 'heroes/ornament.png', candycane: 'heroes/candycane.png',
    // enemies
    imp: 'enemies/imp.png', golem: 'enemies/golem.png', coal: 'enemies/coal.png', jack: 'enemies/jack.png',
    yeti: 'enemies/yeti.png', yetiboss: 'enemies/yetiboss.png', krampus: 'enemies/krampus.png', toyking: 'enemies/toyking.png', frostgiant: 'enemies/frostgiant.png',
    // textures & props
    tex_ice: 'tex/ice.png', tex_ginger: 'tex/ginger.png', tex_candy: 'tex/candy.png', tex_stone: 'tex/stone.png', 
    gift_red: 'props/gift_red.png', gift_green: 'props/gift_green.png', gift_blue: 'props/gift_blue.png',
    firework: 'props/firework.png', slingshot: 'props/slingshot.png',
    krampus_sleigh: 'props/krampus_sleigh.webp', imp_balloon: 'props/imp_balloon.webp', escape_portal: 'props/escape_portal.webp',
    // backgrounds
    bg_village: 'bg/village.jpg', bg_workshop: 'bg/workshop.jpg', bg_forest: 'bg/forest.jpg', bg_square: 'bg/square.jpg',
    title: 'bg/title.jpg',
    // cutscene panels
    cs_intro1: 'cs/intro1.jpg', cs_intro2: 'cs/intro2.jpg', cs_intro3: 'cs/intro3.jpg',
    cs_w2: 'cs/w2.jpg', cs_w3: 'cs/w3.jpg', cs_w4: 'cs/w4.jpg', cs_end: 'cs/end.jpg',
  };
  const AUD = {
    // music
    m_title: 'music/title.mp3', m_village: 'music/village.mp3', m_workshop: 'music/workshop.mp3',
    m_forest: 'music/forest.mp3', m_square: 'music/square.mp3', m_boss: 'music/boss.mp3',
    m_win: 'music/win.mp3', m_lose: 'music/lose.mp3', m_cutscene: 'music/cutscene.mp3',
    m_krampus: 'music/krampus.mp3', m_urgency: 'music/urgency.mp3', m_advent: 'music/advent.mp3', m_editor: 'music/editor.mp3',
    m_village2: 'music/village2.mp3', m_workshop2: 'music/workshop2.mp3', m_forest2: 'music/forest2.mp3', m_square2: 'music/square2.mp3',
    // sfx
    s_stretch: 'sfx/stretch.mp3', s_launch: 'sfx/launch.mp3', s_whoosh: 'sfx/whoosh.mp3',
    s_ice: 'sfx/ice_break.mp3', s_wood: 'sfx/wood_break.mp3', s_candy: 'sfx/candy_hit.mp3',
    s_thud: 'sfx/thud.mp3', s_pop: 'sfx/enemy_pop.mp3', s_gift: 'sfx/gift_pop.mp3',
    s_boom: 'sfx/explosion.mp3', s_jingle: 'sfx/jingle.mp3', s_star: 'sfx/star.mp3',
    s_combo: 'sfx/combo.mp3', s_ability: 'sfx/ability.mp3', s_freeze: 'sfx/freeze.mp3',
    s_hoho: 'sfx/hoho.mp3', s_laugh: 'sfx/imp_laugh.mp3', s_roar: 'sfx/boss_roar.mp3',
    s_click: 'sfx/click.mp3', s_cheer: 'sfx/cheer.mp3', s_sleigh: 'sfx/sleigh.mp3',
    // character voices
    s_v_candycane: 'voice/v_candycane.mp3', s_v_combo1: 'voice/v_combo1.mp3', s_v_combo2: 'voice/v_combo2.mp3', s_v_elf: 'voice/v_elf.mp3', s_v_frostgiant_intro: 'voice/v_frostgiant_intro.mp3', s_v_gingerbread: 'voice/v_gingerbread.mp3', s_v_imp_hurt: 'voice/v_imp_hurt.mp3', s_v_imp_laugh: 'voice/v_imp_laugh.mp3', s_v_krampus_defeat: 'voice/v_krampus_defeat.mp3', s_v_krampus_hurt: 'voice/v_krampus_hurt.mp3', s_v_krampus_intro: 'voice/v_krampus_intro.mp3', s_v_lose: 'voice/v_lose.mp3', s_v_nutcracker: 'voice/v_nutcracker.mp3', s_v_ornament: 'voice/v_ornament.mp3', s_v_penguin: 'voice/v_penguin.mp3', s_v_reindeer: 'voice/v_reindeer.mp3', s_v_santa: 'voice/v_santa.mp3', s_v_snowman: 'voice/v_snowman.mp3', s_v_stars3: 'voice/v_stars3.mp3', s_v_toyking_intro: 'voice/v_toyking_intro.mp3', s_v_win: 'voice/v_win.mp3', s_v_yetiboss_intro: 'voice/v_yetiboss_intro.mp3',
    // full spoken theatrical cutscene lines
    s_v_cs_intro1: 'voice/v_cs_intro1.mp3', s_v_cs_intro2: 'voice/v_cs_intro2.mp3', s_v_cs_intro3: 'voice/v_cs_intro3.mp3', s_v_cs_intro4: 'voice/v_cs_intro4.mp3',
    s_v_cs_w2_1: 'voice/v_cs_w2_1.mp3', s_v_cs_w2_2: 'voice/v_cs_w2_2.mp3', s_v_cs_w2_3: 'voice/v_cs_w2_3.mp3',
    s_v_cs_w3_1: 'voice/v_cs_w3_1.mp3', s_v_cs_w3_2: 'voice/v_cs_w3_2.mp3', s_v_cs_w3_3: 'voice/v_cs_w3_3.mp3',
    s_v_cs_w4_1: 'voice/v_cs_w4_1.mp3', s_v_cs_w4_2: 'voice/v_cs_w4_2.mp3',
    s_v_cs_end1: 'voice/v_cs_end1.mp3', s_v_cs_end2: 'voice/v_cs_end2.mp3',
    // hero launch & special ability voice variations
    s_v_santa_2: 'voice/v_santa_2.mp3', s_v_santa_slam: 'voice/v_santa_slam.mp3',
    s_v_elf_2: 'voice/v_elf_2.mp3', s_v_elf_split: 'voice/v_elf_split.mp3',
    s_v_reindeer_2: 'voice/v_reindeer_2.mp3', s_v_reindeer_dash: 'voice/v_reindeer_dash.mp3',
    s_v_gingerbread_2: 'voice/v_gingerbread_2.mp3', s_v_gingerbread_burst: 'voice/v_gingerbread_burst.mp3',
    s_v_nutcracker_2: 'voice/v_nutcracker_2.mp3', s_v_nutcracker_chomp: 'voice/v_nutcracker_chomp.mp3',
    s_v_ornament_2: 'voice/v_ornament_2.mp3',
    s_v_snowman_2: 'voice/v_snowman_2.mp3', s_v_snowman_freeze: 'voice/v_snowman_freeze.mp3',
    s_v_penguin_2: 'voice/v_penguin_2.mp3',
    s_v_candycane_2: 'voice/v_candycane_2.mp3', s_v_candycane_hook: 'voice/v_candycane_hook.mp3',
    // raiders, boss hurt & portal escape voice lines
    s_v_krampus_raid: 'voice/v_krampus_raid.mp3', s_v_krampus_winged: 'voice/v_krampus_winged.mp3', s_v_krampus_portal: 'voice/v_krampus_portal.mp3',
    s_v_imp_raid: 'voice/v_imp_raid.mp3', s_v_imp_foiled: 'voice/v_imp_foiled.mp3', s_v_imp_getaway: 'voice/v_imp_getaway.mp3',
    s_v_toyking_hurt: 'voice/v_toyking_hurt.mp3', s_v_toyking_portal: 'voice/v_toyking_portal.mp3',
    s_v_frostgiant_hurt: 'voice/v_frostgiant_hurt.mp3', s_v_frostgiant_portal: 'voice/v_frostgiant_portal.mp3',
    s_v_yetiboss_hurt: 'voice/v_yetiboss_hurt.mp3', s_v_yetiboss_portal: 'voice/v_yetiboss_portal.mp3',
    s_v_raid_foiled: 'voice/v_raid_foiled.mp3', s_v_boss_escaped: 'voice/v_boss_escaped.mp3',
  };
  const img = {}, audioBuf = {};
  let total = 0, done = 0;

  function loadImg(key, path) {
    return new Promise(res => {
      const im = new Image();
      // decode during the loading screen so the first frame of each world does not stall decoding big backdrops
      im.onload = () => { img[key] = im; (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(res); };
      im.onerror = () => res();
      im.src = 'assets/img/' + path;
    });
  }
  async function loadAudio(ctx, key, path) {
    try {
      const r = await fetch('assets/audio/' + path);
      if (!r.ok) return;
      const ab = await r.arrayBuffer();
      audioBuf[key] = await ctx.decodeAudioData(ab);
    } catch (e) { /* optional */ }
  }
  let animMeta = {};
  async function loadAll(ctx, onProgress) {
    try { const r = await fetch('assets/img/anim/meta.json'); if (r.ok) animMeta = await r.json(); } catch (e) { }
    for (const [k, m] of Object.entries(animMeta)) for (const pose of m.poses) IMG['anim_' + k + '_' + pose] = 'anim/' + k + '_' + pose + '.webp';
    if (typeof Scenery !== 'undefined') { await Scenery.init(); Object.assign(IMG, Scenery.imgList()); }
    const jobs = [];
    const tick = () => { done++; onProgress && onProgress(done / total); };
    for (const [k, p] of Object.entries(IMG)) jobs.push(loadImg(k, p).then(tick));
    for (const [k, p] of Object.entries(AUD)) jobs.push(loadAudio(ctx, k, p).then(tick));
    total = jobs.length;
    await Promise.all(jobs);
  }
  return { img, audioBuf, loadAll, IMG, AUD, get animMeta() { return animMeta; } };
})();
