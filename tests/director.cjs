const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const D=require('../src/director.js'),L=require('../src/engine.js');
const map=require('../examples/cinder.plan.json'),layout=require('../examples/cinder.director.json');
const code=c=>e=>e.issue?.code===c;
// Independent slab intersection with a closed unit box. Corner contact counts.
function intersects(a,b,cell){
  let lo=0,hi=1;
  for(let j=0;j<2;j++){
    const d=b[j]-a[j],k=cell[j]-a[j];
    if(!d){if(k)return false;continue;}
    const u=(k-.5)/d,v=(k+.5)/d;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
  }
  return lo<=hi;
}
async function main(){
  const before=JSON.stringify(map),s=await D.prepare(map);
  assert.deepEqual(layout,s.suggest());
  assert.deepEqual(layout,(await D.prepare(L.compile(map))).suggest());
  const r=s.analyse(layout);
  assert.deepEqual([r.steps.length,r.peak,r.mean,r.entries.length],[77,6,23,3]);
  assert.equal(r.steps[0].score,0);
  assert.deepEqual(s.analyse(layout,'NS').steps.at(-1).at,[14,16]);
  assert.throws(()=>s.analyse(layout,'W'.repeat(30)),code('ROUTE'));
  for(const [step,f] of r.steps.entries()){
    const grid=s.grid(layout,step,f.mask,f.triggers);
    const v=grid[f.at[1]][f.at[0]];
    assert.deepEqual({...v,at:f.at,mask:f.mask,triggers:f.triggers},f);
  }
  for(const [kind,{period}] of Object.entries(D.roles)){
    const path=[[1,1],[2,1],[3,1]],u={kind,path};
    for(const [i,n] of [0,1,2,1,0,1].entries()){
      assert.deepEqual(D.pose(u,i*period),path[n]);
      assert.deepEqual(D.pose(u,i*period+period-1),path[n]);
    }
  }
  const unit=path=>({kind:'runner',path});
  for(const [change,c] of [
    [{units:[{kind:'runner',path:[[2,2]],wake:3}]},'WAKE'],
    [{other:0},'FORMAT'],[{base:'wrong'},'STALE'],[{units:Array(13).fill({})},'LIMIT'],
    [{units:[{kind:'constructor',path:[[2,2]]}]},'ROLE'],[{units:[unit([])]},'PATH'],
    [{units:[unit([[14,15]])]},'FLOOR'],[{units:[unit([[3,3]])]},'FLOOR'],
    [{units:[unit([[2,2],[3,4]])]},'JUMP'],[{units:[unit([[2,2]]),unit([[2,2]])]},'CONFLICT'],
    [{units:[],zones:[[2,2,2,2]]},'ZONE'],[{units:[],zones:[[2,2,1,1],[2,2,1,1]]},'OVERLAP'],
    [{units:[],zones:[[2,2,1e9,1]]},'ZONE'],[{units:[],zones:[[2.1,2,1,1]]},'ZONE']
  ])assert.throws(()=>s.validate({...layout,...change}),code(c));
  const narrow=await D.prepare({format:'le/1',name:'Tiny',rows:['#####','#S.E#','#####']});
  assert.equal(narrow.suggest().units.length,0);
  const island=await D.prepare({format:'le/1',name:'Isolated',rows:['#######','#S.E..#','#######']});
  assert.throws(()=>island.validate({...layout,base:island.base,zones:[],units:[unit([[5,1]])]}),code('FLOOR'));
  const gate=await D.prepare({format:'le/1',name:'Gate',rows:['#########','#Sa.A..E#','#########']});
  const defender={...layout,base:gate.base,zones:[],units:[{kind:'sentry',path:[[6,1]]}]};
  assert.deepEqual(gate.sample(defender,[3,1],0,0).blocked,[1]);
  assert.deepEqual(gate.sample(defender,[3,1],0,1).seen,[1]);
  assert.equal(gate.grid(defender,0,0)[1][4],null);
  const tiny=await D.prepare({format:'le/1',name:'Test',rows:['#########','#S.....E#','#.......#','#########']});
  const crowd={...layout,base:tiny.base,zones:[[5,1,2,1]],units:[[5,1],[5,2],[6,1]].map(p=>({kind:'heavy',path:[p]}))};
  const sleeper={kind:'runner',path:[[5,2],[6,2]],wake:2};
  const surprise=tiny.analyse({...crowd,zones:[[4,2,1,1],[5,1,1,1]],units:[sleeper]},'EEEEEWEE');
  assert.equal(D.pose(sleeper,3,surprise.steps[3].triggers),null);
  assert.deepEqual(surprise.steps[4].triggers,[null,4]);
  assert.deepEqual(D.pose(sleeper,4,surprise.steps[4].triggers),[5,2]);
  assert.deepEqual(D.pose(sleeper,5,surprise.steps[5].triggers),[6,2]);
  assert.equal(surprise.steps[6].triggers[1],4);
  assert.deepEqual(surprise.entries,[{step:4,zone:2},{step:6,zone:2}]);
  assert.deepEqual(surprise.steps[3].seen,[]);
  assert.deepEqual(surprise.steps[4].seen,[1]);
  const peak=tiny.analyse(crowd);
  assert.equal(peak.steps[4].score,100);
  assert.deepEqual(peak.entries,[{step:4,zone:1}]);
  let seed=46;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
  const choices=['light','standard','intense'];
  for(let i=0;i<1000;i++){
    const rows=['#########','#S.....E#'];
    for(let y=2;y<6;y++)rows.push('#'+Array.from({length:7},()=>'.#~..'[rand(5)]).join('')+'#');
    rows.push('#########');
    const ctx=await D.prepare({format:'le/1',name:'Sample '+i,rows}),style=choices[i%3];
    const data=ctx.suggest(style);
    assert.deepEqual(data,ctx.suggest(style));
    const summary=ctx.analyse(data);
    assert.equal(summary.steps[0].score,0);
    const a=[1+rand(7),1],b=[1+rand(7),1+rand(5)];
    let ok=true;
    for(let y=1;y<6;y++)for(let x=1;x<=7;x++){
      if('#~'.includes(rows[y][x])&&intersects(a,b,[x,y]))ok=false;
    }
    assert.equal(D.clear(ctx.g,a,b,0),ok);
  }
  assert.equal(JSON.stringify(map),before);
  const cli=(...args)=>spawnSync(process.execPath,['tools/check.cjs',...args],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(cli('--direct','examples/cinder.plan.json').stdout),layout);
  assert.deepEqual(JSON.parse(cli('--encounters','examples/cinder.plan.json','examples/cinder.director.json').stdout),r);
  assert.equal(cli('--encounters','examples/lock.plan.json','examples/cinder.director.json').status,1);
  console.log('Director passed 1,000 seeded layouts and independent ray checks, patrols, cover, zones, validation, CLI and replay.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
