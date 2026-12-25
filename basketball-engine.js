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
  const MIN_TEAM_GAMES = 2; // Diagnostic minimum only; selector retains its stricter eligibility gate.
  const MIN_ROLE_GAMES = 3;
  const RECENCY_HALF_LIFE_DAYS = 60;
  const OLD_SEASON_WEIGHT = 0.5;
  const OLDER_SEASON_WEIGHT = 0.25;
  const DAY_MS = 86400000;

  const num = value => {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const dateMs = value => {
    const n = Date.parse(value || '');
    return Number.isFinite(n) ? n : null;
  };
  const isFinished = row => ['finished', 'complete', 'completed', 'ft', 'aet', 'after_extra_time']
    .includes(String(row?.status || '').toLowerCase().trim());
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

  function effectiveSampleSize(values) {
    let sum = 0, sumSquares = 0;
    for (const item of values) {
      if (item.weight <= 0) continue;
      sum += item.weight;
      sumSquares += item.weight * item.weight;
    }
    return sumSquares ? (sum * sum) / sumSquares : 0;
  }

  function recencyWeight(row, targetSeason, anchorBySeason) {
    const anchor = anchorBySeason.get(String(row.season)) ?? row._kickoff;
    const ageDays = Math.max(0, (anchor - row._kickoff) / DAY_MS);
    const timeWeight = Math.pow(0.5, ageDays / RECENCY_HALF_LIFE_DAYS);
    return seasonFactor(row.season, targetSeason) * timeWeight;
  }

  function buildSeasonAnchors(games, targetSeason, cutoff) {
    const anchors = new Map();
    for (const row of games) {
      const key = String(row.season);
      const anchor = key === String(targetSeason) ? cutoff : row._kickoff;
      anchors.set(key, Math.max(anchors.get(key) ?? -Infinity, anchor));
    }
    return anchors;
  }

  function teamProfile(history, teamId, targetSeason, cutoff) {
    const games = history.filter(row =>
      String(row.home_team_id) === String(teamId) || String(row.away_team_id) === String(teamId)
    ).sort((a, b) => b._kickoff - a._kickoff);
    const anchors = buildSeasonAnchors(games, targetSeason, cutoff);
    const values = games.map(row => {
      const isHome = String(row.home_team_id) === String(teamId);
      return {
        row, isHome,
        scored: isHome ? row.home_score : row.away_score,
        conceded: isHome ? row.away_score : row.home_score,
        weight: recencyWeight(row, targetSeason, anchors)
      };
    });
    const avg = items => weightedMean(items.map(x => ({ value: x.value, weight: x.weight })));
    const overallForItems = values.map(x => ({ value: x.scored, weight: x.weight }));
    const overallAgainstItems = values.map(x => ({ value: x.conceded, weight: x.weight }));
    const homeValues = values.filter(x => x.isHome);
    const awayValues = values.filter(x => !x.isHome);
    const homeFor = avg(homeValues.map(x => ({ value: x.scored, weight: x.weight })));
    const homeAgainst = avg(homeValues.map(x => ({ value: x.conceded, weight: x.weight })));
    const awayFor = avg(awayValues.map(x => ({ value: x.scored, weight: x.weight })));
    const awayAgainst = avg(awayValues.map(x => ({ value: x.conceded, weight: x.weight })));

    return {
      games: games.length,
      effectiveGames: effectiveSampleSize(overallForItems),
      homeGames: homeValues.length,
      awayGames: awayValues.length,
      scored: avg(overallForItems),
      conceded: avg(overallAgainstItems),
      homeScored: homeValues.length >= MIN_ROLE_GAMES ? homeFor : avg(overallForItems),
      homeConceded: homeValues.length >= MIN_ROLE_GAMES ? homeAgainst : avg(overallAgainstItems),
      awayScored: awayValues.length >= MIN_ROLE_GAMES ? awayFor : avg(overallForItems),
      awayConceded: awayValues.length >= MIN_ROLE_GAMES ? awayAgainst : avg(overallAgainstItems)
    };
  }

  function leagueBaseline(history, targetSeason, cutoff) {
    const anchors = buildSeasonAnchors(history, targetSeason, cutoff);
    const home = [], away = [];
    for (const row of history) {
      const weight = recencyWeight(row, targetSeason, anchors);
      home.push({ value: row.home_score, weight });
      away.push({ value: row.away_score, weight });
    }
    return { home: weightedMean(home), away: weightedMean(away), games: history.length };
  }

  function shrink(value, baseline, effectiveGames) {
    if (value === null) return baseline;
    if (baseline === null) return value;
    const strength = Math.min(0.8, effectiveGames / (effectiveGames + 4));
    return value * strength + baseline * (1 - strength);
  }

  function project(match, allRows, options) {
    const opts = options || {};
    const minGames = Number.isInteger(opts.minGames) ? Math.max(1, opts.minGames) : MIN_TEAM_GAMES;
    const cutoff = dateMs(match?.kickoff_at);
    if (cutoff === null) return { ready: false, reason: 'Date du match cible invalide.' };
    const history = historyFor(match, allRows);
    const home = teamProfile(history, match.home_team_id, match.season, cutoff);
    const away = teamProfile(history, match.away_team_id, match.season, cutoff);
    const league = leagueBaseline(history, match.season, cutoff);
    const ready = home.games >= minGames && away.games >= minGames &&
      home.scored !== null && home.conceded !== null &&
      away.scored !== null && away.conceded !== null;

    if (!ready) return {
      ready: false, homeGames: home.games, awayGames: away.games,
      minGames, historyCount: history.length,
      reason: 'Historique insuffisant : au moins ' + minGames + ' matchs terminés antérieurs par équipe sont requis.'
    };

    const homeAttack = (home.homeScored * 0.65) + (home.scored * 0.35);
    const homeDefense = (home.homeConceded * 0.65) + (home.conceded * 0.35);
    const awayAttack = (away.awayScored * 0.65) + (away.scored * 0.35);
    const awayDefense = (away.awayConceded * 0.65) + (away.conceded * 0.35);
    const effectiveGames = Math.min(home.effectiveGames, away.effectiveGames);
    const rawHome = (homeAttack + awayDefense) / 2;
    const rawAway = (awayAttack + homeDefense) / 2;
    const expectedHome = shrink(rawHome, league.home, effectiveGames);
    const expectedAway = shrink(rawAway, league.away, effectiveGames);
    const selectionEligible = Math.min(home.games, away.games) >= 8 &&
      Math.min(home.effectiveGames, away.effectiveGames) >= 5 && history.length >= 30;
    const reliability = selectionEligible
      ? 'modérée'
      : Math.min(home.games, away.games) >= 4 && history.length >= 15
        ? 'faible' : 'très faible';

    return {
      ready: true,
      model: 'richy-basketball-weighted-v2',
      selectionEligible,
      homeGames: home.games, awayGames: away.games,
      homeEffectiveGames: Number(home.effectiveGames.toFixed(2)),
      awayEffectiveGames: Number(away.effectiveGames.toFixed(2)),
      homeRoleGames: home.homeGames, awayRoleGames: away.awayGames,
      historyCount: history.length,
      expectedHome, expectedAway,
      total: expectedHome + expectedAway,
      margin: expectedHome - expectedAway,
      reliability,
      seasonWeighting: 'Saison cible à 100 %, saison précédente à 50 %, saisons plus anciennes à 25 % ou moins ; décroissance temporelle par demi-vie de 60 jours dans chaque saison.',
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
      const leagueId = String(match.provider_league_id);
      if (!byLeague.has(leagueId)) byLeague.set(leagueId, { tested: 0, winnerCorrect: 0, homeAbs: 0, awayAbs: 0, totalAbs: 0, marginAbs: 0 });
      const row = byLeague.get(leagueId);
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
    for (const [leagueId, row] of byLeague) perLeague[leagueId] = summarize(row);
    return { ...summarize({ tested, winnerCorrect, homeAbs, awayAbs, totalAbs, marginAbs }), perLeague };
  }

  return Object.freeze({
    allowedLeagues: ALLOWED_LEAGUES,
    cleanRows,
    historyFor,
    project,
    backtest,
    config: Object.freeze({
      minGames: MIN_TEAM_GAMES,
      publishableMinGames: 8,
      minRoleGames: MIN_ROLE_GAMES,
      recencyHalfLifeDays: RECENCY_HALF_LIFE_DAYS,
      oldSeasonWeight: OLD_SEASON_WEIGHT,
      olderSeasonWeight: OLDER_SEASON_WEIGHT
    })
  });
});
