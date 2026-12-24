const assert = require('node:assert/strict');
const selector = require('../basketball-selector.js');

const kickoff = '2026-12-25T18:00:00Z';
const nowMs = Date.parse('2026-12-24T18:00:00Z');
const history = [];
for (let i = 0; i < 32; i++) {
  const home = i % 2 === 0 ? 1 : 3;
  const away = i % 2 === 0 ? 2 : 4;
  history.push({
    provider_game_id: i + 1, provider_league_id: 1, season: '2026-27',
    kickoff_at: new Date(Date.parse('2026-10-01T18:00:00Z') + i * 86400000).toISOString(),
    status: 'finished', home_team_id: home, away_team_id: away,
    home_score: 118, away_score: 91
  });
}
const target = {
  provider_game_id: 999, provider_league_id: 1, season: '2026-27',
  kickoff_at: kickoff, status: 'scheduled', home_team_id: 1, away_team_id: 2
};

const retained = selector.selectClassicOpportunity(target, history, { nowMs });
assert.ok(retained, 'A sufficiently supported future match can retain a classic winner selection');
assert.equal(retained.market_code, 'match_winner');
assert.equal(retained.selection_code, 'home_win');
assert.equal(retained.probability, null, 'The selector never invents a probability');
assert.equal(retained.reliability, 'modérée');
const evaluation = selector.evaluateClassicOpportunity(target, history, { nowMs });
assert.equal(evaluation.eligible, true);
assert.equal(evaluation.reasonCode, 'retained');

assert.equal(selector.selectClassicOpportunity({ ...target, status: 'finished' }, history, { nowMs }), null,
  'Finished matches are never selected');
assert.equal(selector.selectClassicOpportunity({ ...target, provider_league_id: 99 }, history, { nowMs }), null,
  'Unapproved competitions are excluded');
assert.equal(selector.selectClassicOpportunity({ ...target, kickoff_at: '2026-12-23T18:00:00Z' }, history, { nowMs }), null,
  'Past matches are excluded');
assert.equal(selector.selectClassicOpportunity({ ...target, home_team_id: 1, away_team_id: 2 }, history.slice(0, 6), { nowMs }), null,
  'Insufficient history is not forced into a selection');

const duplicateTarget = { ...target };
const list = selector.selectClassicOpportunities([target, duplicateTarget], history, { nowMs });
assert.equal(list.length, 1, 'Duplicate provider games are idempotently collapsed');
assert.equal(selector.selectClassicOpportunity({ ...target, provider_league_id: 6 }, history, { nowMs }), null,
  'Competition histories never cross-contaminate');

console.log('Basketball classic selector tests passed.');
