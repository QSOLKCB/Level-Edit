// The diagnostic path must use the same relay and pass rules as a playable journey.
const assert=require('node:assert/strict');
const World=require('../src/world.js'),Level=require('../src/engine.js');
const tide=require('../examples/tide.world.json'),save=require('../examples/tide.journey.json');

async function failure(world,code){
  let error;
  try{await World.prepare(world);}catch(e){error=e;}
  assert.equal(error?.issue.code,code);
  assert(error.witness,'Missing visit and inventory for '+code);
  assert(!Object.hasOwn(error.issue,'witness'));
  const {witness}=error,earned=new Set();
  // Walk the witness on the real tiles and check each outgoing edge independently.
  for(const [i,{level,walk}] of witness.legs.entries()){
    assert.equal(i?witness.visits[i-1].exits.some(e=>e.open&&e.to===level):level===world.start,true);
    const g=Level.world(Level.compile(world.levels.find(l=>l.id===level).map));
    let player={pos:g.start,mask:earned.has(level)?g.need:0};
    for(const d of walk){
      assert.notEqual(player.pos,g.exit);
      player=Level.move(g,player.pos,player.mask,Level.compass.indexOf(d));
      assert(player);
    }
    assert.equal(player.pos,g.exit);
    earned.add(level);
    const passes=world.levels.filter(l=>earned.has(l.id)).map(l=>l.pass);
    const exits=world.links.filter(l=>l.from===level).map(({to,requires})=>{
      const missing=requires.filter(id=>!earned.has(id)).map(id=>world.levels.find(l=>l.id===id).pass);
      return {to,open:!missing.length,missing};
    });
    assert.deepEqual(witness.visits[i],{passes,exits});
  }
  return witness;
}

async function test(){
  const kit=await World.prepare(tide);
  for(const order of [[0,1,2,3,4,5],[0,3,2,1,4,5]]){
    const legs=order.map(i=>save.legs[i]);
    const end=kit.review({...save,legs});
    assert.equal(end.steps,125);assert(end.complete);
    assert.equal(end.optimalSteps,125);
    assert.deepEqual(legs.filter(l=>l.level==='hub').map(l=>l.walk.length),[20,16,16]);
  }
  const broken={...tide,links:tide.links.filter(l=>l.from!=='pump')};
  const proof=await failure(broken,'WORLD_LOCKED');
  assert.deepEqual(proof.legs,save.legs.slice(0,2));
  assert.deepEqual(proof.visits[1].passes,['Transit','Coolant']);
  assert.deepEqual(proof.visits[1].exits,[]);
  assert(proof.locked);
  const forced=structuredClone(broken);
  forced.links[0].requires=['turbine'];
  const late=await failure(forced,'WORLD_LOCKED');
  assert.deepEqual(late.legs,[save.legs[0],save.legs[3],save.legs[2],save.legs[1]]);
  assert.deepEqual(late.visits[2].passes,['Transit','Power']);
  assert.deepEqual(late.visits[3].passes,['Transit','Coolant','Power']);

  // Same bad connection, but this time the tower is reachable without Coolant.
  const trap=structuredClone(broken);
  trap.links.at(-1).requires=['turbine'];
  const unsafe=await failure(trap,'WORLD_TRAP');
  assert(!unsafe.locked);
  assert.deepEqual(unsafe.legs,proof.legs);
  assert.deepEqual(unsafe.alternatives,['turbine']);

  const loop=structuredClone(tide);
  loop.links[1].requires=['beacon'];
  const cycle=await failure(loop,'WORLD_LOCKED');
  assert.deepEqual(cycle.cycle,['pump','hub']);
  assert(cycle.visits.at(-1).exits[0].open);
  assert.deepEqual(await failure(loop,'WORLD_LOCKED'),cycle);
  assert.deepEqual(kit.review().solution,save);
  console.log('Campaign graph passed · both 125-move orders, lost returns, traps and closed cycles');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
