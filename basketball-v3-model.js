/* RICHYPRO IA — Basketball v3 candidate B: regularized offense/defense
 * Pure deterministic model. No database, provider, or network access.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RichyBasketballV3Model = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const base = () => (typeof module !== 'undefined' && module.exports)
    ? require('./basketball-v3-benchmarks.js')
    : globalThis.RichyBasketballV3Benchmarks;

  function predict(target, rows, options) {
    const benchmark = base();
    if (!benchmark || !target || !Number.isFinite(Date.parse(target.kickoff_at || ''))) {
      return { ready: false, reason: 'Cible ou dépendance invalide.' };
    }
    const opts = options || {};
    const minLeagueGames = Number.isInteger(opts.minLeagueGames) ? Math.max(1, opts.minLeagueGames) : 5;
    const minTeamGames = Number.isInteger(opts.minTeamGames) ? Math.max(1, opts.minTeamGames) : 2;
    const lambda = Number.isFinite(opts.lambda) ? Math.max(0, opts.lambda) : 5;
    const history = benchmark.historyFor(target, benchmark.clean(rows));
    if (history.length < minLeagueGames) {
      return { ready: false, reason: 'Historique de compétition insuffisant.', historyCount: history.length };
    }
    const leagueHome = history.reduce((s, g) => s + g.home_score, 0) / history.length;
    const leagueAway = history.reduce((s, g) => s + g.away_score, 0) / history.length;
    const leagueOverall = (leagueHome + leagueAway) / 2;
    const stats = id => {
      let games = 0, scored = 0, conceded = 0;
      for (const g of history) {
        if (String(g.home_team_id) === String(id)) {
          games++; scored += g.home_score; conceded += g.away_score;
        } else if (String(g.away_team_id) === String(id)) {
          games++; scored += g.away_score; conceded += g.home_score;
        }
      }
      return { games, scored: games ? scored / games : null, conceded: games ? conceded / games : null };
    };
    const home = stats(target.home_team_id), away = stats(target.away_team_id);
    if (home.games < minTeamGames || away.games < minTeamGames || !(leagueOverall > 0)) {
      return { ready: false, reason: 'Historique équipe insuffisant.', historyCount: history.length,
        homeGames: home.games, awayGames: away.games };
    }
    const shrink = (value, n) => 1 + (value - 1) * (n / (n + lambda));
    const homeAttack = shrink(home.scored / leagueOverall, home.games);
    const homeDefenseWeakness = shrink(home.conceded / leagueOverall, home.games);
    const awayAttack = shrink(away.scored / leagueOverall, away.games);
    const awayDefenseWeakness = shrink(away.conceded / leagueOverall, away.games);
    const expectedHome = leagueHome * homeAttack * awayDefenseWeakness;
    const expectedAway = leagueAway * awayAttack * homeDefenseWeakness;
    if (![expectedHome, expectedAway].every(Number.isFinite)) {
      return { ready: false, reason: 'Projection numérique invalide.' };
    }
    return { ready: true, model: 'v3-regularized-offense-defense', expectedHome, expectedAway,
      margin: expectedHome - expectedAway, total: expectedHome + expectedAway,
      historyCount: history.length, homeGames: home.games, awayGames: away.games,
      regularizationLambda: lambda, probability: null };
  }
  return Object.freeze({ predict });
});
