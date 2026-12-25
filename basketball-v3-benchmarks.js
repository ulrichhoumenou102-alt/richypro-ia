/* RICHYPRO IA — Basketball v3 benchmark baselines
 * Pure, deterministic and read-only. No provider or database access.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RichyBasketballV3Benchmarks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ALLOWED = Object.freeze([1, 6, 13, 14]);
  const FINISHED = new Set(['finished', 'complete', 'completed', 'ft', 'aet', 'after_extra_time']);
  const ms = value => {
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : null;
  };
  const number = value => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const key = row => row.provider_game_id != null
    ? String(row.provider_league_id) + ':' + String(row.provider_game_id)
    : [row.provider_league_id, row.season, row.kickoff_at, row.home_team_id, row.away_team_id].join(':');

  function clean(rows) {
    const seen = new Set(), result = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const league = Number(row?.provider_league_id);
      const kickoff = ms(row?.kickoff_at);
      const home = number(row?.home_score), away = number(row?.away_score);
      if (!ALLOWED.includes(league) || !FINISHED.has(String(row?.status || '').toLowerCase().trim()) ||
          kickoff === null || home === null || away === null ||
          row?.home_team_id == null || row?.away_team_id == null ||
          String(row.home_team_id) === String(row.away_team_id)) continue;
      const rowKey = key(row);
      if (seen.has(rowKey)) continue;
      seen.add(rowKey);
      result.push({ ...row, provider_league_id: league, home_score: home, away_score: away, _kickoff: kickoff });
    }
    return result.sort((a, b) => a._kickoff - b._kickoff || key(a).localeCompare(key(b)));
  }

  function historyFor(target, games) {
    const cutoff = ms(target?.kickoff_at);
    if (cutoff === null) return [];
    return games.filter(game => game.provider_league_id === Number(target.provider_league_id) &&
      game._kickoff < cutoff && key(game) !== key(target));
  }

  function mean(values) {
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function teamStats(history, teamId) {
    const scored = [], conceded = [];
    for (const game of history) {
      if (String(game.home_team_id) === String(teamId)) {
        scored.push(game.home_score); conceded.push(game.away_score);
      } else if (String(game.away_team_id) === String(teamId)) {
        scored.push(game.away_score); conceded.push(game.home_score);
      }
    }
    return { games: scored.length, scored: mean(scored), conceded: mean(conceded) };
  }

  function predictLeagueMean(target, rows, options) {
    const opts = options || {};
    const minLeagueGames = Number.isInteger(opts.minLeagueGames) ? Math.max(1, opts.minLeagueGames) : 5;
    const history = historyFor(target, clean(rows));
    if (history.length < minLeagueGames) return { ready: false, reason: 'Historique de compétition insuffisant.', historyCount: history.length };
    const expectedHome = mean(history.map(game => game.home_score));
    const expectedAway = mean(history.map(game => game.away_score));
    return { ready: true, model: 'v3-league-mean-baseline', expectedHome, expectedAway,
      margin: expectedHome - expectedAway, total: expectedHome + expectedAway, historyCount: history.length };
  }

  function predictTeamHistorical(target, rows, options) {
    const opts = options || {};
    const minTeamGames = Number.isInteger(opts.minTeamGames) ? Math.max(1, opts.minTeamGames) : 2;
    const history = historyFor(target, clean(rows));
    const home = teamStats(history, target.home_team_id);
    const away = teamStats(history, target.away_team_id);
    if (home.games < minTeamGames || away.games < minTeamGames) {
      return { ready: false, reason: 'Historique équipe insuffisant.', homeGames: home.games, awayGames: away.games, historyCount: history.length };
    }
    const expectedHome = (home.scored + away.conceded) / 2;
    const expectedAway = (away.scored + home.conceded) / 2;
    return { ready: true, model: 'v3-team-history-baseline', expectedHome, expectedAway,
      margin: expectedHome - expectedAway, total: expectedHome + expectedAway,
      homeGames: home.games, awayGames: away.games, historyCount: history.length };
  }

  function metricAccumulator() {
    return { count: 0, decisive: 0, correct: 0, homeAbs: 0, awayAbs: 0, marginAbs: 0, homeSq: 0, awaySq: 0, marginSq: 0 };
  }
  function addMetric(acc, prediction, target) {
    const actualHome = target.home_score, actualAway = target.away_score;
    const errors = [prediction.expectedHome - actualHome, prediction.expectedAway - actualAway,
      prediction.margin - (actualHome - actualAway)];
    acc.count++;
    acc.homeAbs += Math.abs(errors[0]); acc.awayAbs += Math.abs(errors[1]); acc.marginAbs += Math.abs(errors[2]);
    acc.homeSq += errors[0] ** 2; acc.awaySq += errors[1] ** 2; acc.marginSq += errors[2] ** 2;
    const actualMargin = actualHome - actualAway;
    if (actualMargin !== 0) {
      acc.decisive++;
      if (Math.sign(prediction.margin) === Math.sign(actualMargin)) acc.correct++;
    }
  }
  function summarize(acc) {
    return { tested: acc.count, decisiveGames: acc.decisive,
      winnerAccuracy: acc.decisive ? 100 * acc.correct / acc.decisive : null,
      maeHome: acc.count ? acc.homeAbs / acc.count : null,
      maeAway: acc.count ? acc.awayAbs / acc.count : null,
      maeMargin: acc.count ? acc.marginAbs / acc.count : null,
      rmseHome: acc.count ? Math.sqrt(acc.homeSq / acc.count) : null,
      rmseAway: acc.count ? Math.sqrt(acc.awaySq / acc.count) : null,
      rmseMargin: acc.count ? Math.sqrt(acc.marginSq / acc.count) : null };
  }

  // Every target is predicted from rows strictly earlier than its kickoff.
  function backtest(rows, options) {
    const games = clean(rows), models = ['leagueMean', 'teamHistorical'];
    const totals = Object.fromEntries(models.map(name => [name, metricAccumulator()]));
    const perLeague = {};
    const exclusions = { leagueMean: 0, teamHistorical: 0 };
    const predictions = [];
    for (const target of games) {
      const leagueId = String(target.provider_league_id);
      if (!perLeague[leagueId]) perLeague[leagueId] = Object.fromEntries(models.map(name => [name, metricAccumulator()]));
      const history = historyFor(target, games);
      for (const name of models) {
        const prediction = name === 'leagueMean'
          ? predictLeagueMean(target, history, options?.leagueMean)
          : predictTeamHistorical(target, history, options?.teamHistorical);
        if (!prediction.ready) { exclusions[name]++; continue; }
        addMetric(totals[name], prediction, target);
        addMetric(perLeague[leagueId][name], prediction, target);
        predictions.push({ targetKey: key(target), leagueId, model: name,
          expectedHome: prediction.expectedHome, expectedAway: prediction.expectedAway,
          actualHome: target.home_score, actualAway: target.away_score });
      }
    }
    const leagueSummary = {};
    for (const [leagueId, values] of Object.entries(perLeague)) {
      leagueSummary[leagueId] = Object.fromEntries(models.map(name => [name, summarize(values[name])]));
    }
    return { models: Object.fromEntries(models.map(name => [name, summarize(totals[name])])),
      perLeague: leagueSummary, exclusions, predictions,
      protocol: 'rolling-origin; strict kickoff cutoff; competition isolated; no future rows' };
  }

  return Object.freeze({ allowedLeagues: ALLOWED, clean, historyFor, predictLeagueMean, predictTeamHistorical, backtest });
});
