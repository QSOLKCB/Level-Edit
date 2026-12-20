const assert = require('node:assert/strict');
const L = require('../src/engine.js');
const cinder = require('../examples/cinder.plan.json');
const lock = require('../examples/lock.plan.json');
function row(line){const edge='#'.repeat(line.length+2);return {name:'Test',format:'le/1',rows:[edge,'#'+line+'#',edge]};}
function problem(level,code){
  const result=L.check(level);
  assert.equal(result.ok,false);assert(result.issues.some(e=>e.code===code),JSON.stringify(result));
}
for (const [input,length] of [[cinder,76],[lock,57],[row('a.SAE'),6],[row('S.E'),2]]){
  const r=L.check(input);
  assert.equal(r.steps,length);assert.deepEqual(r.warnings,[]);
  const grid=L.compile(input);assert.deepEqual(r,L.check(grid));assert.deepEqual(grid,L.compile(grid));
  const game=L.world(grid);
  let state={pos:game.start,mask:0};
  for(const d of r.route){
    assert.notEqual(state.pos,game.exit);
    state=L.move(game,state.pos,state.mask,L.compass.indexOf(d));assert(state);
  }
  assert.equal(state.pos,game.exit);assert.equal(state.mask,game.need);
}
problem(row('SAaE'),'RELAY_BLOCKED');
problem(row('SAbBaE'),'RELAY_BLOCKED');
problem(row('SEa'),'RELAY_BLOCKED');
problem(row('S~E'),'EXIT_BLOCKED');
problem(row('S.AE'),'NO_RELAY');
problem(row('SaaE'),'DUPLICATE');
problem(row('SS.E'),'DUPLICATE');
problem(row('S..'),'MISSING');
problem(row('S?E'),'TILE');
problem({...row('S.E'),rows:['#####','#S.E#','####.']},'BORDER');
problem({...row('S.E'),rows:['#####','#S.E#','####']},'WIDTH');
problem({...cinder,links:[[1,1,5,5]]},'SHAPE');
problem({...cinder,rooms:[[1,1,1e9,5]]},'BOUNDS');
problem({...cinder,marks:[[2,3,'a'],[2,3,'b']]},'OVERLAP');
problem({...cinder,rooms:[['1',3,4,5]]},'BOUNDS');
problem({...cinder,links:Array(257).fill([2,3,4,3])},'LIST');
problem({...cinder,size:[4096,4096]},'SIZE');
problem({...cinder,unknown:true},'FIELD');
problem(null,'TYPE');
assert.equal(L.check(row('S.E..')).warnings[0].x,4);
assert.equal(L.check(row('S.E..')).reachableCells,3);
assert.equal(L.check(row('SbaABE')).route,'EEEEE');
assert.equal(L.check(row('SAbBaE')).issues[0].x,5);

// Cross-check shortest lengths independently, using coordinate strings and sets.
function reference(rows){
  const floor=rows.join(''),sx=floor.indexOf('S');
  const q=[[sx%9,Math.floor(sx/9),'',0]],seen=new Set();
  for(const [x,y,keys,n] of q){
    const t=rows[y][x];
    if('#~'.includes(t)||('AB'.includes(t)&&!keys.includes(t.toLowerCase())))continue;
    if(t==='E'){if(keys.length===2)return n;continue;}
    const inventory='ab'.split('').filter(k=>keys.includes(k)||t===k).join('');
    const id=[x,y,inventory].join('/');
    if(seen.has(id))continue;seen.add(id);
    for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])q.push([a,b,inventory,n+1]);
  }
  return undefined;
}
let seed=1234567,solved=0;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
for(let i=0;i<1000;i++){
  const cells=Array(63).fill('#'),free=[];
  for(let y=1;y<6;y++)for(let x=1;x<8;x++){
    const p=y*9+x;free.push(p);cells[p]=random()<.3?(random()<.5?'~':'#'):'.';
  }
  for(const t of 'SEabAB')cells[free.splice(Math.floor(random()*free.length),1)[0]]=t;
  const rows=cells.join('').match(/.{9}/g);
  const r=L.check({name:'Generated',format:'le/1',rows});
  assert.equal(r.steps,reference(rows),rows.join('\n'));assert.equal(r.ok,Number.isInteger(r.steps));
  solved+=+r.ok;
}
assert(solved>0&&solved<1000);
console.log('Fixtures and 1,000 independent route comparisons passed,',solved,'solvable');
