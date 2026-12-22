// QSOL-IMC · Apache-2.0. Verify every visit, including both returns to the dock.
const assert=require('node:assert/strict');
const World=require('../src/world.js'),api=require('../src/api.js');
const world=require('../examples/current.world.json'),journey=require('../examples/current.journey.json');
(async()=>{
  const kit=await World.prepare(world),first=kit.review();
  assert.equal(first.base,journey.base);
  assert.equal(first.solution,null);
  const play=actions=>kit.review({...journey,legs:[{level:'dock',actions}]});
  assert.equal(play('s0').combat.bots[0].hp,20);
  assert.equal(play('s0s0r2').combat.slot,1);
  assert.deepEqual(play('s0s0r2').combat.ammo[0],{mag:6,reserve:10});
  assert.throws(()=>play('t0'),/Switch/);
  assert.throws(()=>play('s0s0s0'),/target/);
  assert.throws(()=>play('EE'),/blocking/);
  const lost=play('.'.repeat(16));
  assert.equal(lost.combat.hp,0);
  assert.equal(lost.combat.status,'lost');
  assert.throws(()=>play('.'.repeat(17)));
  assert.throws(()=>kit.review({...journey,hp:999}));
  assert.throws(()=>kit.review({...journey,base:'0'.repeat(64)}));
  assert.throws(()=>kit.review({...journey,format:'le-journey/1'}));
  const bad=structuredClone(world);bad.levels[1].layout.base='0'.repeat(64);
  await assert.rejects(World.prepare(bad),/revision/);
  for(let i=1;i<journey.legs.length;i++){
    const legs=journey.legs.slice(0,i);
    const before=kit.review({...journey,legs});
    const after=kit.review({...journey,legs:[...legs,{level:journey.legs[i].level,actions:''}]});
    for(const k of ['hp','slot','ammo','kills','spent','turns'])
      assert.deepEqual(after.combat[k],before.combat[k],k);
    if(after.level==='dock'){
      assert(after.combat.bots.every(b=>!b.hp));
      assert.equal(after.progress[0].relays,1);
      const next=kit.review({...journey,legs:journey.legs.slice(0,i+1)});
      assert.deepEqual(next.combat.ammo,after.combat.ammo);
      assert.equal(next.combat.hp,after.combat.hp);
    }
  }
  const won=kit.review(journey);
  assert(won.complete);assert.equal(won.steps,110);
  assert.deepEqual([won.combat.hp,won.combat.slot,won.combat.kills,won.combat.turns],[40,1,9,131]);
  const reply=await api.run({api:api.version,op:'world',world,journey});
  assert.deepEqual(reply.result,won);
  console.log('Black Current passed · 6 visits, 9 kills, 131 turns and 40 HP');
})().catch(e=>{console.error(e);process.exitCode=1;});

// LE-018 · Fix the trial budget and compare outcomes before and after repair.
(async()=>{
  const brief=require('../examples/ember.brief.json');
  const design=b=>api.run({api:api.version,op:'design',brief:b});
  const reply=await design(brief);
  assert.deepEqual(reply,await design(brief));
  const {trials,candidates,simulations}=reply.result;
  assert.equal(simulations,36);
  assert.deepEqual(trials.map(t=>t.wins),[0,3,0,1,1,1]);
  assert.deepEqual(trials[1].repair,{parent:1,level:'bay3',unit:2,from:'sentry',to:'runner'});
  assert.deepEqual(candidates.map(c=>c.trial),[2,4,5]);
  for(const {trial,expedition} of candidates){
    const proof=await World.expedition(expedition);
    assert.equal(proof.win.base,trials[trial-1].base);
    assert(proof.win.complete);
    for(const [i,stage] of proof.stages.entries()){
      const finish=proof.checkpoint(i,stage.count);
      assert(finish.atExit);
      assert.equal(finish.combat.turns,stage.first+stage.count);
      assert.throws(()=>proof.checkpoint(i,stage.count+1));
    }
  }
  const best=candidates[0].expedition;
  assert.equal((await World.expedition(best)).checkpoint(1,1).journey.legs[1].actions,'1s0');
  const invalid=JSON.parse(JSON.stringify(best));
  invalid.journey.legs.at(-1).actions=invalid.journey.legs.at(-1).actions.slice(0,-1);
  await assert.rejects(World.expedition(invalid),/Finish/);
  for(const patch of [{budget:0},{budget:13},{stages:1},{seed:1.1},{name:' '},{style:['light']},{surplus:1}]){
    const bad=await design({...brief,...patch});
    assert.equal(bad.exit,2);assert.equal(bad.issues[0].code,'BRIEF');
  }
  const missed=(await design({...brief,budget:1})).result;
  assert.equal(missed.trials.length,1);assert.equal(missed.simulations,6);
  assert.deepEqual(missed.candidates,[]);
  const short=(await design({...brief,minSteps:6144,seed:4294967295,budget:2})).result;
  assert.deepEqual(short.trials.map(t=>t.seed),[4294967295,2]);
  assert(short.trials.every(t=>t.rejected.issue==='TOO_SHORT'));
  assert.equal(short.simulations,0);
  console.log('Ember Line passed · bounded repair, rejection, campaign verification and checkpoint replay');
})().catch(e=>{console.error(e);process.exitCode=1;});
