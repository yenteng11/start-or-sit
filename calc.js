// Prop-line math for the start/sit page. Pure functions, no DOM.
// Loaded by index.html and by the Node tests.
(function (root) {
  'use strict';

  const STATS = {
    passYds: { label: 'Pass yds', short: 'pass yds', kind: 'yds' },
    passTD: { label: 'Pass TDs', short: 'pass TD', kind: 'count' },
    int: { label: 'Interceptions', short: 'INT', kind: 'count' },
    rushYds: { label: 'Rush yds', short: 'rush yds', kind: 'yds' },
    rec: { label: 'Receptions', short: 'catches', kind: 'count' },
    recYds: { label: 'Rec yds', short: 'rec yds', kind: 'yds' },
    rrYds: { label: 'Rush + rec yds', short: 'rush+rec yds', kind: 'yds' },
    atd: { label: 'Anytime TD', short: 'TD', kind: 'atd' }
  };

  // Main lines first, the rest go under "More lines".
  const ORDER = {
    QB: [['passYds', 'passTD', 'int', 'rushYds', 'atd'], ['rec', 'recYds', 'rrYds']],
    RB: [['rushYds', 'rec', 'recYds', 'atd'], ['rrYds']],
    WR: [['recYds', 'rec', 'atd'], ['rushYds', 'rrYds']],
    TE: [['recYds', 'rec', 'atd'], ['rushYds', 'rrYds']]
  };

  // Spread of single-game yards as a share of the average (coefficient of variation).
  const CV = {
    passYds: { QB: 0.28, RB: 0.9, WR: 0.9, TE: 0.9 },
    rushYds: { QB: 0.6, RB: 0.45, WR: 0.9, TE: 0.9 },
    recYds: { QB: 0.9, RB: 0.7, WR: 0.5, TE: 0.55 },
    rrYds: { QB: 0.55, RB: 0.4, WR: 0.5, TE: 0.55 }
  };

  // How strongly each stat follows the player's "good game / bad game" factor.
  const LOAD = { passYds: 0.85, passTD: 0.7, int: 0, rushYds: 0.8, rec: 0.8, recYds: 0.9, rrYds: 0.9, atd: 0.55 };

  const DEFAULTS = { ppr: 0.5, ptd: 4, pyd: 25, int: -2, te: 0, b100: 0, b300: 0, skew: true, vig: 4.8, risk: 'mean', slots: 1, mw: 0 };

  const num = v => {
    if (v === null || v === undefined) return NaN;
    const s = String(v).trim().replace(/[−–—]/g, '-');
    return s === '' ? NaN : Number(s);
  };

  // Implied probability from American (-115, +120, 100) or decimal (1.87) odds.
  function implied(v) {
    if (v === null || v === undefined) return null;
    let s = String(v).trim().replace(/[−–—]/g, '-').replace(/^\((.*)\)$/, '$1').trim();
    if (!s) return null;
    if (/^ev(en)?$/i.test(s)) return 0.5;
    if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
    const n = Number(s.replace(/^\+/, ''));
    if (!isFinite(n) || n === 0) return null;
    if (/^[+-]/.test(s) || Math.abs(n) >= 100) {
      if (Math.abs(n) < 100) return null;
      return n > 0 ? 100 / (n + 100) : -n / (-n + 100);
    }
    if (n > 1 && n < 100) return 1 / n;
    return null;
  }

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // Fair (no-vig) chance of the over / yes side.
  // Both sides: scale them to add up to 100%. One side: remove the assumed margin.
  function fair(o, u, vigPct, needOdds) {
    const po = implied(o), pu = implied(u), m = 1 + (vigPct || 0) / 100;
    let p, src;
    if (po && pu) { p = po / (po + pu); src = 'both'; }
    else if (po) { p = po / m; src = 'one'; }
    else if (pu) { p = 1 - pu / m; src = 'one'; }
    else { if (needOdds) return null; p = 0.5; src = 'line'; }
    return { p: clamp(p, 0.01, 0.99), src };
  }

  // Standard normal helpers.
  function erf(x) {
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
  function Pinv(p) { // Acklam's inverse normal
    p = clamp(p, 1e-10, 1 - 1e-10);
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q, r;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  // Poisson P(X <= k)
  function poisCdf(lam, k) {
    if (k < 0) return 0;
    let t = Math.exp(-lam), s = t;
    for (let i = 1; i <= k; i++) { t *= lam / i; s += t; }
    return Math.min(1, s);
  }

  // Poisson mean whose chance of going over line L (pushes removed) equals p.
  function fitPois(L, p) {
    if (!(L > 0)) return null;
    const f = lam => {
      const over = 1 - poisCdf(lam, Math.floor(L));
      const under = poisCdf(lam, Math.ceil(L) - 1);
      return over / (over + under);
    };
    let lo = 1e-4, hi = 80;
    for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (f(m) < p) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  // Yards: right-skewed curve (gamma, via Wilson-Hilferty) or a plain bell curve.
  function ydsFromMean(mu, cv, skew) {
    if (!(mu >= 0)) mu = 0;
    if (skew) { const k = 1 / (cv * cv); return { t: 'g', mu, a: 1 - 1 / (9 * k), b: 1 / (3 * Math.sqrt(k)), mean: mu }; }
    return { t: 'n', m: mu, sd: cv * mu, mean: mu };
  }
  function fitYds(L, p, cv, skew) {
    if (!(L > 0)) return null;
    if (!skew) {
      const sd = cv * L, m = Math.max(0, L + sd * Pinv(p));
      return { t: 'n', m, sd, mean: m };
    }
    const k = 1 / (cv * cv), a = 1 - 1 / (9 * k), b = 1 / (3 * Math.sqrt(k));
    const base = Math.max(0.25, a + b * -Pinv(p)); // the line sits at the (1-p) point of the curve
    const mu = L / (base ** 3);
    return { t: 'g', mu, a, b, mean: mu };
  }

  function draw(d, z) {
    if (d.t === 'g') { const x = d.a + d.b * z; return x > 0 ? d.mu * x * x * x : 0; }
    if (d.t === 'n') { const x = d.m + d.sd * z; return x > 0 ? x : 0; }
    // Poisson from a normal score
    const u = Phi(z); let k = 0, t = Math.exp(-d.lam), c = t;
    while (u > c && k < 60) { k++; t *= d.lam / k; c += t; }
    return k;
  }

  // Matchup multipliers per stat, from the opponent's points allowed to the position,
  // the spread (game script) and the implied team total. w = 0 (off), 0.5 (light) or 1 (full).
  function matchup(pos, c, w) {
    if (!c || !(w > 0)) return null;
    const cl = (x, a) => Math.max(-a, Math.min(a, x));
    const dvp = c.pa > 0 && c.avg > 0 ? 1 + 0.5 * (c.pa / c.avg - 1) : 1;
    const sp = isFinite(c.spread) ? cl(c.spread, 14) : 0;
    const T = isFinite(c.total) && c.total > 0 ? c.total / 2 - sp / 2 : 22;
    const fy = Math.sqrt(Math.max(5, T) / 22), ft = Math.max(5, T) / 22;
    const pass = 1 + cl(0.006 * sp, 0.08), rush = 1 - cl(0.008 * sp, 0.10);
    let f;
    if (pos === 'QB') f = { passYds: dvp * pass * fy, passTD: dvp * ft, int: 1, rushYds: Math.sqrt(dvp) * fy, atd: Math.sqrt(dvp) * ft, rec: fy, recYds: fy, rrYds: fy };
    else if (pos === 'RB') f = { rushYds: dvp * rush * fy, rec: dvp * pass, recYds: dvp * pass * fy, rrYds: dvp * fy * rush ** 0.6, atd: dvp * ft * Math.sqrt(rush), passYds: 1, passTD: 1, int: 1 };
    else f = { recYds: dvp * pass * fy, rec: dvp * pass, atd: dvp * ft, rushYds: fy, rrYds: dvp * pass * fy, passYds: 1, passTD: 1, int: 1 };
    for (const k in f) f[k] = f[k] ** w;
    return { f, dvp: dvp ** w, script: (pos === 'RB' ? rush : pass) ** w, team: T, fy: fy ** w, ft: ft ** w };
  }
  function scale(d, f) {
    if (!d || !(f > 0) || f === 1) return d;
    if (d.t === 'g') return Object.assign({}, d, { mu: d.mu * f, mean: d.mean * f });
    if (d.t === 'n') return Object.assign({}, d, { m: d.m * f, sd: d.sd * f, mean: d.mean * f });
    const lam = d.lam * f; const o = Object.assign({}, d, { lam, mean: lam });
    if ('p' in d) o.p = 1 - Math.exp(-lam);
    return o;
  }

  // Build the stat model for one player.
  function model(pl, S) {
    S = Object.assign({}, DEFAULTS, S || {});
    const pos = ORDER[pl.pos] ? pl.pos : 'WR';
    const P = pl.props || {};
    const out = {}, info = {};

    const yd = key => {
      const e = P[key]; if (!e) return null;
      const L = num(e.l); if (!(L > 0)) return null;
      const f = fair(e.o, e.u, S.vig);
      info[key] = f;
      return fitYds(L, f.p, CV[key][pos], S.skew);
    };
    const ct = key => {
      const e = P[key]; if (!e) return null;
      const L = num(e.l); if (!(L > 0)) return null;
      const f = fair(e.o, e.u, S.vig);
      info[key] = f;
      const lam = fitPois(L, f.p);
      return { t: 'p', lam, mean: lam };
    };

    out.passYds = yd('passYds');
    out.passTD = ct('passTD');
    out.int = ct('int');
    out.rec = ct('rec');
    let rush = yd('rushYds'), recy = yd('recYds');
    const rr = yd('rrYds');
    if (rr) {
      if (!rush && !recy) out.rrYds = rr;
      else if (!rush) { rush = ydsFromMean(Math.max(0, rr.mean - recy.mean), CV.rushYds[pos], S.skew); rush.derived = true; }
      else if (!recy) { recy = ydsFromMean(Math.max(0, rr.mean - rush.mean), CV.recYds[pos], S.skew); recy.derived = true; }
    }
    out.rushYds = rush; out.recYds = recy;
    const ae = P.atd;
    if (ae) {
      const f = fair(ae.o, ae.u, S.vig, true);
      if (f) { info.atd = f; const lam = -Math.log(1 - f.p); out.atd = { t: 'p', lam, mean: lam, p: f.p }; }
    }

    const w = {
      passYds: 1 / (S.pyd || 25), passTD: S.ptd, int: S.int, rushYds: 0.1, recYds: 0.1, rrYds: 0.1,
      rec: (S.ppr || 0) + (pos === 'TE' ? (S.te || 0) : 0), atd: 6
    };
    const base = Object.keys(STATS).reduce((s, k) => s + (out[k] ? out[k].mean * w[k] : 0), 0);
    const mx = pl.mx ? matchup(pos, pl.mx, S.mw) : null;
    if (mx) for (const k of Object.keys(STATS)) if (out[k]) out[k] = scale(out[k], mx.f[k]);
    const comps = [];
    for (const k of Object.keys(STATS)) if (out[k]) comps.push({ key: k, d: out[k], w: w[k], load: LOAD[k] });
    const mean = comps.reduce((s, c) => s + c.d.mean * c.w, 0);
    return { pos, comps, stats: out, info, w, mean, base, mx };
  }

  // Seeded random numbers so results don't jump around between edits.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let spare = null;
    return () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let x = 0, y = 0; while (x === 0) x = u(); y = u();
      const r = Math.sqrt(-2 * Math.log(x)), th = 2 * Math.PI * y;
      spare = r * Math.sin(th); return r * Math.cos(th);
    };
  }
  function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function simulate(m, S, seed, N) {
    S = Object.assign({}, DEFAULTS, S || {});
    const g = rng(seed), out = new Float64Array(N), cs = m.comps, n = cs.length;
    const sq = cs.map(c => Math.sqrt(1 - c.load * c.load));
    const iRush = cs.findIndex(c => c.key === 'rushYds'), iRec = cs.findIndex(c => c.key === 'recYds'), iPass = cs.findIndex(c => c.key === 'passYds');
    const v = new Float64Array(n);
    for (let i = 0; i < N; i++) {
      const z0 = g(); let tot = 0;
      for (let j = 0; j < n; j++) { const c = cs[j]; const x = draw(c.d, c.load * z0 + sq[j] * g()); v[j] = x; tot += x * c.w; }
      if (S.b100) { if (iRush >= 0 && v[iRush] >= 100) tot += S.b100; if (iRec >= 0 && v[iRec] >= 100) tot += S.b100; }
      if (S.b300 && iPass >= 0 && v[iPass] >= 300) tot += S.b300;
      out[i] = tot;
    }
    return out;
  }

  function q(sorted, p) { const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }

  // Full comparison: projections, floors, ceilings, how often each is a top-N play.
  function compare(players, S, N) {
    S = Object.assign({}, DEFAULTS, S || {});
    N = N || 8000;
    const rows = [];
    for (const p of players) {
      const m = model(p, S);
      if (!m.comps.length) continue;
      const sims = simulate(m, S, hash(p.id || p.name), N);
      const s = Float64Array.from(sims).sort();
      let mean = 0; for (const x of sims) mean += x; mean /= N;
      rows.push({ p, m, sims, mean, p5: q(s, 0.05), p20: q(s, 0.2), p50: q(s, 0.5), p80: q(s, 0.8), p95: q(s, 0.95) });
    }
    const key = S.risk === 'floor' ? 'p20' : S.risk === 'ceil' ? 'p80' : 'mean';
    rows.sort((a, b) => b[key] - a[key]);
    const slots = Math.max(1, Math.min(S.slots || 1, rows.length));
    rows.forEach(r => { r.top = 0; });
    const n = rows.length;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < n; j++) {
        let better = 0; const x = rows[j].sims[i];
        for (let k = 0; k < n; k++) if (k !== j && (rows[k].sims[i] > x || (rows[k].sims[i] === x && k < j))) better++;
        if (better < slots) rows[j].top++;
      }
    }
    rows.forEach((r, i) => { r.top /= N; r.start = i < slots; });
    let h2h = null;
    if (n > slots) {
      const a = rows[slots - 1], b = rows[slots];
      let w = 0, t = 0; for (let i = 0; i < N; i++) { if (a.sims[i] > b.sims[i]) w++; else if (a.sims[i] === b.sims[i]) t++; }
      h2h = { a, b, p: (w + t / 2) / N };
    }
    return { rows, key, slots, h2h, N };
  }

  // ---------- Paste parser ----------
  const TEAMS = 'cardinals falcons ravens bills panthers bears bengals browns cowboys broncos lions packers texans colts jaguars chiefs raiders chargers rams dolphins vikings patriots saints giants jets eagles steelers 49ers niners seahawks buccaneers bucs titans commanders'.split(' ');
  const STOP = new Set('over under yes no player players props prop total totals alt alternate odds line lines more less show same game parlay touchdown touchdowns yards yds points quarter half sunday monday thursday saturday friday popular milestones scorer scorers first last anytime receiving rushing passing receptions interceptions pick picks bet bets boost boosts market markets team stats live today tomorrow week view all hide sgp featured sportsbook bonus bonuses promo code claim offer offers premium unlock projection consensus sign account app daily expert analysis latest historical type book books'.split(' '));
  const MARKETS = [
    ['skip', /first\s*(td|touchdown)|last\s*(td|touchdown)|\b\d+\+(?=\s|$)|two\s*or\s*more|longest|attempts?|completions?|\balt(ernate)?\b|milestones?|fantasy\s*points|kicking|field\s*goals?|tackles|sacks|pass(ing)?\s*(\+|&|and)\s*rush/i],
    ['rrYds', /rush(ing)?\s*(\+|&|and)\s*rec(eiving)?\s*(y(ar)?ds)?|rush\s*\/\s*rec|rec(eiving)?\s*(\+|&|and)\s*rush(ing)?\s*(y(ar)?ds)?/i],
    ['passYds', /pass(ing)?\s*y(ar)?ds/i],
    ['passTD', /pass(ing)?\s*(td|touchdown)s?/i],
    ['int', /(pass(ing)?\s*)?interceptions?(\s*thrown)?|\bints?\b/i],
    ['rushYds', /rush(ing)?\s*y(ar)?ds/i],
    ['recYds', /rec(eiving)?\s*y(ar)?ds/i],
    ['rec', /(total\s*)?receptions?|\bcatches\b|\brecs\b/i],
    ['atd', /any\s*time\s*(td|touchdown)s?(\s*scorers?)?|to\s*score\s*(a\s*)?(td|touchdown)|\banytime\b|(td|touchdown)\s*scorers?|^\s*(player\s*)?(touchdowns?|tds?)(?=\s|$)/i]
  ];
  const ODDS_RE = /^([+-]\d{3,5}|ev(en)?)$/i;
  const isOdds = t => ODDS_RE.test(t) || (/^\d{1,2}\.\d{1,3}$/.test(t) && !/^\d+\.5$/.test(t) && Number(t) > 1);
  const NAME_PART = /^([A-Z][A-Za-z.'’-]*|Jr\.?|Sr\.?|II|III|IV|V)$/;

  function cleanName(s) {
    return s.replace(/[|•·,:;()\[\]{}"]/g, ' ').replace(/\s+-+\s*/g, ' ').replace(/^-+|-+$/g, '').replace(/\s+/g, ' ').trim();
  }
  function looksLikeName(s) {
    const w = s.split(' ');
    if (w.length < 2 || w.length > 4) return false;
    if (!w.every(x => NAME_PART.test(x))) return false;
    if (w.some(x => STOP.has(x.toLowerCase().replace(/[.'’]/g, '')) || TEAMS.includes(x.toLowerCase()))) return false;
    if (!/[a-z]/.test(s)) return false; // all caps headers like "NFL PROPS"
    return true;
  }
  const normName = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  function inferPos(props) {
    if (props.passYds || props.passTD || props.int) return 'QB';
    const r = props.rushYds && num(props.rushYds.l), c = props.recYds && num(props.recYds.l);
    if (r > 0 && (!(c > 0) || r >= c)) return 'RB';
    return 'WR';
  }

  function parse(text) {
    const lines = String(text || '').replace(/[−–—]/g, '-').replace(/\u00a0/g, ' ').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const found = new Map();
    let player = null, market = null, pending = null, lastLine = null, count = 0, hist = false, tab = null;
    const entry = (k) => { player.props[k] = player.props[k] || {}; return player.props[k]; };
    const setPlayer = name => {
      const key = normName(name);
      if (!found.has(key)) found.set(key, { name, props: {} });
      player = found.get(key); pending = null; lastLine = null;
    };
    const sideRe = /(?<![A-Za-z'’])(over|under|yes|no|o|u)(?=[\s\d:(]|$)\s*:?\s*(\d+(?:\.\d+)?)?\s*\(?\s*([+-]\d{3,5}|\d{1,2}\.\d{2,3}|even|ev)?\s*\)?/gi;

    for (const raw of lines) {
      // A props page heading such as "Josh Allen Player Props & Odds" starts a new player.
      const hm = raw.match(/^(.+?)\s+player\s+props?\b/i);
      if (hm) { const nm0 = cleanName(hm[1]); if (looksLikeName(nm0)) { setPlayer(nm0); market = null; hist = false; tab = null; continue; } }
      if (/^\s*historical\b/i.test(raw)) { hist = true; tab = null; pending = null; continue; }
      if (hist) continue;
      if (/^\s*(consensus|bet type|line|val)\b/i.test(raw) && !/\d/.test(raw.replace(/\b(o|u)\b/gi, ''))) { continue; }
      let s = ' ' + raw + ' ';
      const isMatchup = /@|\bvs\b|\bat\b/i.test(raw);
      // Market keyword
      let mk = null;
      for (const [k, re] of MARKETS) { if (re.test(s)) { mk = k; s = s.replace(re, ' '); break; } }
      if (mk) { market = mk; pending = null; lastLine = null; tab = null; }
      // Sides (over/under/yes/no)
      const sides = [];
      s = s.replace(sideRe, (m0, side, line, odds) => { sides.push({ side: side.toLowerCase(), line, odds }); return ' '; });
      // Remaining tokens: odds, bare numbers, and maybe a name
      const toks = s.trim().split(/\s+/).filter(Boolean);
      const words = [], nums = [];
      for (const t of toks) {
        const tt = t.replace(/^\(|\)$/g, '');
        if (isOdds(tt) || /^\d+(\.\d+)?$/.test(tt)) nums.push(tt); else words.push(t);
      }
      const nm = cleanName(words.join(' '));
      if (!isMatchup && nm && looksLikeName(nm)) setPlayer(nm);
      if (!player || !market || market === 'skip') continue;

      for (const sd of sides) {
        if (market === 'atd') {
          if (sd.side !== 'yes' && sd.side !== 'no' && sd.side !== 'over' && sd.side !== 'under') continue;
          const e = entry('atd'); const odds = sd.odds || sd.line;
          const k = (sd.side === 'yes' || sd.side === 'over') ? 'o' : 'u';
          if (odds) { e[k] = odds; count++; } else pending = { e, k, needLine: false };
          continue;
        }
        const e = entry(market);
        const k = (sd.side === 'over' || sd.side === 'o' || sd.side === 'yes') ? 'o' : 'u';
        let line = sd.line;
        if (!line && lastLine) line = lastLine;
        if (line) { e.l = line; lastLine = line; }
        if (sd.odds) { e[k] = sd.odds; count++; pending = null; }
        else pending = { e, k, needLine: !line };
      }
      if (sides.length) continue;
      // Table rows: "Receiving Yards  64.5  -115  -110", or the same cells one per line.
      const lineLike = t => /^\d+(\.\d+)?$/.test(t) && !isOdds(t);
      if (mk && market !== 'skip') {
        if (nums.length >= 2 && lineLike(nums[0]) && isOdds(nums[1])) {
          const e = entry(market);
          if (market !== 'atd') e.l = nums[0];
          e.o = nums[1]; count++;
          if (nums[2] && isOdds(nums[2])) { e.u = nums[2]; count++; } else if (market !== 'atd') delete e.u;
          continue;
        }
        if (!nums.length) { tab = { k: market, step: 0 }; continue; }
      }
      if (tab && !mk) {
        let used = false;
        for (const t of nums) {
          if (!tab.e) tab.e = entry(tab.k);
          if (tab.step === 0 && lineLike(t)) { if (market !== 'atd') tab.e.l = t; tab.step = 1; used = true; continue; }
          if (tab.step === 1 && isOdds(t)) { tab.e.o = t; count++; tab.step = 2; used = true; continue; }
          if (tab.step === 2 && isOdds(t)) { tab.e.u = t; count++; tab = null; used = true; break; }
          tab = null; break;
        }
        if (used || (tab && !nums.length && !nm)) continue;
        tab = null;
      }
      for (const t of nums) {
        if (pending && pending.needLine && /^\d+(\.\d+)?$/.test(t) && !/^\d{1,2}\.\d{2,3}$/.test(t)) { pending.e.l = t; lastLine = t; pending.needLine = false; continue; }
        if (pending && !pending.needLine && t === pending.e.l) continue;
        if (isOdds(t) && pending) { pending.e[pending.k] = t; count++; pending = null; continue; }
        if (market === 'atd' && isOdds(t)) { entry('atd').o = t; count++; continue; }
        if (!pending && /^\d+\.5$/.test(t)) { lastLine = t; }
      }
    }
    for (const p of found.values()) for (const k of Object.keys(p.props)) { const e = p.props[k]; if (!e.l && !e.o && !e.u) delete p.props[k]; }
    const players = [...found.values()].filter(p => Object.keys(p.props).length);
    players.forEach(p => { p.pos = inferPos(p.props); });
    return { players, count };
  }

  root.Calc = { STATS, ORDER, CV, DEFAULTS, matchup, implied, fair, fitPois, fitYds, ydsFromMean, model, simulate, compare, parse, normName, inferPos, Phi, Pinv, poisCdf, hash };
})(typeof window !== 'undefined' ? window : globalThis);
