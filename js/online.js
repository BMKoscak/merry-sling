// Global leaderboard client (Supabase REST). Silent no-op when js/config.js is left empty or the network fails.
const Online = (() => {
  const CFG = window.MS_ONLINE || {};
  const on = !!(CFG.url && CFG.key);
  const base = on ? CFG.url.replace(/\/+$/, '') + '/rest/v1' : '';
  const H = on ? { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json' } : {};
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  function pid() {
    let p = ls('merrysling_pid');
    if (!p || !/^[0-9a-f-]{36}$/.test(p)) { p = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => { const r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3 | 8)).toString(16); }); ls('merrysling_pid', p); }
    return p;
  }
  const cleanName = s => String(s || '').replace(/[^A-Za-z0-9 _.!-]/g, '').trim().slice(0, 16);
  const getName = () => cleanName(ls('merrysling_name'));
  const setName = n => { n = cleanName(n); if (n) ls('merrysling_name', n); return n; };
  async function req(path, opt = {}, ms = 6000) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(base + path, { ...opt, headers: H, signal: ac.signal }); if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 120)); return r.json(); }
    finally { clearTimeout(t); }
  }
  // leaderboard key for the level being played (null = not ranked: versus, co-op, editor tests, unknown)
  function key(idx, level, mode) {
    if (mode !== 'story' || !level) return null;
    if (level.custom) return typeof Editor !== 'undefined' ? Editor.leaderboardKey(level) : null;
    if (level.advent) return 'a2026-' + level.advent;
    if (idx < 24) return 's' + (idx + 1);
    return null;
  }
  async function submit(k, score, stars) {
    const name = getName(); if (!on || !k || !name) return null;
    return req('/rpc/submit_score', { method: 'POST', body: JSON.stringify({ p_level: k, p_pid: pid(), p_name: name, p_score: Math.round(score), p_stars: stars | 0 }) });
  }
  async function top(k, n = 10) {
    if (!on || !k) return [];
    return req(`/scores?select=name,score,stars&level=eq.${encodeURIComponent(k)}&order=score.desc,updated_at.asc&limit=${n}`);
  }
  return { get on() { return on; }, key, submit, top, getName, setName, cleanName };
})();
