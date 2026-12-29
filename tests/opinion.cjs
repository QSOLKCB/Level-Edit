// Apache-2.0 · The second group can change evidence, never the selected expedition.
const assert=require('node:assert/strict');
const api=require('../src/api'),Combat=require('../src/combat'),World=require('../src/world');
const Director=require('../src/director'),Evolution=require('../src/evolution');
const brief=require('../examples/ember.brief.json'),example=require('../examples/ember.expedition.json');
const run=(fields={},edits={})=>api.run({api:api.version,op:'design',brief:{...brief,...edits},...fields});

async function main(){
  const reply=await run();
  assert(reply.ok);
  const r=reply.result;
  assert.deepEqual(r.candidates.map(c=>c.trial),[2,4,5]);
  assert.deepEqual(r.candidates[0].expedition,example);
  assert.deepEqual(r.trials.map(t=>t.wins),[0,3,0,1,1,1]);
  assert.equal(r.simulations,36);
  const win=(await World.expedition(example)).win;
  assert(win.complete);
  assert.deepEqual([win.combat.turns,win.combat.hp,win.combat.kills,win.combat.spent],[155,5,15,34]);
  assert(r.validation,'Missing independent evaluation of frozen trial 2');
  assert.deepEqual(r.selected,{trial:2,base:win.base,witness:102});
  assert.deepEqual(r.budget,{limit:6,used:6,repairs:3,rejected:2});
  assert.deepEqual(r.training,{first:101,count:6});
  const {validation:v}=r;
  assert.deepEqual([v.first,v.count,v.simulations,v.routeSimulations],[10101,24,24,216]);
  assert.deepEqual(v.seeds,Array.from({length:24},(_,i)=>10101+i));
  assert.deepEqual([v.wins,v.losses,v.timeouts,v.worstStage],[7,17,0,'bay1']);
  assert.deepEqual(v.coverage,{routes:9,linked:3,cleared:9});
  assert.deepEqual(v.stages.map(s=>[s.entered,s.wins,s.losses,s.timeouts,s.steps,s.furthest]),
    [[24,15,9,0,35,35],[15,7,8,0,38,38],[7,7,0,0,40,40]]);
  assert.deepEqual(v.stages[1].paired,{freshWins:11,linkedOnly:0,freshOnly:4});

  // Reconstruct each linked journey from the accepted commands. Weapon changes
  // are free and the selected slot and resources cross stage boundaries.
  const {world}=example,kit=await World.prepare(world);
  const stages=await Promise.all(world.levels.map(l=>Director.prepare(l.map)));
  for(const [j,seed] of v.seeds.entries()){
    let previous,slot=0;
    const legs=[];
    for(const [i,{id,layout}] of world.levels.entries()){
      const {p}=Combat.simulate(stages[i],layout,Combat.defaults,seed,true,previous);
      const walk=p.log.replace(/[^NESW]/g,'');
      assert(stages[i].route.startsWith(walk));
      let actions='';
      for(const cmd of p.log.match(/[stx][0-9ab]|[NESW.rq]/g)){
        if('strq'.includes(cmd[0])){
          const weapon=Number('tq'.includes(cmd[0]));
          if(weapon!==slot)actions+=String(weapon+1);
          slot=weapon;
        }
        actions+=cmd;
      }
      legs.push({level:id,actions});
      previous=p;
      if(p.status!=='won')break;
    }
    const {complete,level,combat}=kit.review({format:'le-journey/2',base:r.selected.base,legs});
    const {turns,hp,kills,spent:shots,status}=combat;
    assert.equal(complete,status==='won');
    assert.deepEqual(v.outcomes[j],{seed,level,turns,hp,kills,shots,status});
    for(const [i,s] of v.stages.entries())
      assert.equal(s.outcomes[j],i>=legs.length?null:i===legs.length-1?status:'won');
  }
  // Match Evolution's original with identical paths, settings, seeds and targets.
  // The independent Evolution test also checks each metric against raw fights.
  for(const [i,{layout}] of world.levels.entries()){
    const evolution=Evolution.analyse(stages[i],layout,{seed:101,generations:1,target:brief.target});
    assert.deepEqual(evolution.validation,{first:v.first,count:v.count});
    const {paths,pace,...metrics}=v.stages[i].evolution;
    assert.deepEqual(paths,evolution.paths);
    assert.equal(pace,evolution.pace);
    assert.deepEqual(metrics,evolution.finalists[0].validation);
    const s=v.stages[i],fresh=metrics.rows[0].outcomes;
    assert.equal(s.paired.freshWins,fresh.filter((o,j)=>o==='won'&&s.outcomes[j]!==null).length);
    assert.equal(s.wins-s.paired.freshWins,s.paired.linkedOnly-s.paired.freshOnly);
  }
  const {validation,...selection}=r;
  const other=await run({validationSeed:20001});
  assert.equal(other.result.validation.wins,6);
  assert.notEqual(other.receipt,reply.receipt);
  const unchanged=({validation,...rest})=>assert.deepEqual(rest,selection);
  unchanged(other.result);
  const cli=require('node:child_process').spawnSync(process.execPath,
    ['cli/level-edit.cjs','design','examples/ember.brief.json','--validation-seed','20001','--compact'],{encoding:'utf8'});
  assert.equal(cli.status,0);
  assert.deepEqual(JSON.parse(cli.stdout),other);
  const {Client}=require('../sdk/javascript/index.js');
  assert.deepEqual(await new Client().design(brief,{validationSeed:20001}),other.result);

  // Poison every held-out result, including all isolated stage probes. A
  // second search after seeing those failures would violate the freeze.
  const simulate=Combat.simulate;
  let held=false,linked=0,fresh=0;
  try{
    Combat.simulate=(ctx,layout,settings,seed,campaign,player)=>{
      if(v.seeds.includes(seed)){
        held=true;
        if(campaign)linked++;else fresh++;
        return {p:{turn:8192,log:'.'.repeat(8192),hp:100,kills:0,spent:0,status:'limit'}};
      }
      assert(!held&&seed>=101&&seed<=106);
      return simulate(ctx,layout,settings,seed,campaign,player);
    };
    const forced=await run();
    assert(forced.ok);
    unchanged(forced.result);
    const f=forced.result.validation;
    assert.deepEqual([linked,fresh,f.wins,f.losses,f.timeouts],[24,216,0,0,24]);
    assert.deepEqual(f.coverage,{routes:9,linked:1,cleared:0});
    assert.deepEqual(f.stages.map(s=>[s.entered,s.timeouts,s.furthest]),[[24,24,0],[0,0,0],[0,0,0]]);
    assert(f.stages.every(s=>s.evolution.timeouts===72));
  }finally{Combat.simulate=simulate;}

  for(const first of [78,90,101,106,-1,4294967296,1.5,null,'10101']){
    const bad=await run({validationSeed:first});
    assert.equal(bad.exit,2);
    assert.equal(bad.issues[0].path,'validationSeed');
  }
  for(const first of [0,77,107,4294967295]){
    const result=(await run({validationSeed:first})).result;
    unchanged(result);
    assert.deepEqual(result.validation.seeds,Array.from({length:24},(_,i)=>(first+i)>>>0));
    assert(!result.validation.seeds.some(s=>s>=101&&s<=106));
  }
  for(const edits of [{budget:1},{budget:2,seed:10},{minSteps:6144}]){
    const empty=(await run({},edits)).result;
    assert.deepEqual(empty.candidates,[]);
    assert.equal(empty.selected,null);
    assert.equal(empty.budget.rejected,empty.budget.used);
    assert.equal(empty.validation.simulations+empty.validation.routeSimulations,0);
    assert.deepEqual(empty.validation.outcomes,[]);
    assert.equal(empty.validation.worstStage,null);
    if(edits.seed===10){
      const failed=empty.trials[1];
      assert.equal(failed.repair.parent,1);
      assert.equal(failed.rejected.issue,'NO_CLEAR');
      assert.equal(failed.outcomes.length,6);
      assert.equal(empty.simulations,12);
    }
  }
  const worse=(await run({},{seed:0,budget:2})).result;
  assert.deepEqual(worse.trials.map(t=>t.wins),[3,2]);
  assert.equal(worse.trials[1].repair.parent,1);
  assert.equal(worse.selected.trial,1);
  console.log('Second Opinion passed · frozen trial 2, 24 replays, 216 Evolution fights, timeouts, failed repairs and empty searches');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
