const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const L=require('../src/engine.js'),A=require('../src/architect.js');
const {review,limit}=require('../src/playtester.js');
const map=require('../examples/bypass.plan.json'),demo=require('../examples/bypass.run.json');
const codes=code=>e=>e.issue?.code===code;
async function main(){
  const result=await review(map,demo);
  assert.deepEqual(result,await review(L.compile(map),demo));
  assert.deepEqual([result.steps,result.planned,result.shortest,result.delta,result.reversals],[16,20,14,-4,1]);
  assert.deepEqual(result.skipped,[[9,2]]);
  assert.equal(result.events.find(e=>e.kind==='shortcut').delta,-6);
  assert.equal(result.events.find(e=>e.kind==='detour').delta,2);
  assert.deepEqual(result.events.find(e=>e.kind==='backtrack').turn,[2,6]);
  assert(result.events.some(e=>e.kind==='too-short'));
  for(const [change,code] of [
    [{base:'0'.repeat(64)},'STALE_RUN'],[{route:'E'.repeat(15)},'AFTER_EXIT'],
    [{route:'NN'},'BLOCKED'],[{route:'north'},'DIRECTIONS'],[{plan:'E'},'PLAN'],
    [{plan:'E'.repeat(15)},'AFTER_EXIT'],[{plan:'NN'},'BLOCKED'],
    [{origin:'bad'},'RUN'],[{route:'NS'.repeat(limit/2+1)},'DIRECTIONS'],
    [{filename:'anything'},'RUN'],[{route:1},'DIRECTIONS']
  ])await assert.rejects(review(map,{...demo,...change}),codes(code));
  await assert.rejects(review({...map,name:'Renamed'},demo),codes('STALE_RUN'));
  await assert.rejects(review({...map,survey:{minSteps:14}},demo),codes('STALE_RUN'));
  const full=await review(map,{...demo,route:'SN'.repeat(limit/2)});
  assert.equal(full.steps,limit);
  assert.equal(full.reversals,limit-1);
  assert(!full.complete);
  const partial=await review(map,{...demo,route:'S'});
  assert(!partial.complete);
  assert.deepEqual(partial.skipped,[]);
  assert.equal(partial.delta,null);
  assert.deepEqual(partial.events.map(e=>e.kind),['off-route','pause']);
  const tie={name:'Tie',format:'le/1',rows:['#####','#S..#','#..E#','#####']};
  const base=await A.revision(tie);
  const tied=await review(tie,{format:'le-run/1',base,origin:'manual',plan:'EES',route:'SEE'});
  assert.equal(tied.shortcuts,0);
  assert.equal(tied.events[0].kind,'alternative');
  const relay={name:'Return',format:'le/1',rows:['#######','#aSA.E#','#######']};
  const ref={...demo,base:await A.revision(relay),route:'WEEEE',plan:'WEEEE'};
  const exact=await review(relay,ref);
  assert.equal(exact.firstDivergence,null);
  assert.deepEqual(exact.events.map(e=>e.kind),['relay','backtrack','gate','exit']);
  assert(exact.events[1].gainedRelay);
  await assert.rejects(review(relay,{...ref,route:'E'}),codes('BLOCKED'));
  const open={name:'Relay',format:'le/1',rows:['#######','#S.a.E#','#.....#','#######']};
  // Stepping onto the same floor without the relay is not a valid rejoin.
  const crossing=await review(open,{...demo,base:await A.revision(open),plan:'EEEE',route:'SEEENWEE'});
  const detour=crossing.events.find(e=>e.kind==='detour');
  assert.equal(detour.to,6);
  assert.equal(detour.planTo,2);
  const cli=spawnSync(process.execPath,['tools/check.cjs','--review','examples/bypass.plan.json'],
    {input:JSON.stringify(demo),encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  assert.deepEqual(JSON.parse(cli.stdout),result);
  const stale=spawnSync(process.execPath,['tools/check.cjs','--review','examples/cinder.plan.json','examples/bypass.run.json']);
  assert.equal(stale.status,1);
  assert.equal(JSON.parse(stale.stdout).issues[0].code,'STALE_RUN');

  // Any legal completed walk has a telescoping sum of rejoined segment deltas.
  // In particular a shortest reference has no state-preserving shortcuts.
  let seed=5076;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for(let i=0;i<1000;i++){
    const walk=()=>Array.from({length:rand(10)},()=>['EW','SN','ESWN','SENW'][rand(4)]).join('')+['EES','SEE','ESE'][rand(3)];
    const plan=i%2?walk():'EES',route=walk();
    const r=await review(tie,{...demo,plan,route,base});
    assert.equal(r.delta,route.length-plan.length);
    assert.equal(r.events.reduce((sum,e)=>sum+(e.delta||0),0),r.delta);
    if(plan.length===3)assert.equal(r.shortcuts,0);
    let first=0;
    while(first<route.length&&route[first]===plan[first])first++;
    assert.equal(r.firstDivergence,plan===route?null:first+1);
    assert.equal(r.reversals,[...route].filter((v,k)=>k&&['NS','SN','EW','WE'].includes(route[k-1]+v)).length);
  }
  console.log('Playtester passed 1,000 route comparisons, relay state, bypass, partial, import and CLI checks.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
