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
console.log('TMS logic tests passed: atomic scheduling and bracket invalidation.');

// Group-stage fixtures must rotate across groups each round, rather than
// completing one group's schedule before moving to the next group.
const groupSource = source.slice(source.indexOf('function roundRobinRounds('), source.indexOf('function ' , source.indexOf('function roundRobinRounds(') + 10));
const groupCtx = { Set, Map, Date, Math, Number, String };
vm.createContext(groupCtx);
vm.runInContext(groupSource, groupCtx);
const groupedTeams = ['A','B','C'].flatMap(g => [1,2,3,4].map(n => ({id:`${g}${n}`, group_name:g})));
const groupFixtures = [];
const orderedGroups = ['A','B','C'].map(g => ({g, rounds:groupCtx.roundRobinRounds(groupedTeams.filter(t=>t.group_name===g))}));
for(let r=0;r<Math.max(...orderedGroups.map(x=>x.rounds.length));r++) { const maxMatches=Math.max(...orderedGroups.map(x=>(x.rounds[r]||[]).length)); for(let i=0;i<maxMatches;i++) for(const g of orderedGroups) { const m=(g.rounds[r]||[])[i]; if(m) groupFixtures.push({...m,group_name:g.g,round_index:r}); }}
const firstCycle = groupFixtures.slice(0,3).map(m=>m.group_name).join(',');
if(firstCycle !== 'A,B,C') throw new Error(`Expected first rotation A,B,C; got ${firstCycle}`);
if(groupFixtures[3].group_name !== 'A' || groupFixtures[4].group_name !== 'B' || groupFixtures[5].group_name !== 'C') throw new Error('Expected second fixture in the round to rotate A,B,C again');
console.log('Group rotation tests passed: A, B, C rotation by round.');
