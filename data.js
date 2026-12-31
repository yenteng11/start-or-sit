// Week 17 snapshot (2026 season), read on Dec 30, 2026.
// Spreads and game totals: ScoresAndOdds NFL page (current lines at the time).
// Points allowed: StatPro defense vs position, full PPR, 2026 season to date, per game.
(function (root) {
  'use strict';
  const TEAMS = {
    ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns',
    DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers', HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs',
    LAC: 'Chargers', LAR: 'Rams', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants',
    NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans', WAS: 'Commanders'
  };
  // [away, home, away team's spread, game total]
  const GAMES = [
    ['BAL', 'CIN', 10.5, 51.5], ['WAS', 'JAX', 6.5, 43.5], ['KC', 'LAC', -7.5, 43.5], ['LAR', 'TB', -3.5, 40.5],
    ['MIN', 'NYJ', -4.5, 37.5], ['PIT', 'TEN', -2.5, 37.5], ['NYG', 'DAL', 3.5, 53.5], ['BUF', 'MIA', -17.5, 43.5],
    ['IND', 'CLE', 4.5, 40.5], ['NO', 'ATL', -3, 44.5], ['SEA', 'CAR', -3.5, 45.5], ['LV', 'ARI', -6, 46.5],
    ['DET', 'CHI', 5.5, 49.5], ['PHI', 'SF', 16.5, 40.5], ['DEN', 'NE', -2.5, 38.5], ['HOU', 'GB', 3.5, 41.5]
  ];
  // Full-PPR points allowed per game: [QB, RB, WR, TE]
  const PA = {
    ARI: [19.5, 24.3, 31.9, 16.9], ATL: [17.2, 26.2, 34.0, 12.1], BAL: [18.0, 19.3, 33.1, 14.9], BUF: [16.6, 22.9, 34.1, 11.8],
    CAR: [16.2, 26.2, 35.2, 11.5], CHI: [17.0, 20.6, 33.4, 10.2], CIN: [17.4, 20.3, 31.4, 15.5], CLE: [13.8, 20.5, 29.9, 13.2],
    DAL: [19.3, 27.7, 35.9, 12.4], DEN: [17.4, 22.5, 26.7, 16.3], DET: [19.3, 20.6, 33.7, 19.1], GB: [13.5, 25.5, 32.0, 9.7],
    HOU: [14.5, 21.7, 29.5, 10.2], IND: [17.4, 23.0, 31.0, 13.2], JAX: [14.8, 15.7, 35.1, 10.7], KC: [11.0, 18.6, 22.1, 15.6],
    LV: [19.3, 24.6, 35.1, 14.9], LAC: [16.0, 26.4, 32.6, 11.8], LAR: [14.3, 18.3, 26.8, 9.7], MIA: [17.4, 25.2, 30.0, 13.0],
    MIN: [9.9, 19.8, 25.5, 10.4], NE: [15.7, 22.8, 35.3, 10.7], NO: [15.9, 27.8, 28.0, 14.1], NYG: [18.1, 21.5, 31.6, 12.4],
    NYJ: [16.3, 22.1, 27.4, 13.1], PHI: [19.0, 22.0, 36.9, 10.0], PIT: [11.7, 21.7, 30.2, 9.7], SF: [15.7, 18.4, 32.7, 14.0],
    SEA: [11.2, 18.3, 22.8, 11.7], TB: [12.8, 19.1, 30.2, 15.0], TEN: [20.0, 22.8, 38.8, 13.6], WAS: [18.0, 20.2, 33.8, 17.7]
  };
  const POSI = { QB: 0, RB: 1, WR: 2, TE: 3 };
  const avg = [0, 1, 2, 3].map(i => Object.values(PA).reduce((s, r) => s + r[i], 0) / 32);
  // Rank 32 = gives up the most points to that position (softest matchup), 1 = gives up the fewest.
  const rank = {};
  for (const [pos, i] of Object.entries(POSI)) {
    const order = Object.keys(PA).sort((a, b) => PA[a][i] - PA[b][i]);
    rank[pos] = {}; order.forEach((t, k) => { rank[pos][t] = k + 1; });
  }
  function game(team) {
    for (const [a, h, s, t] of GAMES) {
      if (a === team) return { opp: h, home: false, spread: s, total: t };
      if (h === team) return { opp: a, home: true, spread: -s, total: t };
    }
    return null;
  }
  root.NFLDATA = { label: 'Week 17', asOf: 'Dec 30', TEAMS, GAMES, PA, POSI, avg, rank, game };
})(typeof window !== 'undefined' ? window : globalThis);
