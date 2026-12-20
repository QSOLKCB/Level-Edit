const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const P=require('../src/proving'),D=require('../src/director'),C=require('../src/combat');
const F=require('../src/pathfinder'),B=require('../src/debrief');
const map=require('../examples/cinder.plan.json'),layout=require('../examples/cinder.director.json');
const cli=(mode,goal,input=layout,...files)=>spawnSync(process.execPath,
  ['tools/check.cjs',mode,'examples/cinder.plan.json',goal,...files],{input:JSON.stringify(input),encoding:'utf8'});

(async()=>{
  const kit=await D.prepare(map),original=JSON.stringify(layout);
  const choices=P.candidates(kit,layout);
  assert.equal(choices.length,26);
  for(const {layout:next,edit} of choices){
    kit.validate(next);
    assert.deepEqual(next.zones,layout.zones);
    assert.deepEqual(next.units.map(u=>[u.wake,u.path.length]),layout.units.map(u=>[u.wake,u.path.length]));
    assert.deepEqual(next.units.flatMap((u,i)=>JSON.stringify(u)===JSON.stringify(layout.units[i])?[]:[i+1]),[edit.unit]);
    assert.deepEqual(kit.sample(next,[14,16],0,0).seen,[]);
  }
  const work=P.compare(kit,layout);
  let step,runs=0;
  do{step=work.next();if(!step.done)runs+=step.value;}while(!step.done);
  const report=step.value,v=report.validation;
  assert.equal(report.format,'le-proving/1');
  assert.equal(runs,1488);assert.equal(report.simulations,runs);
  assert.equal(report.improved,true);
  assert.equal(report.edit.unit,5);
  assert.equal(report.proposed.units[4].kind,'heavy');
  assert.equal(JSON.stringify(layout),original);
  assert.deepEqual(v.routes.map(r=>[r.before.wins,r.after.wins,r.gained,r.lost]),
    [[6,12,6,0],[8,12,4,0],[20,22,3,1],[20,22,3,1]]);
  assert.deepEqual([v.before.worst,v.before.total,v.after.worst,v.after.total],[960,2600,640,2000]);
  assert.deepEqual([report.search.first,report.search.count,v.first,v.count],[1,12,201,24]);
  assert.deepEqual(P.analyse(kit,layout,65,report.proposed).validation,v);
  const pair=P.pair(kit,report,0,208).map(f=>B.inspect(kit,f));
  assert.deepEqual(pair.map(p=>p.summary.status),['lost','won']);
  assert.equal(pair[0].frames.findIndex((f,i)=>f.hp!==pair[1].frames[i].hp||f.action!==pair[1].frames[i].action),69);
  for(const [index,seed] of [[0,200],[0,225],[4,201],[0.5,202]])assert.throws(()=>P.pair(kit,report,index,seed));
  // Recompute over 1,000 recorded fights, without trusting stored wins or gaps.
  let replays=0;
  for(const result of [report,P.analyse(kit,layout,35),P.analyse(kit,layout,90),
      P.analyse(kit,layout,65,kit.suggest('light')),P.analyse(kit,layout,65,kit.suggest('intense'))]){
    const routes=result.validation.routes;
    const expected=[layout,result.proposed].flatMap(l=>F.candidates(kit,l).map(r=>r.route));
    assert.deepEqual(routes.map(r=>r.route),[...new Set(expected)]);
    if(result.goal===35)assert.equal(routes.length,5);
    for(const [i,r] of routes.entries()){
      const outcomes=[[],[]];
      for(let seed=201;seed<=224;seed++){
        const recordings=P.pair(kit,result,i,seed);
        for(const [j,recording] of recordings.entries()){
          const game=C.replay(kit,recording);
          assert(r.route.startsWith(recording.actions.replace(/[^NESW]/g,'')));
          outcomes[j].push(game.p.status);replays++;
        }
      }
      for(const [j,s] of [r.before,r.after].entries()){
        assert.deepEqual(s.outcomes,outcomes[j]);
        assert.equal(s.wins,outcomes[j].filter(x=>x==='won').length);
      }
      assert.equal(r.gained-r.lost,r.after.wins-r.before.wins);
    }
  }
  assert(replays>=1000);
  const blank={...layout,units:[],zones:[]};
  const empty=P.analyse(kit,blank);
  assert(!empty.improved);assert.equal(empty.search.candidates,0);
  assert.equal(empty.edit,null);assert.deepEqual(empty.proposed,blank);
  const risk=P.analyse(kit,blank,65,{...blank,units:[{kind:'sentry',path:[[14,13]]}]});
  assert.deepEqual(risk.newWatchers,[1]);assert(!risk.improved);
  const lock=await D.prepare(require('../examples/lock.plan.json'));
  const rejected=P.analyse(lock,lock.suggest());
  assert(rejected.edit&&!rejected.improved);
  assert.match(rejected.reason,/validation/);
  assert.throws(()=>P.analyse(kit,layout,0));
  assert.throws(()=>P.analyse(kit,layout,65,lock.suggest()),/different map/);
  assert.throws(()=>P.analyse(kit,layout,65,report));
  assert.equal(JSON.stringify(layout),original);
  assert.deepEqual(JSON.parse(cli('--prove','65').stdout),report);
  assert.deepEqual(JSON.parse(cli('--recommend','65').stdout),report.proposed);
  assert.deepEqual(JSON.parse(cli('--versus','65',report.proposed,'examples/cinder.director.json').stdout).validation,v);
  const no=cli('--recommend','65',blank);
  assert.equal(no.status,1);assert.equal(JSON.parse(no.stdout).issues[0].code,'NO_IMPROVEMENT');
  assert.equal(cli('--prove','abc').status,2);
  assert.equal(cli('--versus','65',null,'examples/cinder.director.json').status,1);
  console.log('Proving Ground passed · '+replays+' combat replays · union of routes, validation, draft safety and CLI');
})().catch(e=>{console.error(e);process.exitCode=1;});
