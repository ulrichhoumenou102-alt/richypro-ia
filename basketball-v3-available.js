/* RICHYPRO IA — Basketball v3 available-data predictor.
 * Uses team history when both teams have at least two prior games;
 * otherwise falls back to the competition scoring baseline.
 * Estimates only: no calibrated probabilities or betting confidence.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RichyBasketballV3Available = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const getBench = () => typeof module !== 'undefined' && module.exports
    ? require('./basketball-v3-benchmarks.js')
    : globalThis.RichyBasketballV3Benchmarks;

  function predict(target, rows, options) {
    const bench = getBench();
    if (!bench || !target || ![1, 6, 13, 14].includes(Number(target.provider_league_id))) {
      return { ready: false, reason: 'Compétition ou cible non prise en charge.' };
    }
    const opts = options || {};
    const minLeagueGames = Number.isInteger(opts.minLeagueGames) ? Math.max(3, opts.minLeagueGames) : 3;
    const minTeamGames = Number.isInteger(opts.minTeamGames) ? Math.max(2, opts.minTeamGames) : 2;
    const edgeThreshold = Number.isFinite(opts.edgeThreshold) ? Math.max(0, opts.edgeThreshold) : 5;
    const clean = bench.clean(rows);
    const history = bench.historyFor(target, clean);
    if (history.length < minLeagueGames) {
      return { ready: false, reason: 'Même la base de compétition est insuffisante.', historyCount: history.length };
    }
    const team = bench.predictTeamHistorical(target, clean, { minTeamGames });
    const league = bench.predictLeagueMean(target, clean, { minLeagueGames });
    const selected = team.ready ? team : league;
    const source = team.ready ? 'team_history' : 'competition_baseline';
    const margin = selected.expectedHome - selected.expectedAway;
    const signal = source === 'team_history'
      ? (margin >= edgeThreshold ? 'tendance_domicile' :
        margin <= -edgeThreshold ? 'tendance_exterieur' : 'aucun_ecart_net')
      : 'aucune_tendance_individuelle';
    return {
      ready: true,
      model: 'v3-available-data-fallback',
      source,
      expectedHome: Math.round(selected.expectedHome * 10) / 10,
      expectedAway: Math.round(selected.expectedAway * 10) / 10,
      margin: Math.round(margin * 10) / 10,
      total: Math.round(selected.total * 10) / 10,
      signal,
      edgeThreshold,
      historyCount: history.length,
      homeGames: team.homeGames || 0,
      awayGames: team.awayGames || 0,
      coverage: source === 'team_history' ? 'faible' : 'très_faible',
      probability: null,
      eligibleForCoupon: false,
      warning: 'Estimation expérimentale non calibrée ; ne constitue pas une probabilité ni une recommandation de pari.'
    };
  }
  return Object.freeze({ predict });
});
