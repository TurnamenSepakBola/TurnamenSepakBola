const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
function extract(name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`function ${nextName}(`, start);
  if (start < 0 || end < 0) throw new Error(`Cannot extract ${name}`);
  return source.slice(start, end);
}
const code = [extract('scheduleFixtures', 'bracketStage'), extract('propagateBracketWinner', 'scheduleNextBracketMatch'), extract('scheduleNextBracketMatch', 'roundRobinRounds')].join('\n');
const ctx = { Set, Map, Date, Math, Number, String };
vm.createContext(ctx);
vm.runInContext(code, ctx);

const event = {date:'2026-12-12', end_date:'2026-12-12', field_count:1, start_time:'08:00', day_end_time:'09:00', match_minutes:30, break_minutes:0, matches:[]};
const impossible = [
  {id:'m1', home_team_id:'a', away_team_id:'b', round_index:0},
  {id:'m2', home_team_id:'c', away_team_id:'d', round_index:0},
  {id:'m3', home_team_id:'e', away_team_id:'f', round_index:0}
];
if (ctx.scheduleFixtures(event, impossible) !== false) throw new Error('Expected out-of-capacity schedule to fail');
if (impossible.some(m => m.date || m.time)) throw new Error('Failed schedule must not partially mutate fixtures');

const valid = [
  {id:'v1', home_team_id:'a', away_team_id:'b', round_index:0},
  {id:'v2', home_team_id:'c', away_team_id:'d', round_index:0}
];
if (ctx.scheduleFixtures(event, valid) !== true) throw new Error('Expected valid schedule');
if (valid.some(m => !m.date || !m.time || !m.field)) throw new Error('Scheduled fixtures must have complete slots');

const semiA = {id:'sa', category_id:'c', status:'finished', winner_team_id:'A'};
const semiB = {id:'sb', category_id:'c', status:'finished', winner_team_id:'B'};
const final = {id:'f', category_id:'c', home_from_match_id:'sa', away_from_match_id:'sb', home_team_id:'A', away_team_id:'B', status:'finished', home_score:2, away_score:1, winner_team_id:'A'};
const bracket = {match_minutes:30, break_minutes:0, matches:[semiA, semiB, final]};
semiA.winner_team_id = 'C';
ctx.propagateBracketWinner(bracket, semiA, 'A');
if (final.home_team_id !== 'C' || final.status !== 'scheduled' || final.home_score !== null || final.winner_team_id) throw new Error('Changed semifinal winner must invalidate downstream result');
semiA.status = 'scheduled';
ctx.propagateBracketWinner(bracket, semiA, 'C');
if (final.home_team_id !== null || final.status !== 'pending') throw new Error('Unfinished semifinal must clear downstream participant');

const restEvent = {date:'2026-12-12', end_date:'2026-12-12', field_count:2, start_time:'08:00', day_end_time:'12:00', match_minutes:30, break_minutes:0, matches:[]};
const roundFixtures = [
  {id:'r1',home_team_id:'a',away_team_id:'b',round_index:0},
  {id:'r2',home_team_id:'c',away_team_id:'d',round_index:0},
  {id:'r3',home_team_id:'a',away_team_id:'c',round_index:1},
  {id:'r4',home_team_id:'b',away_team_id:'d',round_index:1}
];
if (ctx.scheduleFixtures(restEvent, roundFixtures) !== true) throw new Error('Expected round-based schedule with rest');
const slot = m => Number(m.time.slice(0,2))*60 + Number(m.time.slice(3,5));
for (const teamId of ['a','b','c','d']) {
  const appearances = roundFixtures.filter(m=>m.home_team_id===teamId||m.away_team_id===teamId).map(slot).sort((a,b)=>a-b);
  if (appearances.length>1 && appearances[1]-appearances[0] < 60) throw new Error(`Team ${teamId} was scheduled without a rest slot`);
}

const multiDay = {date:'2026-12-12', field_count:1, start_time:'08:00', day_end_time:'09:00', match_minutes:30, break_minutes:0, matches:[]};
const acrossDays = [
  {id:'d1',home_team_id:'a',away_team_id:'b',round_index:0},
  {id:'d2',home_team_id:'a',away_team_id:'c',round_index:1}
];
if (ctx.scheduleFixtures(multiDay, acrossDays) !== true) throw new Error('Schedule without end_date should be allowed to continue on later days');
if (acrossDays[1].date <= acrossDays[0].date) throw new Error('Expected second fixture on a later date when no slots remain');

console.log('TMS logic tests passed: atomic scheduling, rest slots, multi-day scheduling and bracket invalidation.');
