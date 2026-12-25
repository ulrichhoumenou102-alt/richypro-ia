const assert = require('node:assert/strict');
const benchmark = require('../basketball-v3-benchmarks.js');

const games = [];
let id = 1;
function game(day, home, away, hs, as, league = 1, season = '2026-27') {
  games.push({ provider_game_id: id++, provider_league_id: league, season,
    kickoff_at: new Date(Date.UTC(2026, 0, day, 18)).toISOString(),
    status: 'finished', home_team_id: home, away_team_id: away,
    home_score: hs, away_score: as });
}
// Same four teams, alternating venues, chronologically ordered.
game(1, 1, 2, 100, 90);
game(2, 3, 4, 95, 88);
game(3, 2, 1, 92, 101);
game(4, 4, 3, 89, 97);
game(5, 1, 3, 104, 96);
game(6, 2, 4, 91, 99);
game(7, 3, 1, 98, 102);
game(8, 4, 2, 93, 94);
game(9, 1, 4, 107, 92);
game(10, 3, 2, 96, 90);
// Separate competition must never enter NBA history.
game(3, 11, 12, 120, 110, 13);

const target = { provider_game_id: 900, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-01-11T18:00:00Z', status: 'scheduled', home_team_id: 1, away_team_id: 2 };

const clean = benchmark.clean([...games, { ...games[0] },
  { ...games[0], provider_league_id: 99, provider_game_id: 1000 }]);
assert.equal(clean.length, 11, 'filters disallowed leagues and duplicate team game while retaining allowed competitions');
assert.ok(benchmark.historyFor(target, clean).every(row =>
  row.provider_league_id === 1 && Date.parse(row.kickoff_at) < Date.parse(target.kickoff_at)));

const league = benchmark.predictLeagueMean(target, games);
assert.equal(league.ready, true);
assert.equal(league.historyCount, 10);
assert.equal(league.expectedHome, 96.5);
assert.equal(league.expectedAway, 94.9);

const team = benchmark.predictTeamHistorical(target, games);
assert.equal(team.ready, true);
assert.ok(Number.isFinite(team.expectedHome));
assert.ok(Number.isFinite(team.expectedAway));

const future = { ...games[9], provider_game_id: 901, kickoff_at: '2026-01-12T18:00:00Z',
  home_score: 250, away_score: 1 };
const before = benchmark.predictLeagueMean(target, games);
const after = benchmark.predictLeagueMean(target, [...games, future]);
assert.equal(after.expectedHome, before.expectedHome, 'future result cannot leak into target');
assert.equal(after.expectedAway, before.expectedAway, 'future result cannot leak into target');

const early = benchmark.predictTeamHistorical({ ...target, kickoff_at: '2026-01-02T00:00:00Z' }, games);
assert.equal(early.ready, false, 'insufficient prior team history blocks baseline');
const invalid = benchmark.predictLeagueMean({ ...target, kickoff_at: 'bad-date' }, games);
assert.equal(invalid.ready, false, 'invalid target date blocks prediction');

const report = benchmark.backtest(games);
assert.ok(report.models.leagueMean.tested > 0);
assert.ok(report.models.teamHistorical.tested > 0);
assert.equal(report.protocol.includes('strict kickoff cutoff'), true);
assert.ok(report.predictions.every(row => row.leagueId === '1'), 'league histories are isolated');
assert.ok(report.models.leagueMean.rmseMargin >= 0);
console.log('Basketball v3 benchmark tests passed.');
