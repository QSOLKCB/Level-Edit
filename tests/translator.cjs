const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {phaseOne,fragment}=require('../src/translator.js');
const Level=require('../src/engine.js');
const cinder=require('../examples/cinder.plan.json');
const lock=require('../examples/lock.plan.json');
const data=phaseOne(cinder);
assert.deepEqual(data,phaseOne(Level.compile(cinder)));
assert.deepEqual(data.spawn,[29000,33000,'N']);
assert.equal(data.events.replaceAll('.',''),'baAE');
// Exact file consumed by the PhaseOne replay test.
assert.equal(createHash('sha256').update(JSON.stringify(data,null,2)+'\n').digest('hex'),
 '868453dd34e6caff4be2a349b34ae2b0dfe3af77d85528ca2a224dc32bbe55b7');
assert.equal(phaseOne(lock).events.replaceAll('.',''),'aAbBE');
assert.throws(()=>phaseOne(require('../examples/bypass.plan.json')));
assert.throws(()=>phaseOne({format:'le/1',name:'Loop',rows:['######','#SAaE#','######']}));
const lane=phaseOne({format:'le/1',name:'炉 · Δ',rows:['########','#SaA.E~#','########']});
assert.deepEqual(lane.spawn,[3000,3000,'E']);
assert.equal(lane.edges,'2aaa');
assert.equal(lane.events,'aA.E');
assert.deepEqual(JSON.parse(Buffer.from(fragment(lane).slice(4),'base64')),lane);
console.log('PhaseOne translation, fixtures, proof, Unicode and refusal cases passed');
require('./exporter.cjs')().catch(e=>{console.error(e);process.exitCode=1;});
