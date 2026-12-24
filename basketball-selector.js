/* RICHYPRO IA — Basketball classic-opportunity selector
 * Pure, read-only selector. No provider calls or writes.
 * Version 1: match winner only; statistical/player markets are deliberately excluded.
 */
(function (root, factory) {
  const selector = factory(
    typeof module !== 'undefined' && module.exports ? require('./basketball-engine.js') : root.RichyBasketballEngine
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = selector;
  root.RichyBasketballSelector = selector;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (engine) {
  'use strict';

  const ALLOWED_LEAGUES = Object.freeze([1, 6, 13, 14]);
  const TERMINAL_STATUSES = new Set(['finished', 'complete', 'completed', 'ft', 'aet', 'after_extra_time', 'cancelled', 'postponed', 'abandoned']);

  const timestamp = value => {
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : null;
  };
  const gameKey = match => match?.provider_game_id != null
    ? String(match.provider_league_id) + ':' + String(match.provider_game_id)
    : [match?.provider_league_id, match?.season, match?.kickoff_at, match?.home_team_id, match?.away_team_id].join(':');

  function evaluateClassicOpportunity(match, history, options) {
    const opts = options || {};
    const now = Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
    const league = Number(match?.provider_league_id);
    const kickoff = timestamp(match?.kickoff_at);
    const status = String(match?.status || '').toLowerCase().trim();
    const reject = (reasonCode, details) => Object.freeze({
      eligible: false, reasonCode, ...(details || {})
    });

    if (!ALLOWED_LEAGUES.includes(league)) return reject('competition_not_allowed');
    if (kickoff === null) return reject('invalid_kickoff');
    if (kickoff <= now) return reject('match_not_future');
    if (TERMINAL_STATUSES.has(status)) return reject('terminal_status', { status });
    if (match?.home_team_id == null || match?.away_team_id == null ||
        String(match.home_team_id) === String(match.away_team_id)) return reject('invalid_teams');

    const projection = engine.project(match, history, { minGames: opts.minGames });
    if (!projection.ready) return reject('insufficient_history', {
      homeGames: projection.homeGames, awayGames: projection.awayGames,
      historyCount: projection.historyCount, detail: projection.reason
    });
    if (projection.reliability !== 'modérée') return reject('reliability_below_threshold', {
      reliability: projection.reliability,
      homeGames: projection.homeGames, awayGames: projection.awayGames,
      historyCount: projection.historyCount
    });
    if (!Number.isFinite(projection.margin) || Math.abs(projection.margin) < 0.001) {
      return reject('no_directional_edge');
    }

    const homeWins = projection.margin > 0;
    const opportunity = Object.freeze({
      key: gameKey(match) + ':match-winner',
      provider_game_id: match.provider_game_id ?? null,
      provider_league_id: league,
      kickoff_at: match.kickoff_at,
      market_code: 'match_winner',
      market_label: 'Vainqueur du match',
      selection_code: homeWins ? 'home_win' : 'away_win',
      selection_label: homeWins ? 'Victoire domicile' : 'Victoire extérieur',
      projected_margin: Number(projection.margin.toFixed(2)),
      reliability: projection.reliability,
      reliability_basis: 'Échantillon historique modéré ; ce niveau ne représente pas une probabilité de réussite.',
      probability: null,
      source_model: projection.model
    });
    return Object.freeze({ eligible: true, reasonCode: 'retained', opportunity });
  }

  function selectClassicOpportunity(match, history, options) {
    const result = evaluateClassicOpportunity(match, history, options);
    return result.eligible ? result.opportunity : null;
  }

  function selectClassicOpportunities(matches, history, options) {
    const seen = new Set();
    const selected = [];
    for (const match of Array.isArray(matches) ? matches : []) {
      const key = gameKey(match);
      if (seen.has(key)) continue;
      seen.add(key);
      const opportunity = selectClassicOpportunity(match, history, options);
      if (opportunity) selected.push(opportunity);
    }
    return selected.sort((a, b) => timestamp(a.kickoff_at) - timestamp(b.kickoff_at));
  }

  return Object.freeze({
    version: 'richy-basketball-classic-selector-v1',
    allowedLeagues: ALLOWED_LEAGUES,
    evaluateClassicOpportunity,
    selectClassicOpportunity,
    selectClassicOpportunities
  });
});
