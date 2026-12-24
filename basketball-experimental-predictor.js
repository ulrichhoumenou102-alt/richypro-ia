/* RICHYPRO IA — Basketball experimental match predictor
 * Read-only directional forecast from the existing score-history engine.
 * Not a calibrated betting selector; never creates opportunities or coupons.
 */
(function (root, factory) {
  const predictor = factory(
    typeof module !== 'undefined' && module.exports ? require('./basketball-engine.js') : root.RichyBasketballEngine
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = predictor;
  root.RichyBasketballExperimentalPredictor = predictor;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (engine) {
  'use strict';

  const ALLOWED_LEAGUES = Object.freeze([1, 6, 13, 14]);
  const TERMINAL_STATUSES = new Set([
    'finished', 'complete', 'completed', 'ft', 'aet', 'after_extra_time',
    'cancelled', 'postponed', 'abandoned', 'live', 'in_play', 'halftime'
  ]);
  const NEUTRAL_MARGIN_POINTS = 3;

  const timestamp = value => {
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : null;
  };
  const gameKey = match => match?.provider_game_id != null
    ? String(match.provider_league_id) + ':' + String(match.provider_game_id)
    : [match?.provider_league_id, match?.season, match?.kickoff_at, match?.home_team_id, match?.away_team_id].join(':');

  function predict(match, history, options) {
    const opts = options || {};
    const nowMs = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
    const league = Number(match?.provider_league_id);
    const kickoff = timestamp(match?.kickoff_at);
    const status = String(match?.status || '').toLowerCase().trim();
    const reject = (reasonCode, details) => Object.freeze({ ready: false, reasonCode, ...(details || {}) });

    if (!ALLOWED_LEAGUES.includes(league)) return reject('competition_not_allowed');
    if (kickoff === null) return reject('invalid_kickoff');
    if (kickoff <= nowMs) return reject('match_not_future');
    if (TERMINAL_STATUSES.has(status)) return reject('match_not_future', { status });
    if (match?.home_team_id == null || match?.away_team_id == null ||
        String(match.home_team_id) === String(match.away_team_id)) return reject('invalid_teams');
    if (!engine) return reject('engine_unavailable');

    const projection = engine.project(match, history, { minGames: opts.minGames });
    if (!projection.ready) return reject('insufficient_history', {
      homeGames: projection.homeGames, awayGames: projection.awayGames,
      historyCount: projection.historyCount, detail: projection.reason
    });

    const margin = Number(projection.margin);
    const outcome = Math.abs(margin) < NEUTRAL_MARGIN_POINTS
      ? 'uncertain' : margin > 0 ? 'home_win' : 'away_win';
    return Object.freeze({
      ready: true,
      key: gameKey(match) + ':experimental-forecast',
      provider_game_id: match.provider_game_id ?? null,
      provider_league_id: league,
      kickoff_at: match.kickoff_at,
      outcome,
      selection_label: outcome === 'home_win' ? 'Victoire domicile'
        : outcome === 'away_win' ? 'Victoire extérieur' : 'Match trop incertain',
      expectedHome: projection.expectedHome,
      expectedAway: projection.expectedAway,
      total: projection.total,
      margin,
      neutralMarginPoints: NEUTRAL_MARGIN_POINTS,
      homeGames: projection.homeGames,
      awayGames: projection.awayGames,
      historyCount: projection.historyCount,
      dataReliability: projection.reliability,
      probability: null,
      model: projection.model,
      methodology: 'Pronostic expérimental fondé sur les scores antérieurs ; marge inférieure à 3 points classée incertaine.'
    });
  }

  function predictMany(matches, history, options) {
    const seen = new Set(), results = [];
    for (const match of Array.isArray(matches) ? matches : []) {
      const key = gameKey(match);
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(predict(match, history, options));
    }
    return results;
  }

  return Object.freeze({
    version: 'richy-basketball-experimental-predictor-v1',
    allowedLeagues: ALLOWED_LEAGUES,
    neutralMarginPoints: NEUTRAL_MARGIN_POINTS,
    predict,
    predictMany
  });
});
