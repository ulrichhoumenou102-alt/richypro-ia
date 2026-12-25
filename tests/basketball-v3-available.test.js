const assert = require('node:assert/strict');
const api = require('../basketball-v3-available.js');
const rows = [];
let id = 1;
function add(day, h, a, hs, as, league = 1) {
  rows.push({ provider_game_id: id++, provider_league_id: league, season: '2026-27',
    kickoff_at: new Date(Date.UTC(2026, 11, day, 18)).toISOString(), status: 'finished',
    home_team_id: h, away_team_id: a, home_score: hs, away_score: as });
}
add(1,1,2,110,90); add(2,3,4,95,88); add(3,2,1,92,101);
add(4,4,3,89,97); add(5,1,3,104,96); add(6,2,4,91,99);
add(7,3,1,98,102); add(8,4,2,93,94);
add(2,11,12,120,110,13);
const target={provider_game_id:900,provider_league_id:1,kickoff_at:'2026-12-10T18:00:00Z',
  status:'scheduled',home_team_id:1,away_team_id:2};
const result=api.predict(target,rows);
assert.equal(result.ready,true);
assert.equal(result.source,'team_history');
assert.equal(result.probability,null);
assert.equal(result.eligibleForCoupon,false);
assert.ok(Number.isFinite(result.expectedHome));
assert.ok(Number.isFinite(result.expectedAway));
const fallback=api.predict({...target,home_team_id:50,away_team_id:51},rows);
assert.equal(fallback.ready,true);
assert.equal(fallback.source,'competition_baseline');
assert.equal(fallback.signal,'aucune_tendance_individuelle');
const future={...rows[7],provider_game_id:901,kickoff_at:'2026-12-11T18:00:00Z',home_score:300,away_score:1};
const after=api.predict(target,[...rows,future]);
assert.equal(after.expectedHome,result.expectedHome);
assert.equal(after.expectedAway,result.expectedAway);
const invalid=api.predict({...target,provider_league_id:99},rows);
assert.equal(invalid.ready,false);
console.log('Basketball v3 available-data tests passed.');
