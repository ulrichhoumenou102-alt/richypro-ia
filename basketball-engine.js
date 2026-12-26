/* RICHYPRO IA — Basketball prediction engine
 * Pure, read-only model. No provider calls, database writes or external dependencies.
 */
(function (root, factory) {
  const engine = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  root.RichyBasketballEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ALLOWED_LEAGUES = Object.freeze([1, 6, 13, 14]);
  const MIN_TEAM_GAMES = 4;
  const MAX_RECENCY_DECAY = 0.92;
  const OLD_SEASON_WEIGHT = 0.5;
  const OLDER_SEASON_WEIGHT = 0.25;

  const num = value => {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const dateMs = value => {
    const n = Date.parse(value || '');
    return Number.isFinite(n) ? n : null;
  };
  const isFinished = row => {
    const status = String(row?.status || '').toLowerCase().trim();
    return ['finished', 'complete', 'completed', 'ft', 'aet', 'after_extra_time'].includes(status);
  };
  const validScore = row => num(row?.home_score) !== null && num(row?.away_score) !== null;
  const seasonStart = season => {
    const match = String(season || '').match(/^(\d{4})/);
    return match ? Number(match[1]) : null;
  };
  const seasonFactor = (rowSeason, targetSeason) => {
    const a = seasonStart(rowSeason), b = seasonStart(targetSeason);
    if (a === null || b === null) return 0.5;
    const distance = b - a;
    if (distance <= 0) return 1;
    if (distance === 1) return OLD_SEASON_WEIGHT;
    return OLDER_SEASON_WEIGHT / Math.max(1, distance - 1);
  };
  const gameKey = row => row?.provider_game_id != null
    ? String(row.provider_league_id) + ':' + String(row.provider_game_id)
    : [row?.provider_league_id, row?.season, row?.kickoff_at, row?.home_team_id, row?.away_team_id].join(':');

  function cleanRows(rows) {
    const seen = new Set(), out = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const league = Number(row?.provider_league_id);
      const kickoff = dateMs(row?.kickoff_at);
      const stage = String(row?.raw_data?.stage || row?.stage || '').toLowerCase().trim();
      // Les matchs de présaison/exhibition ne doivent jamais contaminer
      // les profils de saison régulière ni le backtest.
      if (['preseason', 'pre-season', 'exhibition', 'friendly'].includes(stage)) continue;
      if (!ALLOWED_LEAGUES.includes(league) || !isFinished(row) || !validScore(row) ||
          row?.home_team_id == null || row?.away_team_id == null ||
          String(row.home_team_id) === String(row.away_team_id) || kickoff === null) continue;
      const key = gameKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...row, provider_league_id: league, _kickoff: kickoff,
        home_score: num(row.home_score), away_score: num(row.away_score) });
    }
    return out.sort((a, b) => a._kickoff - b._kickoff);
  }

  function historyFor(match, rows) {
    const cutoff = dateMs(match?.kickoff_at);
    if (cutoff === null) return [];
    return cleanRows(rows).filter(row =>
      row.provider_league_id === Number(match.provider_league_id) &&
      row._kickoff < cutoff &&
      gameKey(row) !== gameKey(match)
    );
  }

  function weightedMean(values) {
    let total = 0, weights = 0;
    for (const item of values) {
      if (item.value === null || !Number.isFinite(item.value) || item.weight <= 0) continue;
      total += item.value * item.weight;
      weights += item.weight;
    }
    return weights ? total / weights : null;
  }

  function teamProfile(history, teamId, targetSeason) {
    const games = history.filter(row =>
      String(row.home_team_id) === String(teamId) || String(row.away_team_id) === String(teamId)
    ).sort((a, b) => b._kickoff - a._kickoff);
    const targetStart = seasonStart(targetSeason);
    const seasonCounts = games.reduce((counts, row) => {
      const rowStart = seasonStart(row.season);
      if (targetStart !== null && rowStart === targetStart) counts.current++;
      else if (targetStart !== null && rowStart === targetStart - 1) counts.previous++;
      else counts.other++;
      return counts;
    }, { current: 0, previous: 0, other: 0 });

    const values = games.map((row, index) => {
      const isHome = String(row.home_team_id) === String(teamId);
      const scored = isHome ? row.home_score : row.away_score;
      const conceded = isHome ? row.away_score : row.home_score;
      const weight = Math.pow(MAX_RECENCY_DECAY, index) * seasonFactor(row.season, targetSeason);
      return { row, isHome, scored, conceded, weight };
    });
    const avg = items => weightedMean(items.map(x => ({ value: x.value, weight: x.weight })));
    const overallFor = avg(values.map(x => ({ value: x.scored, weight: x.weight })));
    const overallAgainst = avg(values.map(x => ({ value: x.conceded, weight: x.weight })));
    const homeValues = values.filter(x => x.isHome);
    const awayValues = values.filter(x => !x.isHome);
    const homeFor = avg(homeValues.map(x => ({ value: x.scored, weight: x.weight })));
    const homeAgainst = avg(homeValues.map(x => ({ value: x.conceded, weight: x.weight })));
    const awayFor = avg(awayValues.map(x => ({ value: x.scored, weight: x.weight })));
    const awayAgainst = avg(awayValues.map(x => ({ value: x.conceded, weight: x.weight })));

    return {
      games: games.length,
      currentSeasonGames: seasonCounts.current,
      previousSeasonGames: seasonCounts.previous,
      otherSeasonGames: seasonCounts.other,
      homeGames: homeValues.length,
      awayGames: awayValues.length,
      scored: overallFor,
      conceded: overallAgainst,
      homeScored: homeValues.length >= 2 ? homeFor : overallFor,
      homeConceded: homeValues.length >= 2 ? homeAgainst : overallAgainst,
      awayScored: awayValues.length >= 2 ? awayFor : overallFor,
      awayConceded: awayValues.length >= 2 ? awayAgainst : overallAgainst
    };
  }

  function leagueBaseline(history) {
    const home = [], away = [];
    const ordered = history.slice().sort((a, b) => b._kickoff - a._kickoff);
    ordered.forEach((row, index) => {
      const weight = Math.pow(MAX_RECENCY_DECAY, index);
      home.push({ value: row.home_score, weight });
      away.push({ value: row.away_score, weight });
    });
    return { home: weightedMean(home), away: weightedMean(away), games: history.length };
  }

  function shrink(value, baseline, sampleSize) {
    if (value === null) return baseline;
    if (baseline === null) return value;
    const strength = Math.min(0.8, sampleSize / (sampleSize + 4));
    return value * strength + baseline * (1 - strength);
  }

  function project(match, allRows, options) {
    const opts = options || {};
    const minGames = Number.isInteger(opts.minGames) ? Math.max(1, opts.minGames) : MIN_TEAM_GAMES;
    const history = historyFor(match, allRows);
    const home = teamProfile(history, match.home_team_id, match.season);
    const away = teamProfile(history, match.away_team_id, match.season);
    const league = leagueBaseline(history);
    const ready = home.games >= minGames && away.games >= minGames &&
      home.scored !== null && home.conceded !== null &&
      away.scored !== null && away.conceded !== null;

    if (!ready) return {
      ready: false, homeGames: home.games, awayGames: away.games,
      homeCurrentSeasonGames: home.currentSeasonGames,
      homePreviousSeasonGames: home.previousSeasonGames,
      homeOtherSeasonGames: home.otherSeasonGames,
      awayCurrentSeasonGames: away.currentSeasonGames,
      awayPreviousSeasonGames: away.previousSeasonGames,
      awayOtherSeasonGames: away.otherSeasonGames,
      minGames, historyCount: history.length,
      reason: 'Historique insuffisant : au moins ' + minGames + ' matchs terminés antérieurs par équipe sont requis.'
    };

    const homeAttack = (home.homeScored * 0.65) + (home.scored * 0.35);
    const homeDefense = (home.homeConceded * 0.65) + (home.conceded * 0.35);
    const awayAttack = (away.awayScored * 0.65) + (away.scored * 0.35);
    const awayDefense = (away.awayConceded * 0.65) + (away.conceded * 0.35);

    const rawHome = (homeAttack + awayDefense) / 2;
    const rawAway = (awayAttack + homeDefense) / 2;
    const expectedHome = shrink(rawHome, league.home, Math.min(home.games, away.games));
    const expectedAway = shrink(rawAway, league.away, Math.min(home.games, away.games));
    const reliability = Math.min(home.games, away.games) >= 8 && history.length >= 30
      ? 'modérée'
      : Math.min(home.games, away.games) >= 4 && history.length >= 15
        ? 'faible' : 'très faible';

    return {
      ready: true,
      model: 'richy-basketball-weighted-v1',
      homeGames: home.games, awayGames: away.games,
      homeCurrentSeasonGames: home.currentSeasonGames,
      homePreviousSeasonGames: home.previousSeasonGames,
      homeOtherSeasonGames: home.otherSeasonGames,
      awayCurrentSeasonGames: away.currentSeasonGames,
      awayPreviousSeasonGames: away.previousSeasonGames,
      awayOtherSeasonGames: away.otherSeasonGames,
      homeRoleGames: home.homeGames, awayRoleGames: away.awayGames,
      historyCount: history.length,
      expectedHome, expectedAway,
      total: expectedHome + expectedAway,
      margin: expectedHome - expectedAway,
      reliability,
      seasonWeighting: 'Saison actuelle prioritaire ; saison précédente pondérée à 50 % ; saisons plus anciennes à 25 % ou moins.',
      probability: null
    };
  }

  function backtest(rows, options) {
    const ordered = cleanRows(rows);
    let tested = 0, winnerCorrect = 0, homeAbs = 0, awayAbs = 0, totalAbs = 0, marginAbs = 0;
    const byLeague = new Map();
    for (const match of ordered) {
      const projection = project(match, ordered, options);
      if (!projection.ready) continue;
      const actualHome = match.home_score, actualAway = match.away_score;
      const actualMargin = actualHome - actualAway;
      const predictedMargin = projection.margin;
      tested++;
      if ((predictedMargin > 0 && actualMargin > 0) ||
          (predictedMargin < 0 && actualMargin < 0) ||
          (predictedMargin === 0 && actualMargin === 0)) winnerCorrect++;
      homeAbs += Math.abs(projection.expectedHome - actualHome);
      awayAbs += Math.abs(projection.expectedAway - actualAway);
      totalAbs += Math.abs(projection.total - (actualHome + actualAway));
      marginAbs += Math.abs(predictedMargin - actualMargin);
      const league = projectionLeague(match);
      if (!byLeague.has(league)) byLeague.set(league, { tested: 0, winnerCorrect: 0, homeAbs: 0, awayAbs: 0, totalAbs: 0, marginAbs: 0 });
      const row = byLeague.get(league);
      row.tested++;
      if ((predictedMargin > 0 && actualMargin > 0) || (predictedMargin < 0 && actualMargin < 0) || (predictedMargin === 0 && actualMargin === 0)) row.winnerCorrect++;
      row.homeAbs += Math.abs(projection.expectedHome - actualHome);
      row.awayAbs += Math.abs(projection.expectedAway - actualAway);
      row.totalAbs += Math.abs(projection.total - (actualHome + actualAway));
      row.marginAbs += Math.abs(predictedMargin - actualMargin);
    }
    const summarize = row => ({
      tested: row.tested,
      winnerAccuracy: row.tested ? 100 * row.winnerCorrect / row.tested : null,
      maeHome: row.tested ? row.homeAbs / row.tested : null,
      maeAway: row.tested ? row.awayAbs / row.tested : null,
      maeTotal: row.tested ? row.totalAbs / row.tested : null,
      maeMargin: row.tested ? row.marginAbs / row.tested : null
    });
    const perLeague = {};
    for (const [league, row] of byLeague) perLeague[league] = summarize(row);
    return {
      ...summarize({ tested, winnerCorrect, homeAbs, awayAbs, totalAbs, marginAbs }),
      perLeague
    };
  }

  function projectionLeague(match) {
    return String(match.provider_league_id);
  }

  return Object.freeze({
    allowedLeagues: ALLOWED_LEAGUES,
    cleanRows,
    historyFor,
    project,
    backtest,
    config: Object.freeze({ minGames: MIN_TEAM_GAMES, oldSeasonWeight: OLD_SEASON_WEIGHT, olderSeasonWeight: OLDER_SEASON_WEIGHT })
  });
});
