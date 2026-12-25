const assert = require('node:assert/strict');
const engine = require('../basketball-engine.js');

const rows = [];
let id = 1;
function game(day, home, away, hs, as, season = '2026-27', league = 1) {
  rows.push({
    provider_game_id: id++, provider_league_id: league, season,
    kickoff_at: new Date(Date.UTC(2026, 9, day, 18)).toISOString(),
    status: 'finished', home_team_id: home, away_team_id: away,
    home_score: hs, away_score: as
  });
}

// Five prior games per target team, across home and away roles.
game(1, 1, 3, 110, 95);
game(2, 4, 2, 99, 105);
game(3, 3, 1, 90, 108);
game(4, 2, 4, 102, 98);
game(5, 1, 4, 112, 101);
game(6, 3, 2, 97, 103);
game(7, 4, 1, 100, 109);
game(8, 2, 3, 106, 99);
game(9, 1, 3, 115, 100);
game(10, 4, 2, 96, 104);
const target = {
  provider_game_id: 100, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-10-12T18:00:00Z', status: 'scheduled',
  home_team_id: 1, away_team_id: 2
};

const cleaned = engine.cleanRows([
  ...rows,
  { ...rows[0], provider_game_id: 1 },
  { ...rows[0], provider_game_id: 999, provider_league_id: 99 }
]);
assert.equal(cleaned.length, 10, 'Only allowed, valid, unique completed games remain');

const prediction = engine.project(target, rows);
assert.equal(prediction.ready, true, 'Five prior games per team enable a default projection');
assert.ok(Number.isFinite(prediction.expectedHome));
assert.ok(Number.isFinite(prediction.expectedAway));
assert.equal(prediction.probability, null, 'No uncalibrated probability is published');
assert.equal(prediction.model, 'richy-basketball-weighted-v2');
assert.equal(prediction.selectionEligible, false, 'Five-game diagnostic projections are not eligible for selection');
assert.ok(prediction.homeEffectiveGames <= prediction.homeGames);
assert.ok(prediction.awayEffectiveGames <= prediction.awayGames);

const twoGameHistory = engine.project(target, rows, { minGames: 5 });
assert.equal(twoGameHistory.ready, true, 'Explicit stricter diagnostic threshold remains configurable');
const firstTwo = rows.slice(0, 4);
const twoGameTarget = { ...target, home_team_id: 1, away_team_id: 2 };
assert.equal(engine.project(twoGameTarget, firstTwo, { minGames: 2 }).ready, true, 'Two-game minimum remains available for retrospective diagnostics');
assert.equal(engine.project(twoGameTarget, firstTwo).selectionEligible, false, 'Diagnostic output must not be marked eligible for selection');
const sparseTarget = { ...target, home_team_id: 55, away_team_id: 56 };
assert.equal(engine.project(sparseTarget, rows).ready, false, 'Default minimum prevents thin-history projections');

const future = {
  provider_game_id: 200, provider_league_id: 1, season: '2026-27',
  kickoff_at: '2026-10-13T18:00:00Z', status: 'finished',
  home_team_id: 1, away_team_id: 2, home_score: 250, away_score: 10
};
const withFuture = engine.project(target, [...rows, future]);
assert.equal(withFuture.expectedHome, prediction.expectedHome, 'Future results must not leak into a projection');
assert.equal(withFuture.expectedAway, prediction.expectedAway, 'Future results must not leak into a projection');

const tooEarly = engine.project({ ...target, kickoff_at: '2026-10-02T17:00:00Z' }, rows);
assert.equal(tooEarly.ready, false, 'Insufficient chronological history must suspend projection');

const isolated = engine.historyFor(target, [
  ...rows,
  { ...rows[0], provider_game_id: 500, provider_league_id: 13 }
]);
assert.ok(isolated.every(row => row.provider_league_id === 1), 'Competition histories must remain isolated');
assert.ok(isolated.every(row => Date.parse(row.kickoff_at) < Date.parse(target.kickoff_at)), 'Only earlier games may be used');

const invalidTarget = engine.project({ ...target, kickoff_at: 'not-a-date' }, rows);
assert.equal(invalidTarget.ready, false, 'Invalid target date must not create a projection');

console.log('Basketball engine v2 tests passed.');
