// Apache-2.0 · exercise public entry points, not implementation details.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const api=require('../src/api.js'),engine=require('../src/engine.js');
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const source='examples/cinder.plan.json',map=read(source);
const layout=read('examples/cinder.director.json'),patch=read('examples/annex.patch.json');
const combat=read('examples/cinder.combat.json');
function cli(args,input='',status=0){
  const r=spawnSync(process.execPath,['cli/level-edit.cjs',...args],{input,encoding:'utf8',maxBuffer:4e6});
  assert.equal(r.status,status,args.join(' ')+' '+r.stderr+' '+r.stdout?.slice(0,300));
  return r;
}
const request=(op,args={})=>({api:api.version,op,...args});
const seen=new Set();
async function ok(op,args={}){
  const q=request(op,args);
  const reply=await api.run(q);
  assert.equal(reply.exit,0,JSON.stringify(reply.issues));
  assert.equal(reply.ok,true);assert.equal(reply.op,op);
  const canonical=require('../src/architect.js').canonical({request:q,result:reply.result});
  assert.equal(reply.receipt,createHash('sha256').update(canonical).digest('hex'));
  seen.add(op);
  return reply.result;
}
(async()=>{
  const info=await ok('capabilities');
  assert.equal(info.api,'1.0.0');assert.equal(info.cli,'2.8.0');
  assert.equal(cli(['--version']).stdout.trim(),info.cli);
  assert.deepEqual(JSON.parse(cli(['capabilities','--json']).stdout).result,info);
  for(const name of info.schemas){
    const doc=await ok('schema',{name});
    if(['request','response'].includes(name))assert.deepEqual(doc,read('schemas/'+name+'.json'));
    JSON.stringify(doc,(k,v)=>{if(k==='$ref')assert(Object.hasOwn(doc.$defs,v.slice(8)));return v;});
  }
  const bundle=await ok('workbench',{review:read('examples/bypass.review.json')});
  assert.deepEqual(await ok('workbench',{review:bundle}),bundle);
  const design=await ok('design',{brief:read('examples/ember.brief.json')});
  assert.deepEqual(JSON.parse(cli(['design','examples/ember.brief.json','--raw']).stdout),design);
  assert.deepEqual(design.candidates[0].expedition,read('examples/ember.expedition.json'));
  const campaign=await ok('world',{world:read('examples/tide.world.json')});
  assert.deepEqual(campaign.solution,read('examples/tide.journey.json'));
  assert.deepEqual(JSON.parse(cli(['world','examples/tide.world.json','--raw']).stdout),campaign);
  assert(JSON.parse(cli(['world','examples/tide.world.json','--journey','examples/tide.journey.json','--raw']).stdout).complete);
  const before=JSON.stringify(map);
  const revision=await ok('revision',{map});
  assert.equal(revision,patch.base);
  const summary=await ok('inspect',{map});
  assert.equal(summary.sourceRevision,revision);assert.equal(summary.mapRevision,layout.base);
  const other=await ok('apply',{map,patch});
  const delta=await ok('compare',{map,other});
  const dry=await ok('apply',{map,patch,dryRun:true});
  assert.deepEqual(dry.cells,delta.cells);assert.equal(dry.revision,delta.after.revision);
  assert.deepEqual(JSON.parse(cli(['apply',source,'-','--dry-run'],JSON.stringify(patch)).stdout).result,dry);
  const checked=await ok('validate',{map});
  assert.equal(checked.steps,76);
  const level=await ok('compile',{map});
  assert.equal(level.format,'le/1');
  const game=await ok('export',{map,format:'phaseone'});
  assert.equal(game.route,checked.route);
  assert.deepEqual(JSON.parse(cli(['export',source,'--raw','--format','phaseone']).stdout),game);
  assert.equal((await ok('review',{map:read('examples/bypass.plan.json'),run:read('examples/bypass.run.json')})).format,'le-review/1');
  assert.deepEqual(await ok('direct',{map}),layout);
  assert.deepEqual((await ok('encounters',{map,layout})).steps.length,77);
  const prefix=await ok('rewind',{map,combat,turn:5});
  assert.equal((await ok('combat',{map,combat:prefix})).player.turn,5);
  assert.equal((await ok('debrief',{map,combat})).recording.actions,combat.actions);
  const routes=await ok('pathfind',{map,layout,via:[1,13]});
  assert(routes.routes.some(r=>r.marked));
  const sample=await ok('simulate',{map,agents:1000,seed:42});
  assert.equal(sample.wins,393);assert.equal(sample.timeouts,0);assert.equal(sample.turns,59191);
  assert.deepEqual(JSON.parse(cli(['simulate',source,'--agents','1000','--seed','42']).stdout).result,sample);
  assert.equal((await ok('balance',{map,layout,target:35})).goal,35);
  const evolved=await ok('evolve',{map,layout,target:65,pace:20,seed:7,generations:1});
  assert.deepEqual(JSON.parse(cli(['evolve',source,'--layout','examples/cinder.director.json',
    '--seed','7','--generations','1','--target','65','--pace','20','--raw']).stdout),evolved);
  const proof=await ok('prove',{map,layout});
  const challenger=await ok('recommend',{map,layout});
  assert.deepEqual(proof.proposed,challenger);
  assert.deepEqual((await ok('versus',{map,layout,challenger})).validation,proof.validation);
  assert.deepEqual([...seen].sort(),info.operations.slice().sort());
  assert.equal(JSON.stringify(map),before);
  const snap=request('inspect',{map:structuredClone(map)});
  const pending=api.run(snap);
  snap.map.name='Changed';
  assert.deepEqual((await pending).result,summary);
  for(const [q,code] of [
    [null,'REQUEST'],[{op:'validate'},'VERSION'],[request('__proto__'),'OPERATION'],
    [request('validate',{map,input:true}),'FIELD'],[request('inspect'),'MISSING'],
    [request('apply',{map:other,patch}),'STALE'],[request('schema',{name:'constructor'}),'VALUE'],
    [request('pathfind',{map,via:[1,1],avoid:[2,2]}),'CONFLICT'],[request('simulate',{map,agents:1001}),'RANGE'],
    [request('simulate',{map,seed:-1}),'RANGE'],[request('simulate',{map,layout:null}),'FORMAT'],
    [request('validate',{map:'x'.repeat(100001)}),'LIMIT'],[request('prove',{map,target:11}),'VALUE'],
    [request('recommend',{map,layout:{...layout,units:[],zones:[]}}),'NO_IMPROVEMENT']
  ]){
    const r=await api.run(q);
    assert.equal(r.issues[0].code,code);assert(!r.ok&&[1,2].includes(r.exit));
  }
  const tiny={format:'le/1',name:'Test',rows:['#####','#S.E#','#####']};
  const blocked={...tiny,rows:['#####','#S#E#','#####']};
  const bad=cli(['validate','-','--raw'],JSON.stringify(blocked),1);
  assert.equal(bad.stdout,'');assert.equal(JSON.parse(bad.stderr).issues[0].code,'EXIT_BLOCKED');
  for(const args of [['compile'],['validate','missing.json'],['apply','-','-'],['simulate',source,'--agents','2x'],
      ['simulate',source,'--seed','1','--seed','2'],['schema','bad'],['validate','-'],['oops']]){
    assert.equal(JSON.parse(cli(args,'{',2).stdout).exit,2);
  }
  assert.equal(JSON.parse(cli(['request'],Buffer.from([255]),2).stdout).issues[0].code,'UTF8');
  const lines=fs.readFileSync('examples/requests.jsonl','utf8').trim().split('\n');
  const mixed=cli(['batch'],[lines[0],'{','z'.repeat(520000),JSON.stringify(request('validate',{map:blocked})),lines[1]].join('\r\n'),2);
  const responses=mixed.stdout.trim().split('\n').map(x=>JSON.parse(x));
  assert.deepEqual(responses.map(r=>r.exit),[0,2,2,1,0]);
  assert.deepEqual(responses.map(r=>r.id),['one',null,null,null,'two']);
  assert.equal(responses[2].issues[0].code,'LIMIT');
  assert.deepEqual(responses[4],await api.run(JSON.parse(lines[1])));
  // Exercise buffering, backpressure and engine equivalence across many records.
  const cases=Array.from({length:1000},(_,i)=>{
    const w=5+i%44;
    const row='#S'+'.'.repeat(w-4)+'E#';
    return request('validate',{id:'map-'+i,map:{...tiny,name:'Loop '+i,rows:['#'.repeat(w),row,'#'.repeat(w)]}});
  });
  const replies=cli(['batch'],cases.map(q=>JSON.stringify(q)).join('\n')+'\n').stdout.trim().split('\n');
  assert.equal(replies.length,1000);
  for(const [i,q] of cases.entries()){
    const row=JSON.parse(replies[i]);
    assert.equal(row.id,q.id);assert.deepEqual(row.result,engine.check(q.map));assert.equal(row.result.steps,2+i%44);
  }
  console.log('Interface passed · '+seen.size+' operations · 1,000 ordered requests · 1,000 seeded fights · schema and receipt checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
