// Exercise the same project reader as the standalone file without a DOM.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const Project=require('../src/project.js'),Level=require('../src/engine.js');
const Architect=require('../src/architect.js'),Combat=require('../src/combat.js');
const Director=require('../src/director.js'),World=require('../src/world.js');
const source=require('../examples/cinder.plan.json'),director=require('../examples/cinder.director.json');
const combat=require('../examples/cinder.combat.json'),world=require('../examples/current.world.json');
const journey=require('../examples/current.journey.json');
const sha=text=>createHash('sha256').update(text).digest('hex');
const encode=value=>Buffer.from(JSON.stringify(value)+'\n');
const read=value=>Project.open(encode(value));

async function test(){
  const route=Level.check(source).route;
  const walk={format:'le-run/1',base:director.base,origin:'auto',plan:route,route};
  const docs={source,director,walk,combat,world,journey};
  const file=await Project.pack(docs);
  assert.deepEqual(await Project.pack({...docs,source:Object.fromEntries(Object.entries(source).reverse())}),file);
  const next=await read(file);
  assert.equal(next.sourceRevision,await Architect.revision(source));
  assert.equal(next.mapRevision,director.base);
  assert.deepEqual(next.docs,docs);
  assert.deepEqual(next.map,Level.compile(source));
  assert.equal(next.walk.complete,true);
  assert.equal(next.walk.steps,76);
  assert.deepEqual(next.fight,Combat.replay(await Director.prepare(source),combat).p);
  assert.equal(next.fight.status,'won');
  assert.deepEqual(next.campaign,(await World.prepare(world)).review(journey));
  assert.equal(next.campaign.complete,true);
  assert.equal(next.campaign.combat.turns,131);
  assert.equal(next.campaign.combat.hp,40);
  for(const [i,entry] of file.manifest.entries()){
    assert.equal(entry.sha256,sha(file.members[i]));
    assert.equal(entry.bytes,Buffer.byteLength(file.members[i]));
  }

  // Map-bound evidence follows the compiled revision. Keep distinct source revisions.
  const changed={...source,links:[...source.links,[4,4,4,4]]};
  const other=await read(await Project.pack({source:changed,director,walk}));
  assert.notEqual(other.sourceRevision,next.sourceRevision);
  assert.equal(other.mapRevision,next.mapRevision);
  const bypass=require('../examples/bypass.plan.json');
  const failed=await read(await Project.pack({source:bypass,walk:require('../examples/bypass.run.json')}));
  assert.equal(failed.validation.ok,false);
  assert.equal(failed.walk.complete,true);
  const draft={format:'le/1',name:'灰 🔥 <button>',rows:['#####','#S#E#','#####']};
  const unsolved=await read(await Project.pack({source:draft,world}));
  assert.deepEqual(unsolved.map,draft);
  assert.equal(unsolved.campaign.steps,0);
  assert.equal(unsolved.validation.ok,false);
  await assert.rejects(Project.pack({source:draft,director}),/director.json/);
  await assert.rejects(Project.pack({source,journey}),/requires world/);
  await assert.rejects(Project.pack({source,combat:{...combat,actions:combat.actions+'.'}}),/combat.json/);
  await assert.rejects(Project.pack({source,walk:{...walk,route:route+'E'}}),/walk.json/);

  async function reject(mutate,pattern){
    const bad=structuredClone(file);
    mutate(bad);
    await assert.rejects(read(bad),pattern);
  }
  await reject(f=>f.format='le-project/2',/le-project\/1/);
  await reject(f=>f.extra=true,/le-project\/1/);
  await reject(f=>f.manifest[1].path='../director.json',/Unexpected project path/);
  await reject(f=>f.manifest[1].path='source.json',/Duplicate path/);
  await reject(f=>f.members.pop(),/Missing/);
  await reject(f=>{f.manifest.shift();f.members.shift();},/Missing source/);
  await reject(f=>f.sourceRevision='0'.repeat(64),/Stale source/);
  await reject(f=>f.mapRevision='0'.repeat(64),/Stale compiled/);
  await reject(f=>f.members.reverse(),/mismatch/);
  await reject(f=>f.members[5]+=' ',/journey.json/);
  await reject(f=>f.manifest[5].sha256='f'.repeat(64),/journey.json/);
  await assert.rejects(Project.open(Uint8Array.of(0xff)),/UTF-8|utf-8/i);

  // Exact UTF-8 boundaries, including whitespace and multibyte names.
  const small=await Project.pack({source:draft});
  const data=encode(small);
  const padded=Buffer.alloc(999999,32);
  data.copy(padded);
  assert.deepEqual((await Project.open(padded)).docs.source,draft);
  await assert.rejects(Project.open(Buffer.concat([padded,Buffer.from(' ')])),/1,000,000/);
  for(const bytes of [100000,100001]){
    const member=small.members[0]+' '.repeat(bytes-Buffer.byteLength(small.members[0]));
    small.members[0]=member;
    small.manifest[0]={path:'source.json',bytes,sha256:sha(member)};
    if(bytes===100000)assert.deepEqual((await read(small)).docs.source,draft);
    else await assert.rejects(read(small),/100,000/);
  }
  console.log('Portable Projects passed · source and map revisions, replay, drafts, manifest and byte limits');
}
test().catch(error=>{console.error(error);process.exitCode=1;});
