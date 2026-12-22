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
