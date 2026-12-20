// Cross-check the held-out measurements from actual replays and the original patrol rules.
const assert=require('node:assert/strict');
const api=require('../src/api.js'),D=require('../src/director.js'),P=require('../src/pathfinder.js');
const G=require('../src/proving.js'),C=require('../src/combat.js'),L=require('../src/engine.js');
const Evolution=require('../src/evolution.js'),factory=require('../src/factory.js');
const map=require('../examples/cinder.plan.json'),layout=require('../examples/cinder.director.json');
const request={api:api.version,op:'evolve',map,layout};
const original=JSON.stringify(request);
const seeds=group=>Array.from({length:group.count},(_,i)=>(group.first+i)>>>0);
function checkScores(kit,report,item,phase){
  const data=item[phase],cohort=report[phase];
  let turns=0,holds=0,wins=0,worst=0;
  report.paths.forEach(({route},i)=>{
    const outcomes=[];
    let ticks=0,stationary=0;
    for(const seed of seeds(cohort)){
      const fight=C.simulate({...kit,route},item.layout,C.defaults,seed);
      const replay=C.replay(kit,fight.save(),(_,action)=>{
        if(!action)return;
        ticks++;
        if(!'NESW'.includes(action))stationary++;
      });
      outcomes.push(replay.p.status);
    }
    const clears=outcomes.filter(s=>s==='won').length;
    assert.deepEqual(data.rows[i],{wins:clears,turns:ticks,holds:stationary,outcomes});
    turns+=ticks;holds+=stationary;wins+=clears;
    worst=Math.max(worst,Math.abs(clears*100/cohort.count-report.target));
  });
  assert.equal(data.wins,wins);
  assert.equal(data.difficultyGap,Math.round(worst*100));
  assert.equal(data.stationary,Math.round(10000*holds/turns));
  assert.equal(data.paceGap,Math.abs(data.stationary-100*report.pace));
  const sets=report.paths.map(p=>new Set(L.trace(kit.g,p.route).map(String)));
  let distance=0,n=0;
  for(let j=0;j<sets.length;j++)for(let i=j+1;i<sets.length;i++){
    const union=[...new Set([...sets[i],...sets[j]])];
    const unique=union.filter(t=>sets[i].has(t)!==sets[j].has(t));
    const weight=Math.round(10000*unique.length/union.length);
    const shared=data.rows[i].outcomes.filter((s,k)=>s==='won'&&data.rows[j].outcomes[k]==='won');
    distance+=weight*shared.length;n+=cohort.count;
  }
  assert.equal(data.diversity,n?Math.round(distance/n):0);
}
(async()=>{
  const kit=await D.prepare(map),reply=await api.run(request);
  assert(reply.ok,JSON.stringify(reply.issues));
  const r=reply.result;
  assert.equal(r.format,'le-evolution/1');
  assert.deepEqual(r.paths,P.candidates(kit,layout));
  assert.equal(r.evaluated,25);assert.equal(r.simulations,1176);
  assert.deepEqual(r.finalists.map(x=>x.id),[0,3,10,18,20,22]);
  assert.deepEqual(r.finalists.map(x=>x.validation.wins),[56,73,66,85,66,67]);
  assert.deepEqual(r.finalists.filter(x=>x.frontier).map(x=>x.id),[3,10,18,20,22]);
  assert.deepEqual(r.finalists[0].layout,layout);
  for(const item of r.finalists){
    let trial=layout;
    for(const edit of item.edits){
      const next=G.candidates(kit,trial).find(c=>c.edit.unit===edit.unit&&c.edit.description===edit.description);
      assert(next);trial=next.layout;
    }
    assert.deepEqual(trial,item.layout);
    assert.equal(trial.base,kit.base);
    assert.deepEqual(trial.zones,layout.zones);
    for(const phase of ['training','validation'])checkScores(kit,r,item,phase);
    const score=v=>[v.difficultyGap,v.paceGap,-v.diversity];
    const a=score(item.validation);
    const better=r.finalists.filter(row=>{
      const b=score(row.validation);
      return b.every((v,i)=>v<=a[i])&&b.some((v,i)=>v<a[i]);
    });
    assert.deepEqual(item.dominatedBy,better.map(b=>b.id));
    assert.equal(item.frontier,!better.length);
  }
  // Change every held-out result and verify the training history and shortlist are identical.
  const simulate=C.simulate;
  let validating=false,calls=0;
  try{
    C.simulate=(kit,layout,settings,seed)=>{
      calls++;
      if(seeds(r.validation).includes(seed)){
        validating=true;
        return {p:{turn:1,status:'limit',log:'.'}};
      }
      assert(!validating&&seeds(r.training).includes(seed));
      return simulate(kit,layout,settings,seed);
    };
    const altered=Evolution.analyse(kit,layout);
    assert.deepEqual(altered.history,r.history);
    assert.equal(calls,r.simulations);
    assert.deepEqual(altered.finalists.map(a=>a.layout),r.finalists.map(a=>a.layout));
    assert(altered.finalists.every(a=>!a.frontier));
  }finally{C.simulate=simulate;}
  const hall={format:'le/1',name:'No drones',rows:['#####','#S.E#','#####']};
  const one=await api.run({...request,map:hall,layout:{...layout,units:[],zones:[],base:(await D.prepare(hall)).base},
    seed:4294967295,pace:0,generations:6});
  assert(one.ok);assert.equal(one.result.evaluated,1);
  assert.equal(one.result.finalists[0].validation.diversity,0);
  assert(!seeds(one.result.validation).some(seed=>seeds(one.result.training).includes(seed)));
  for(const [fields,code] of [
    [{map:{...map,survey:{minSteps:77}},layout:null},'TOO_SHORT'],
    [{layout:{...layout,base:'0'.repeat(64)}},'STALE'],
    [{pace:101},'RANGE'],[{seed:-1},'RANGE'],[{generations:0},'RANGE'],
    [{generations:7},'RANGE'],[{target:41},'VALUE']
  ]){
    const q={...request,...fields};
    if(q.layout===null)delete q.layout;
    const bad=await api.run(q);
    assert.equal(bad.issues[0].code,code);
  }
  const job={format:'le-factory/1',mode:'requests',requests:[request,{...request,pace:-1}]};
  const batch=await factory.run(job,{workers:2});
  assert.deepEqual(batch.result.rows[0].reply,reply);
  assert.equal(batch.result.summary.rejected,1);
  assert.equal(JSON.stringify(request),original);
  console.log('Evolution · 1,176 simulations, disjoint cohorts, frontier, replay, survey and Factory checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
