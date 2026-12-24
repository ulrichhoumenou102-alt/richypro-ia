const assert = require('node:assert/strict');
const engine = require('../basketball-engine.js');

const rows = [
  { provider_game_id: 1, provider_league_id: 1, season: '2026-27', kickoff_at: '2026-10-01T18:00:00Z', status: 'finished', home_team_id: 1, away_team_id: 3, home_score: 100, away_score: 90 },
  { provider_game_id: 2, provider_league_id: 1, season: '2026-27', kickoff_at: '2026-10-02T18:00:00Z', status: 'finished', home_team_id: 4, away_team_id: 2, home_score: 95, away_score: 99 },
  { provider_game_id: 3, provider_league_id: 1, season: '2026-27', kickoff_at: '2026-10-03T18:00:00Z', status: 'finished', home_team_id: 3, away_team_id: 1, home_score: 88, away_score: 101 },
  { provider_game_id: 4, provider_league_id: 1, season: '2026-27', kickoff_at: '2026-10-04T18:00:00Z', status: 'finished', home_team_id: 2, away_team_id: 4, home_score: 102, away_score: 97 },
  { provider_game_id: 5, provider_league_id: 13, season: '2026-27', kickoff_at: '2026-10-04T19:00:00Z', status: 'finished', home_team_id: 1, away_team_id: 2, home_score: 150, away_score: 149 },
  { provider_game_id: 6, provider_league_id: 99, season: '2026-27', kickoff_at: '2026-10-04T20:00:00Z', status: 'finished', home_team_id: 1, away_team_id: 2, home_score: 200, away_score: 199 },
  { provider_game_id: 1, provider_league_id: 1, season: '2026-27', kickoff_at: '2026-10-01T18:00:00Z', status: 'finished', home_team_id: 1, away_team_id: 3, home_score: 100, away_score: 90 }
];
const target = {
  provider_game_id: 7, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-10-05T18:00:00Z', status: 'scheduled',
  home_team_id: 1, away_team_id: 2
};

const cleaned = engine.cleanRows(rows);
assert.equal(cleaned.length, 5, 'Only allowed, valid, unique completed games remain');
const prediction = engine.project(target, rows);
assert.equal(prediction.ready, true, 'Two prior games per team enable a projection');
assert.ok(Number.isFinite(prediction.expectedHome));
assert.ok(Number.isFinite(prediction.expectedAway));
assert.equal(prediction.probability, null, 'No uncalibrated probability is published');

const future = {
  provider_game_id: 8, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-10-06T18:00:00Z', status: 'finished',
  home_team_id: 1, away_team_id: 2, home_score: 250, away_score: 10
};
const withFuture = engine.project(target, [...rows, future]);
assert.equal(withFuture.expectedHome, prediction.expectedHome, 'Future results must not leak into a projection');
assert.equal(withFuture.expectedAway, prediction.expectedAway, 'Future results must not leak into a projection');

const tooEarly = engine.project({ ...target, kickoff_at: '2026-10-02T17:00:00Z' }, rows);
assert.equal(tooEarly.ready, false, 'Insufficient history must suspend the projection');

const isolated = engine.historyFor(target, rows);
assert.ok(isolated.every(row => row.provider_league_id === 1), 'Competition histories must remain isolated');
assert.ok(isolated.every(row => Date.parse(row.kickoff_at) < Date.parse(target.kickoff_at)), 'Only earlier games may be used');

console.log('Basketball engine tests passed.');
