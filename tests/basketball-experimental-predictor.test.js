const assert = require('node:assert/strict');
const predictor = require('../basketball-experimental-predictor.js');

const history = [];
for (let i = 0; i < 12; i++) {
  history.push({
    provider_game_id: i + 1, provider_league_id: 1, season: '2026-27',
    kickoff_at: new Date(Date.parse('2026-10-01T18:00:00Z') + i * 86400000).toISOString(),
    status: 'finished', home_team_id: i % 2 ? 3 : 1, away_team_id: i % 2 ? 2 : 4,
    home_score: 118, away_score: 91
  });
}
const target = {
  provider_game_id: 900, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-12-25T18:00:00Z', status: 'scheduled',
  home_team_id: 1, away_team_id: 2
};
const nowMs = Date.parse('2026-12-24T18:00:00Z');

const forecast = predictor.predict(target, history, { nowMs });
assert.equal(forecast.ready, true);
assert.equal(forecast.outcome, 'home_win');
assert.equal(forecast.probability, null);
assert.ok(Number.isFinite(forecast.expectedHome));
assert.ok(Number.isFinite(forecast.expectedAway));
assert.equal(predictor.predict({ ...target, provider_league_id: 99 }, history, { nowMs }).reasonCode, 'competition_not_allowed');
assert.equal(predictor.predict({ ...target, kickoff_at: '2026-12-23T18:00:00Z' }, history, { nowMs }).reasonCode, 'match_not_future');
assert.equal(predictor.predict({ ...target, status: 'finished' }, history, { nowMs }).reasonCode, 'match_not_future');
assert.equal(predictor.predict({ ...target, home_team_id: 1, away_team_id: 2 }, history.slice(0, 2), { nowMs }).reasonCode, 'insufficient_history');

const neutralHistory = [];
for (let i = 0; i < 8; i++) {
  neutralHistory.push({
    provider_game_id: 2000 + i, provider_league_id: 1, season: '2026-27',
    kickoff_at: new Date(Date.parse('2026-11-01T18:00:00Z') + i * 86400000).toISOString(),
    status: 'finished', home_team_id: i % 2 ? 2 : 1, away_team_id: i % 2 ? 1 : 2,
    home_score: 100, away_score: 100
  });
}
const neutral = predictor.predict(target, neutralHistory, { nowMs });
assert.equal(neutral.ready, true);
assert.equal(neutral.outcome, 'uncertain', 'A projected margin below three points is not forced into a winner pick');

const duplicated = predictor.predictMany([target, target], history, { nowMs });
assert.equal(duplicated.length, 1, 'Duplicate games are idempotently collapsed');
const isolated = predictor.predict({ ...target, provider_league_id: 6 }, history, { nowMs });
assert.equal(isolated.reasonCode, 'insufficient_history', 'Competition history is never mixed');


assert.equal(predictor.predict({ ...target, kickoff_at: 'date-invalide' }, history, { nowMs }).reasonCode, 'invalid_kickoff');
assert.equal(predictor.predict({ ...target, home_team_id: 1, away_team_id: 1 }, history, { nowMs }).reasonCode, 'invalid_teams');
assert.equal(predictor.predict({ ...target, status: 'cancelled' }, history, { nowMs }).reasonCode, 'match_not_future');

console.log('Basketball experimental predictor tests passed.');
