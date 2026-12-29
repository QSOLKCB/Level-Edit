// JavaScript contract tests and the cross-language reference run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {Client,Level,LevelEditError,version} from '../sdk/javascript/index.mjs';

const require=createRequire(import.meta.url);
const api=require('../src/api.js');
const cjs=require('../sdk/javascript/index.js');
assert.equal(cjs.version,version);
const file=name=>new URL('../examples/'+name+'.json',import.meta.url);
const json=name=>JSON.parse(readFileSync(file(name),'utf8'));
const original=json('cinder.plan');
const level=await Level.load(file('cinder.plan'));
const client=new Client();
const layout=json('cinder.director'),combat=json('cinder.combat');
const patch=await level.patch(json('annex.patch').ops);
assert.deepEqual(patch,json('annex.patch'));
const next=await level.apply(patch);
const challenger=await level.recommend({layout});
const results={
  workbench:await client.workbench(await client.workbench(json('bypass.review'))),
  design:await client.design(json('ember.brief')),
  world:await client.world(json('tide.world')),capabilities:await client.capabilities(),schema:await client.schema('plan'),
  validate:await level.validate(),inspect:await level.inspect(),compile:await level.compile(),
  revision:await level.revision(),apply:next.source,compare:await level.compare(next),
  export:await level.export(),review:await client.level(json('bypass.plan')).review(json('bypass.run')),
  direct:await level.direct({style:'light'}),encounters:await level.encounters(layout),
  combat:await level.combat(combat),debrief:await level.debrief(combat),
  rewind:await level.rewind(combat,5),pathfind:await level.pathfind({via:[1,13],layout}),
  simulate:await level.simulate({agents:1000,seed:42}),balance:await level.balance({layout,target:35}),
  evolve:await level.evolve({layout,generations:1,pace:20}),
  prove:await level.prove({layout}),recommend:challenger,versus:await level.versus(layout,challenger)
};
assert.deepEqual(Object.keys(results).sort(),results.capabilities.operations.slice().sort());
for(const format of ['godot','three','glb'])assert.equal((await level.export({format})).target,format);
assert.deepEqual((await level.export({format:'glb',summary:true})).blender.spawn,[29,-33,1.55]);
assert.equal(results.simulate.wins,393);
assert.deepEqual(results.prove.proposed,challenger);
assert.deepEqual(results.prove.validation,results.versus.validation);
const preview=await level.preview(patch);
assert.equal(preview.revision,results.compare.after.revision);
assert.deepEqual(preview.cells,results.compare.cells);
assert.equal(preview.revision,await next.revision());
assert.deepEqual(level.source,original);
assert.deepEqual(JSON.parse(JSON.stringify(level)),original);
const edited=level.source;
const snapshot=new cjs.Level(edited);
edited.rooms[0][0]=99;
assert.deepEqual(snapshot.source,original);
assert.deepEqual(level.source,original);
assert.deepEqual(Level.fromJSON(JSON.stringify(original)).source,original);
await assert.rejects(next.apply(patch),e=>e instanceof LevelEditError&&e.code==='STALE'&&e.reply.exit===1);
await assert.rejects(level.simulate({seed:-1}),e=>e.code==='RANGE'&&e.reply.exit===2);
assert.throws(()=>level.request('inspect',{map:edited}),TypeError);
assert.throws(()=>client.request('inspect',{op:'compile'}),TypeError);
const invalid={format:'le/1',name:'Blocked',rows:['#####','#S#E#','#####']};
await assert.rejects(new Level(invalid).validate(),e=>e.code==='EXIT_BLOCKED'&&e.reply.report.ok===false);
const q=JSON.parse(readFileSync(0,'utf8'));
const pending=client.batch(q);
q[0].map.name='mutated after submit';
const replies=await pending;
assert.equal(replies[0].receipt,(await api.run({...q[0],map:original})).receipt);
assert.deepEqual(await client.batch([]),[]);
assert.deepEqual(await level.request('inspect',{id:'first'}),replies[0]);
assert.equal(replies.slice(0,-4).filter(r=>!r.ok).length,4);
assert.deepEqual(replies.slice(-4).map(r=>r.ok?r.op:r.issues[0].code),['workbench','workbench','MISMATCH','COHORT']);
assert.deepEqual(await client.call('validate',{map:original}),results.validate);
console.log(JSON.stringify({results,replies}));
