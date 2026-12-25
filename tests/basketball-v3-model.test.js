const assert = require('node:assert/strict');
const baseline = require('../basketball-v3-benchmarks.js');
const model = require('../basketball-v3-model.js');

const rows = [];
let id = 1;
function add(day, home, away, hs, as, league = 1) {
  rows.push({ provider_game_id: id++, provider_league_id: league, season: '2026-27',
    kickoff_at: new Date(Date.UTC(2026, 0, day, 18)).toISOString(), status: 'finished',
    home_team_id: home, away_team_id: away, home_score: hs, away_score: as });
}
add(1, 1, 2, 110, 90); add(2, 3, 4, 95, 88); add(3, 2, 1, 92, 101);
add(4, 4, 3, 89, 97); add(5, 1, 3, 104, 96); add(6, 2, 4, 91, 99);
add(7, 3, 1, 98, 102); add(8, 4, 2, 93, 94); add(9, 1, 4, 107, 92);
add(10, 3, 2, 96, 90);
add(3, 11, 12, 120, 110, 13);
const target = { provider_game_id: 900, provider_league_id: 1,
  kickoff_at: '2026-01-11T18:00:00Z', status: 'scheduled', home_team_id: 1, away_team_id: 2 };
const result = model.predict(target, rows);
assert.equal(result.ready, true);
assert.equal(result.model, 'v3-regularized-offense-defense');
assert.equal(result.probability, null);
assert.ok(Number.isFinite(result.expectedHome) && Number.isFinite(result.expectedAway));
assert.equal(result.historyCount, 10, 'other competitions are excluded');
const strongerShrink = model.predict(target, rows, { lambda: 1000 });
const noShrink = model.predict(target, rows, { lambda: 0 });
assert.ok(Math.abs(strongerShrink.expectedHome - 96.5) <= Math.abs(noShrink.expectedHome - 96.5) + 1e-9,
  'stronger regularization pulls projection toward competition baseline');
const future = { ...rows[9], provider_game_id: 901, kickoff_at: '2026-01-12T18:00:00Z',
  home_score: 250, away_score: 1 };
const withFuture = model.predict(target, [...rows, future]);
assert.equal(withFuture.expectedHome, result.expectedHome, 'future result cannot leak');
assert.equal(withFuture.expectedAway, result.expectedAway, 'future result cannot leak');
const early = model.predict({ ...target, kickoff_at: '2026-01-02T00:00:00Z' }, rows);
assert.equal(early.ready, false);
const bad = model.predict({ ...target, kickoff_at: 'invalid' }, rows);
assert.equal(bad.ready, false);
const baselineMean = baseline.predictLeagueMean(target, rows);
assert.equal(result.historyCount, baselineMean.historyCount);
console.log('Basketball v3 offense/defense tests passed.');
