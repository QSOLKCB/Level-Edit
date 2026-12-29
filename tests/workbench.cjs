// Replay saved evidence, including rejected controls, through public entry points.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const api=require('../src/api.js');
const repair=require('../examples/bypass.review.json'),design=require('../examples/ember.review.json');
const request=review=>({api:api.version,op:'workbench',review});
const run=review=>api.run(request(review));
function cli(review,exit=0){
  const result=spawnSync(process.execPath,['cli/level-edit.cjs','workbench','-','--compact'],
    {input:JSON.stringify(review),encoding:'utf8'});
  assert.equal(result.status,exit,result.stderr+result.stdout.slice(0,280));
  return JSON.parse(result.stdout);
}
async function reject(review,code,exit){
  const reply=await run(review);
  assert.equal(reply.exit,exit);
  assert.equal(reply.issues[0].code,code);
  assert(!reply.ok&&!reply.receipt&&!reply.result);
  assert.deepEqual(cli(review,exit),reply);
}
async function capture(review){
  const original=structuredClone(review);
  const saved=cli(review);
  assert.equal(saved.result.format,'le-workbench/1');
  assert.deepEqual(saved,await run(review));
  const bundle=saved.result;
  assert.deepEqual(bundle.request,original);
  assert.deepEqual(review,original);
  assert.equal(bundle.steps.find(s=>s.id===review.id).receipt,(await api.run(review)).receipt);
  assert.equal(new Set(bundle.steps.map(s=>s.id)).size,bundle.steps.length);
  const replay=await run(bundle);
  assert.deepEqual(replay.result,bundle);
  assert.deepEqual(cli(bundle),replay);
  assert.notEqual(saved.receipt,replay.receipt);
  return bundle;
}
async function main(){
  const bundle=await capture(repair);
  assert.equal((await run(bundle)).receipt,'59cb700e4dc41ad1aad78b3d847b83bbfd75e6a8cbbc7949e2b5d8a22786c01f');
  const {steps,evidence:e}=bundle;
  assert.deepEqual(steps.map(s=>s.op),['validate','apply','apply','inspect','direct','simulate']);
  assert.deepEqual(steps[0].issues.map(i=>i.code),['TOO_SHORT','BYPASS']);
  assert.equal(steps[0].exit,1);
  assert(!steps[0].receipt);
  assert(steps.slice(1).every(s=>s.exit===0&&s.receipt.length===64));
  assert.deepEqual([e.before.steps,e.after.steps],[14,20]);
  assert.equal(e.before.sourceRevision,repair.patch.base);
  assert.deepEqual(e.budget,{limit:64,used:1});
  const map=(await api.run(repair)).result;
  const layout=await api.run({api:api.version,op:'direct',map,id:steps[4].id,style:'standard'});
  assert.equal(layout.receipt,steps[4].receipt);
  const sim={api:api.version,op:'simulate',id:steps[5].id,map,layout:layout.result,agents:24,seed:101};
  assert.equal(steps[5].receipt,(await api.run(sim)).receipt);
  assert.equal(e.simulation.wins,22);
  const blocked={format:'le/1',name:'Hall',rows:['#####','#S#E#','#####']};
  const base=(await api.run({api:api.version,op:'revision',map:blocked})).result;
  const opened=await capture({...repair,id:'workbench/apply',map:blocked,
    patch:{format:'patch/1',base,ops:[['tile',2,1,'.']]}});
  assert.equal(opened.evidence.before.steps,null);
  assert.equal(opened.evidence.after.steps,2);
  assert.deepEqual([e.simulation.seed,e.simulation.agents],[101,24]);
  assert.equal(e.after.mapRevision,e.simulation.base);
  assert.equal(e.after.sourceRevision,await require('../src/architect.js').revision((await api.run(repair)).result));
  const ember=await capture(design);
  assert.equal((await run(ember)).receipt,'57ade092dd445911d3d03a6a9f8732e37b485c180c110680a9b4fa5f02582149');
  assert.deepEqual(ember.steps.map(s=>s.op),['design','world']);
  assert.deepEqual(ember.evidence.budget,{limit:6,used:6,rejected:2,repairs:3});
  assert.equal(ember.evidence.selected.trial,2);
  assert.equal(ember.evidence.selected.base,require('../examples/ember.expedition.json').journey.base);
  assert.equal(ember.evidence.trials[1].repair.parent,1);
  assert.equal(ember.evidence.trials.filter(t=>t.rejected).length,2);
  assert.equal(ember.evidence.validation.wins,7);
  const alternate=await capture({...design,validationSeed:20001});
  assert.deepEqual(ember.evidence.trials,alternate.evidence.trials);
  assert.equal(alternate.evidence.validation.wins,6);
  assert.notEqual(ember.steps[0].receipt,alternate.steps[0].receipt);
  const empty=await capture({...design,brief:{...design.brief,minSteps:6144,budget:1}});
  assert.equal(empty.evidence.selected,null);
  assert.equal(empty.evidence.validation.simulations,0);
  assert.equal(empty.steps.length,1);
  for(const change of [b=>b.steps.pop(),b=>b.steps[0].issues.pop(),b=>b.steps[1].receipt='0'.repeat(64),
    b=>b.request.id='other',b=>b.evidence.after.steps++,b=>b.extra=true,b=>delete b.evidence]){
    const altered=structuredClone(bundle);
    change(altered);
    await reject(altered,'MISMATCH',1);
  }
  await reject({...repair,patch:{...repair.patch,base:'0'.repeat(64)}},'STALE',1);
  await reject({...design,validationSeed:101},'COHORT',2);
  const {validationSeed,...implicit}=design;
  const defaults=await api.run(implicit),explicit=await api.run(design);
  assert.deepEqual(defaults.result,explicit.result);
  assert.notEqual(defaults.receipt,explicit.receipt);
  const {dryRun,...implicitApply}=repair;
  await reject(implicitApply,'REVIEW',2);
  await reject({...repair,patch:{...repair.patch,ops:[['tile',0,0,'#']]}},'BOUNDS',1);
  await reject({...repair,patch:{...repair.patch,ops:[['name','Still broken']]}},'TOO_SHORT',1);
  await reject(implicit,'REVIEW',2);
  await reject({...repair,dryRun:true},'REVIEW',2);
  await reject(request(repair),'REVIEW',2);
  await reject({...repair,id:''},'ID',2);
  await reject({...repair,script:'no'},'FIELD',2);
  await reject(null,'REVIEW',2);
  console.log('Workbench · Foundry 14 → 20, Ember trial 2, 7/24 and 6/24, empty shortlist and rejection parity');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
