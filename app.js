// Page logic: name search, read-only player cards, the call, scoring, saving.
// Lines always come from players.js and games from data.js. Only names and settings are saved.
{
  const C = window.Calc, D = window.NFLDATA;
  const B = window.NFLPLAYERS || { list: [], week: '', asOf: '', source: '' };
  const $ = id => document.getElementById(id);
  const KEY = 'startsit.props.v1';
  const N = 8000;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d);
  const pct = x => Math.round(x * 100) + '%';
  const sgn = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '±') + fmt(Math.abs(x), d);
  const minus = s => String(s || '').replace('-', '−');
  const uid = () => Math.random().toString(36).slice(2, 10);
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const scoringName = p => p === 1 ? 'PPR' : p === 0.5 ? 'half PPR' : 'non-PPR';

  // ---------- this week's lines ----------
  const IDX = B.list.map((p, i) => ({ p, i, n: C.normName(p.name), parts: p.name.toLowerCase().split(/[\s-]+/).map(C.normName).filter(Boolean) }));
  const BY = new Map(IDX.map(e => [e.n, e.p]));
  // "jamarr" finds Ja'Marr Chase, "chase" too, and "ja ch" by the start of each word.
  function search(q) {
    const toks = String(q).toLowerCase().split(/\s+/).map(C.normName).filter(Boolean);
    if (!toks.length) return [];
    const qn = toks.join(''), hits = [];
    for (const e of IDX) {
      let sc;
      if (e.n.startsWith(qn)) sc = 0;
      else if (toks.every(t => e.parts.some(x => x.startsWith(t)))) sc = 1;
      else if (qn.length >= 3 && e.n.includes(qn)) sc = 2;
      else continue;
      hits.push([sc, e.i, e.p]);
    }
    hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return hits.slice(0, 6).map(h => h[2]);
  }
  // A listed player: this week's lines and game, or just a name when there are none.
  function build(name) {
    const b = BY.get(C.normName(name)), p = { id: C.normName(name) || uid(), name: b ? b.name : name, pos: 'WR', props: {} };
    if (!b) return p;
    p.pos = b.pos; p.team = b.team; p.props = b.props; p.est = b.est || [];
    const g = D.game(b.team);
    if (g) {
      const i = D.POSI[p.pos] ?? 2;
      Object.assign(p, { opp: g.opp, home: g.home, spread: g.spread, total: g.total });
      p.mx = { pa: D.PA[g.opp] ? D.PA[g.opp][i] : 0, avg: D.avg[i], spread: g.spread, total: g.total };
    }
    return p;
  }
  const POS = ['QB', 'RB', 'WR', 'TE', 'FLEX'];
  const EXAMPLES = ["Ja'Marr Chase", 'Amon-Ra St. Brown', 'Bijan Robinson'];
  const examples = () => EXAMPLES.filter(n => BY.has(C.normName(n))).map(n => build(n));

  let state = { players: [], set: Object.assign({}, C.DEFAULTS), sample: false, view: 'call', pos: 'RB' };
  let lastRemoved = null;

  // ---------- saving ----------
  const pack = () => ({ v: 2, players: state.players.map(p => ({ id: p.id, name: p.name })), set: state.set, sample: state.sample, view: state.view, pos: state.pos });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) { } }
  function loadSaved() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.players)) return s; } catch (e) { }
    return null;
  }
  function restore(s) {
    const seen = new Set(), players = [];
    for (const p of s.players) {
      const n = p && typeof p === 'object' ? String(p.name || '').trim() : '';
      if (!n || seen.has(C.normName(n))) continue;
      seen.add(C.normName(n)); players.push(build(n));
    }
    return { players, set: Object.assign({}, C.DEFAULTS, s.set || {}, s.v === 2 ? {} : { mw: 0 }), sample: !!s.sample, view: ['rank', 'set'].includes(s.view) ? s.view : 'call', pos: POS.includes(s.pos) ? s.pos : 'RB' };
  }

  // ---------- tabs ----------
  function show(v) {
    state.view = v;
    $('v-call').hidden = v !== 'call'; $('v-rank').hidden = v !== 'rank'; $('v-set').hidden = v !== 'set';
    if (v === 'rank') renderRank();
    for (const b of document.querySelectorAll('nav button')) {
      if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    save();
  }
  document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(b.dataset.v); scrollTo(0, 0); } });

  // ---------- scoring ----------
  function readSettings() {
    const S = state.set, r = document.querySelector('input[name=ppr]:checked');
    if (r) S.ppr = Number(r.value);
    S.risk = $('risk').value; S.slots = Number($('slots').value) || 1; S.mw = Number($('mw').value);
    S.ptd = Number($('ptd').value); S.pyd = Number($('pyd').value); S.int = Number($('int').value); S.te = Number($('te').value);
    S.b100 = Math.max(0, Number($('b100').value) || 0); S.b300 = Math.max(0, Number($('b300').value) || 0);
    S.skew = $('skew').value === '1';
    const v = Number($('vig').value); S.vig = isFinite(v) && $('vig').value !== '' ? Math.min(20, Math.max(0, v)) : C.DEFAULTS.vig;
  }
  function writeSettings() {
    const S = state.set;
    $({ 1: 'ppr1', 0.5: 'ppr05', 0: 'ppr0' }[S.ppr] || 'ppr05').checked = true;
    $('risk').value = S.risk || 'mean'; $('slots').value = String(S.slots || 1); $('mw').value = String(S.mw ?? 0);
    $('ptd').value = String(S.ptd); $('pyd').value = String(S.pyd); $('int').value = String(S.int); $('te').value = String(S.te);
    $('b100').value = S.b100 ? String(S.b100) : ''; $('b300').value = S.b300 ? String(S.b300) : '';
    $('skew').value = S.skew ? '1' : '0'; $('vig').value = String(S.vig);
  }

  // ---------- cards ----------
  // Matchup colors: t5 great, t4 good, t3 neutral, t2 poor, t1 bad.
  const rankTier = r => r >= 27 ? 't5' : r >= 21 ? 't4' : r >= 13 ? 't3' : r >= 7 ? 't2' : 't1';
  function ptsTier(m) { // share of the projection the matchup adds or takes away
    const x = m.base ? (m.mean - m.base) / Math.abs(m.base) : 0;
    return x >= 0.07 ? 't5' : x >= 0.02 ? 't4' : x > -0.02 ? 't3' : x > -0.07 ? 't2' : 't1';
  }
  function gameHTML(p) {
    if (!p.opp) return `${p.pos} · ${esc(p.team)}`;
    const r = D.rank[p.pos] && D.rank[p.pos][p.opp], sp = p.spread;
    const opp = `${p.home ? 'vs' : '@'} ${esc(p.opp)}` + (r ? ` (${ord(r)} vs ${p.pos})` : '');
    return `${p.pos} · ${esc(p.team)} ${r ? `<i class="${rankTier(r)}">${opp}</i>` : opp} · ${sp > 0 ? `+${sp} dog` : sp < 0 ? `${minus(sp)} fav` : 'pick’em'} · O/U&nbsp;${p.total}`;
  }
  const NAMES = { passYds: 'Pass yds', passTD: 'Pass TD', int: 'INT', rushYds: 'Rush yds', recYds: 'Rec yds', rec: 'Catches' };
  function linesHTML(p) {
    const out = [];
    for (const k of C.ORDER[p.pos][0]) {
      const e = p.props[k]; if (!e) continue;
      if (k === 'atd') {
        const est = (p.est || []).includes('atd'), f = C.fair(e.o, e.u, state.set.vig, true);
        if (f) out.push(`<div><dt>Anytime TD</dt><dd class="num">${est ? pct(f.p) : minus(e.o)}</dd><dd><small>${est ? 'estimated' : pct(f.p) + ' chance'}</small></dd></div>`);
      } else out.push(`<div><dt>${NAMES[k]}</dt><dd class="num">${esc(e.l)}</dd><dd><small>o ${esc(minus(e.o))}  u ${esc(minus(e.u))}</small></dd></div>`);
    }
    return `<dl class="lines">${out.join('')}</dl>`;
  }
  // Main lines a projection can't do without.
  function missing(p) {
    const need = p.pos === 'QB' ? ['passYds', 'passTD'] : p.pos === 'RB' ? ['rushYds'] : state.set.ppr ? ['recYds', 'rec'] : ['recYds'];
    return need.filter(k => !p.props[k]).map(k => NAMES[k].replace(/^[PRC](?!B)/, c => c.toLowerCase()));
  }
  const missHTML = p => { const m = missing(p); return m.length ? `<span><i class="t2">No ${m.join(' or ')} line yet, so this is too low</i></span>` : ''; };
  // What the matchup is worth. Shown for information; only added to the projection if the boost is on.
  function mxHTML(r) {
    if (!r.p.mx) return '';
    const m = state.set.mw ? r.m : C.model(r.p, Object.assign({}, state.set, { mw: 0.5 }));
    return `Matchup <b class="${ptsTier(m)}">${sgn(m.mean - m.base)}</b>`;
  }
  const del = p => `<button type="button" class="del" data-del="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">×</button>`;

  function render() {
    const S = state.set, res = C.compare(state.players, S, N), rows = res.rows;
    const none = state.players.filter(p => !rows.some(r => r.p === p));
    const verdict = $('verdict'), whyt = $('whyt'), conf = $('conf');
    conf.hidden = true;
    $('foot').hidden = $('clear').hidden = !state.players.length;
    const label = res.key === 'p20' ? 'bust' : res.key === 'p80' ? 'boom' : 'projection';
    const starters = rows.filter(r => r.start), many = rows.length > 1;

    if (!rows.length) {
      verdict.textContent = 'Who are you deciding between?';
      whyt.textContent = "Type a name above and this week's lines fill in by themselves.";
    } else if (!many) {
      verdict.innerHTML = `${esc(rows[0].p.name)}: <em>${fmt(rows[0].mean)}</em>`;
      whyt.textContent = 'Add another player to get a start or sit call.';
    } else if (!res.h2h) {
      verdict.innerHTML = `Start <em>all ${rows.length}</em>`;
      whyt.textContent = `You have ${res.slots} spots and ${rows.length} players with lines.`;
    } else {
      const names = starters.map(r => esc(r.p.name)), { a, b, p } = res.h2h;
      verdict.innerHTML = 'Start <em>' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0]) + '</em>';
      const diff = Number(fmt(a[res.key])) - Number(fmt(b[res.key])), on = res.key === 'mean' ? '' : ` on ${label}`;
      whyt.textContent = `${diff ? sgn(diff) + ' pts' + on + ' over ' : 'Even' + on + ' with '}${b.p.name}${S.slots > 1 ? ' (next best)' : ''}, and ${a.p.name} wins ${pct(p)} of simulated games.` + (res.key !== 'mean' && p < 0.5 ? ` ${b.p.name} projects higher.` : '');
      const c = p >= 0.65 ? ['Clear call', 'hi'] : p >= 0.56 ? ['Lean', 'mid'] : ['Coin flip', 'lo'];
      conf.textContent = c[0]; conf.className = 'conf ' + c[1]; conf.hidden = false;
    }
    if (state.sample && rows.length) whyt.textContent += ' These are examples, and your first player replaces them.';

    const max = rows.length ? Math.max(15, ...rows.map(r => r.p80)) * 1.08 : 1, at = x => Math.max(0, Math.min(100, x / max * 100));
    $('rows').innerHTML = rows.map(r => {
      const p = r.p;
      return `<li class="row${r.start && many ? ' start' : ''}"><div>
        <div class="top"><div class="nm">${many ? `<span class="tag">${r.start ? 'Start' : 'Bench'}</span>` : ''}<b>${esc(p.name)}</b><p>${gameHTML(p)}</p></div>
          <div class="pts"><b class="num">${fmt(r.mean)}</b><span>projected</span></div>${del(p)}</div>
        <div class="field"><i class="bd" style="left:${at(r.p20)}%;width:${Math.max(1, at(r.p80) - at(r.p20))}%"></i><i class="mk" style="left:${at(r.mean)}%"></i></div>
        <div class="sub"><span>Bust <b>${fmt(r.p20)}</b></span><span>Boom <b>${fmt(r.p80)}</b></span>${p.mx ? `<span>${mxHTML(r)}</span>` : ''}${many ? `<span>${res.slots > 1 ? 'Top ' + res.slots : 'Best play'} <b>${pct(r.top)}</b></span>` : ''}${missHTML(p)}</div>
      </div>${linesHTML(p)}</li>`;
    }).join('') + none.map(p => `<li class="row none"><div class="top"><div class="nm"><b>${esc(p.name)}</b><p><i class="t2">No ${esc(B.week)} lines. May be out, on a bye or not posted yet.</i></p></div><span></span>${del(p)}</div></li>`).join('');

    save();
  }

  // ---------- rankings ----------
  let cache = new Map(), cacheKey = '', all = null;
  function project(p) { // same simulation as the call, so the numbers match
    const k = JSON.stringify(Object.assign({}, state.set, { slots: 0, risk: 0 }));
    if (k !== cacheKey) { cache = new Map(); cacheKey = k; }
    if (!cache.has(p.id)) {
      const r = C.compare([p], state.set, N).rows[0];
      cache.set(p.id, r ? { p, m: r.m, mean: r.mean, p20: r.p20, p80: r.p80 } : null);
    }
    return cache.get(p.id);
  }
  function renderRank() {
    const S = state.set, key = S.risk === 'floor' ? 'p20' : S.risk === 'ceil' ? 'p80' : 'mean';
    all = all || B.list.map(b => build(b.name));
    const pool = all.filter(p => state.pos === 'FLEX' ? p.pos !== 'QB' : p.pos === state.pos);
    const rs = pool.map(project).filter(Boolean).sort((a, b) => b[key] - a[key]);
    const full = rs.filter(r => !missing(r.p).length), part = rs.filter(r => missing(r.p).length);
    const listed = new Set(state.sample ? [] : state.players.map(p => p.id));
    $('rtitle').textContent = `${B.week} ${state.pos === 'FLEX' ? 'flex' : state.pos} rankings`;
    $('rnote').textContent = `${scoringName(S.ppr).replace(/^h/, 'H')}, ranked by ${key === 'p20' ? 'bust' : key === 'p80' ? 'boom' : 'projection'}. Lines read ${B.asOf}.`;
    $('pos').innerHTML = POS.map(x => `<button type="button" data-pos="${x}" aria-pressed="${x === state.pos}">${x === 'FLEX' ? 'Flex' : x}</button>`).join('');
    const li = (r, n) => `<li><span class="n num">${n}</span><div class="nm"><b>${esc(r.p.name)}</b><p>${gameHTML(r.p)}</p></div>
      <div class="mxc">${mxHTML(r)}</div>
      <div class="pts"><b class="num">${fmt(r[key])}</b><span>${key === 'mean' ? `${fmt(r.p20)} to ${fmt(r.p80)}` : fmt(r.mean) + ' projected'}</span></div>
      <button type="button" class="plus" data-add="${esc(r.p.id)}" ${listed.has(r.p.id) ? `disabled aria-label="${esc(r.p.name)} is in Start/sit">✓` : `aria-label="Add ${esc(r.p.name)} to Start/sit">+`}</button></li>`;
    $('rlist').innerHTML = full.map((r, i) => li(r, i + 1)).join('')
      + (part.length ? '<li class="gap">Not ranked: a main line is missing, so these projections are too low.</li>' + part.map(r => li(r, '–')).join('') : '')
      || '<li class="gap">No lines posted for this position yet.</li>';
  }
  $('pos').addEventListener('click', e => { const b = e.target.closest('[data-pos]'); if (b) { state.pos = b.dataset.pos; renderRank(); save(); } });
  $('rlist').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) { add(BY.get(b.dataset.add)); renderRank(); } });

  // ---------- add, remove, undo ----------
  function add(b) {
    const before = { players: state.players.slice(), sample: state.sample };
    if (state.sample) { state.players = []; state.sample = false; }
    if (state.players.some(p => C.normName(p.name) === C.normName(b.name))) { toast(`${b.name} is already here`, null); return; }
    state.players.push(build(b.name));
    render(); toast(`Added ${b.name}`, before);
  }
  $('rows').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    const p = state.players.find(x => x.id === b.dataset.del); if (!p) return;
    const before = { players: state.players.slice(), sample: state.sample };
    state.players = state.players.filter(x => x !== p);
    render(); toast(`Removed ${p.name}`, before);
  });
  $('clear').addEventListener('click', () => {
    const before = { players: state.players.slice(), sample: state.sample };
    state.players = []; state.sample = false; render(); toast('Cleared all players', before); $('q').focus();
  });
  $('undo').addEventListener('click', () => {
    if (lastRemoved) Object.assign(state, lastRemoved);
    lastRemoved = null; $('toast').hidden = true; render(); if (state.view === 'rank') renderRank();
  });
  let tt = 0;
  function toast(msg, before) {
    lastRemoved = before; $('tmsg').textContent = msg; $('undo').hidden = !before; $('toast').hidden = false;
    clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 5000);
  }
  for (const id of ['ppr1', 'ppr05', 'ppr0', 'risk', 'slots', 'mw', 'ptd', 'pyd', 'int', 'te', 'skew'])
    $(id).addEventListener('change', () => { readSettings(); render(); });
  for (const id of ['b100', 'b300', 'vig']) $(id).addEventListener('input', () => { readSettings(); render(); });

  // ---------- name search ----------
  {
    const input = $('q'), box = $('qres');
    let hits = [], act = -1;
    const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); act = -1; };
    const draw = () => {
      const q = input.value.trim(); if (!q) { close(); return; }
      hits = search(q);
      box.innerHTML = hits.map((b, i) => {
        const g = D.game(b.team), on = !state.sample && state.players.some(p => C.normName(p.name) === C.normName(b.name));
        return `<button type="button" role="option" data-i="${i}" aria-selected="${i === act}"><b>${esc(b.name)}</b><span>${b.pos} · ${esc(b.team)}${g ? ` ${g.home ? 'vs' : '@'} ${esc(g.opp)}` : ''}${on ? ' · already added' : ''}</span></button>`;
      }).join('') || `<p>No ${esc(B.week)} lines for “${esc(q)}”. The player may be out or not posted yet.</p>`;
      box.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    const choose = i => { const b = hits[i]; if (!b) return; input.value = ''; close(); add(b); };
    input.addEventListener('input', () => { act = -1; draw(); });
    input.addEventListener('focus', draw);
    input.addEventListener('blur', () => setTimeout(close, 150));
    input.addEventListener('keydown', e => {
      if (box.hidden) return;
      const n = hits.length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); act = (act + 1) % n; draw(); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); act = (act - 1 + n) % n; draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (n) choose(Math.max(0, act)); }
      else if (e.key === 'Escape') close();
    });
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('click', e => { const t = e.target.closest('button'); if (t) choose(Number(t.dataset.i)); });
  }

  // ---------- start ----------
  function start(d) {
    const s = d && Array.isArray(d.players) ? d : loadSaved();
    state = s ? restore(s) : { players: examples(), set: Object.assign({}, C.DEFAULTS), sample: true, view: 'call', pos: 'RB' };
    $('fresh').textContent = `${B.week} lines from ${B.source}, read ${B.asOf}`;
    $('dataline').textContent = `Player lines (${B.week}, read ${B.asOf}): best over and under prices across sportsbooks from ${B.source}, ${B.list.length} players. Where the best over and under sit on different lines, they're averaged into one fair line. TD chances marked estimated come from the player's yards. Matchup data (${D.label}, read ${D.asOf}): spreads and totals from ScoresAndOdds; points allowed per game from StatPro (full PPR).`;
    writeSettings(); show(state.view); render();
    window.claude?.hot?.snapshot?.(pack);
  }
  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
