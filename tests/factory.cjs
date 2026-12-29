const assert=require('node:assert/strict');
const {Client}=require('../sdk/javascript/index.js');
const generate=require('../src/generator.js');
const engine=require('../src/engine.js');
const {canonical}=require('../src/architect.js');
const {createHash}=require('node:crypto');
const api=require('../src/api.js');
const example=require('../examples/factory.json');
const map=require('../examples/cinder.plan.json');
const client=new Client();
const hash=value=>createHash('sha256').update(canonical(value)).digest('hex');

let finished=false;
process.on('exit',()=>{if(!finished)process.exitCode=1;});
(async()=>{
  for(let i=0;i<1000;i++){
    const size=['compact','standard','large'][i%3],plan=generate(i,size);
    const report=engine.check(plan);
    assert(report.ok,JSON.stringify([i,report.issues]));
    assert.equal(plan.survey.checkpoints.length,2);
    const world=engine.world(engine.compile(plan));
    const path=engine.trace(world,report.route);
    assert.deepEqual(path.map(([x,y])=>world.cells[y*world.w+x]).filter(t=>'AB'.includes(t))
      .filter((t,i,a)=>a.indexOf(t)===i),['A','B']);
    assert.deepEqual(plan,generate(i,size));
  }
  const {result:full,stats}=await client.benchmark({...example,count:32,agents:4},{workers:3});
  assert(stats.matched&&stats.serial.tasksPerSecond>0&&stats.parallel.tasksPerSecond>0);
  assert.equal(stats.parallel.workers,3);
  assert.equal(full.summary.accepted,32);
  assert.equal(full.summary.agents,128);
  assert.equal(new Set(full.rows.map(r=>engine.compile(r.map).rows.join(''))).size,32);
  for(const [i,{index,map,layout,reply,digest}] of full.rows.entries()){
    assert.equal(index,i);
    assert.deepEqual(reply,await api.run({api:api.version,op:'simulate',map,layout,seed:42+i,agents:4}));
    assert.equal(digest,hash({jobId:full.jobId,index,payload:{map,layout,reply}}));
  }
  const job={format:example.format,mode:'simulate',count:1000,seed:42,agents:1,map};
  const serial=await client.factory(job);
  const parallel=await client.factory(job,{workers:4});
  assert.deepEqual(parallel.result,serial.result);
  assert.equal(serial.result.summary.wins,393);
  assert.equal(serial.result.summary.turns,59191);
  assert.equal(serial.result.receipt,hash({jobId:serial.result.jobId,rows:serial.result.rows.map(r=>r.digest)}));
  console.log('Factory · 1,000 plans and 1,000 identical ordered simulations',serial.result.receipt);
  console.log('Tasks per second, serial and four workers',serial.stats.tasksPerSecond,parallel.stats.tasksPerSecond);
  const wrapped=await client.factory({...job,count:2,seed:4294967295,agents:3});
  assert.deepEqual(wrapped.result.rows.map(r=>r.reply.result.seed),[4294967295,2]);
  const controller=new AbortController();
  const paused=await client.factory(full.job,{workers:3,signal:controller.signal,onProgress:p=>{
    if(p.done===4)controller.abort();
  }});
  assert(paused.result.rows.length>=4&&paused.result.rows.length<=6);
  assert(!paused.result.complete);
  const reused=new Set(paused.result.rows.map(r=>r.index));
  const resumed=await client.factory(full.job,{previous:paused.result,workers:2,onProgress:p=>assert(!reused.has(p.index))});
  assert.deepEqual(resumed.result,full);
  assert.equal(resumed.stats.reused,reused.size);
  const mixed={format:job.format,mode:'requests',requests:[
    {api:api.version,op:'inspect',map,id:'α'},
    {api:api.version,op:'validate',map:{},id:'bad'},
    {op:'bad'},null,{api:api.version,op:'capabilities'}
  ]};
  const replies=await client.batch(mixed.requests);
  const trial=await client.factory(mixed,{workers:2});
  assert.deepEqual(trial.result.rows.map(r=>r.reply),replies);
  assert.equal(trial.result.summary.rejected,3);
  for(const invalid of [{count:0},{count:1001},{agents:0},{seed:-1},{seed:0x100000000},
    {size:'other'},{mode:'bad'},{style:'bad'},{x:1},{agents:NaN}]){
    await assert.rejects(client.factory({...example,...invalid}));
  }
  await assert.rejects(client.factory(example,{workers:9}));
  await assert.rejects(client.benchmark({...example,count:1}));
  await assert.rejects(client.factory({...full.job,seed:4},{previous:paused.result}));
  for(const change of [p=>p.job.seed++,p=>p.summary.wins++,p=>p.complete=true,p=>p.receipt='0'.repeat(64)]){
    const previous=structuredClone(paused.result);
    change(previous);
    await assert.rejects(client.factory(full.job,{previous}),e=>e.issue.code==='FACTORY');
  }
  paused.result.rows[0].map.name='corrupt';
  await assert.rejects(client.factory(full.job,{previous:paused.result}));
  finished=true;
  console.log('Factory · worker pause, resume, API rows, bounds, receipts and changed inputs passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
