// Apache-2.0 · Compare the compressed exit graph against a cell-by-cell search.
const assert=require('node:assert/strict');
const World=require('../src/world.js'),api=require('../src/api.js');
const {Client}=require('../sdk/javascript/index.js');
const tide=require('../examples/tide.world.json'),solution=require('../examples/tide.journey.json');
const copy=structuredClone;
const issue=code=>e=>e.issue?.code===code;
function shortest(w){
  const ids=w.levels.map(l=>l.id),maps=w.levels.map(({map})=>{
    const cells=map.rows.join('');
    return {cells,width:map.rows[0].length,start:cells.indexOf('S'),exit:cells.indexOf('E'),
      need:Number(cells.includes('a'))+2*Number(cells.includes('b'))};
  });
  // Keep local relay bits for the current map. Every previously exited map
  // had all its bits, including when its start is revisited through a cycle.
  const queue=[],seen=new Set();
  function add(i,p,mask,passes,steps){
    const key=[i,p,mask,passes].join('/');
    if(!seen.has(key)){seen.add(key);queue.push({i,p,mask,passes,steps});}
  }
  const start=ids.indexOf(w.start);
  add(start,maps[start].start,0,0,0);
  let best=Infinity;
  for(const {i,p,mask,passes,steps} of queue){
    const m=maps[i];
    if(p===m.exit){
      if(ids[i]===w.finish)best=Math.min(best,steps);
      continue;
    }
    for(const delta of [-m.width,1,m.width,-1]){
      const n=p+delta,t=m.cells[n];
      if('#~'.includes(t)||t==='A'&&!(mask&1)||t==='B'&&!(mask&2)||t==='E'&&mask!==m.need)continue;
      add(i,n,mask|(t==='a'?1:t==='b'?2:0),passes,steps+1);
      if(t==='E'){
        const earned=passes|1<<i;
        for(const link of w.links)if(link.from===ids[i]&&link.requires.every(k=>earned&1<<ids.indexOf(k))){
          const j=ids.indexOf(link.to);
          add(j,maps[j].start,earned&1<<j?maps[j].need:0,earned,steps+1);
        }
      }
    }
  }
  return best;
}

(async()=>{
  const kit=await World.prepare(tide),first=kit.review(),won=kit.review(solution);
  assert.deepEqual(first.solution,solution);
  assert.equal(shortest(tide),125);
  assert.equal(won.steps,125);assert(won.complete);
  assert.equal(won.remaining,0);assert.equal(won.progress[0].visits,3);
  assert.deepEqual(won.progress.map(p=>p.relays),[1,2,3,3]);
  assert.deepEqual(won.passes,['Transit','Coolant','Power','Beacon']);
  const partial=copy(solution);
  partial.legs.length=3;partial.legs[2].walk='';
  const back=kit.review(partial);
  assert.equal(back.route.length,16);assert.equal(back.steps+back.remaining,125);
  assert.deepEqual(back.exits[2].missing,['Power']);
  assert.equal(back.progress[0].relays,1);
  const reverse=copy(solution);
  [reverse.legs[1],reverse.legs[3]]=[reverse.legs[3],reverse.legs[1]];
  assert(kit.review(reverse).complete);
  const checkpoint=copy(first.journey);
  checkpoint.legs[0].walk='EESS';
  const restored=await new Client().world(tide,checkpoint);
  assert.deepEqual(restored.at,[3,5]);assert.equal(restored.progress[0].relays,1);
  assert.deepEqual(restored.passes,[]);
  function invalid(change,code){
    const bad=copy(solution);change(bad);assert.throws(()=>kit.review(bad),issue(code));
  }
  invalid(x=>x.legs.splice(1,4),'JOURNEY_LINK');
  invalid(x=>x.legs[0].walk='','JOURNEY_EXIT');
  invalid(x=>x.legs[0].walk+='S','JOURNEY_MOVE');
  invalid(x=>x.legs[0].walk='E'.repeat(16),'JOURNEY_MOVE');
  invalid(x=>x.legs[0].walk='EEE!','JOURNEY_WALK');
  invalid(x=>x.legs[0].level='pump','JOURNEY_START');
  invalid(x=>x.legs.push({level:'hub',walk:''}),'JOURNEY_LINK');
  invalid(x=>x.passes=['Power'],'WORLD_FIELDS');
  invalid(x=>x.base='0'.repeat(64),'STALE');
  invalid(x=>x.legs[0].walk='N'.repeat(80001),'JOURNEY_LIMIT');
  const changed=copy(tide);changed.levels[1].map.survey={minSteps:5};
  assert.throws((await World.prepare(changed)).review.bind(null,solution),issue('STALE'));
  async function reject(change,code){
    const bad=copy(tide);change(bad);await assert.rejects(World.prepare(bad),issue(code));
  }
  await reject(w=>w.links[4].requires.push('beacon'),'WORLD_LOCKED');
  await reject(w=>w.levels[0].map.survey={minSteps:21},'WORLD_MAP');
  await reject(w=>w.levels[1].id='hub','WORLD_ID');
  await reject(w=>w.levels[0].pass='power','WORLD_PASS');
  await reject(w=>w.links[1].to='void','WORLD_REFERENCE');
  await reject(w=>w.links.push(w.links[0]),'WORLD_LINK');
  await reject(w=>w.links.push({from:'pump',to:'beacon',requires:['beacon']}),'WORLD_LINK');
  await reject(w=>{w.links.pop();w.links.push({from:'hub',to:'beacon',requires:[]});w.links.splice(2,1);},'WORLD_TRAP');
  await reject(w=>{w.links[4].requires=[];w.links.splice(1,1);},'WORLD_UNREACHABLE');
  const pending=copy(tide),task=World.prepare(pending);
  pending.levels.length=0;
  assert.equal((await task).base,kit.base);
  // Both routes are legal. The solver must prefer the shorter branch even
  // though it is listed second and includes an extra transition.
  const tiny=(id,row)=>({id,pass:id,map:{format:'le/1',name:id,rows:['#'.repeat(row.length),row,'#'.repeat(row.length)]}});
  const branch={format:'le-world/1',name:'Fork',start:'s',finish:'e',
    levels:[tiny('s','#S.E#'),tiny('long','#S.........E#'),tiny('a','#S.E#'),tiny('b','#S.E#'),tiny('e','#S.E#')],
    links:[['s','long'],['long','e'],['s','a'],['a','b'],['b','e']].map(([from,to])=>({from,to,requires:[]}))};
  assert.equal((await World.prepare(branch)).review().optimalSteps,8);
  let seed=16;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let k=0;k<1000;k++){
    const w=copy(tide);
    for(const l of w.levels){
      const floor='.'.repeat(random(7));
      const row='#S'+floor+['.aAE#','.bBE#','..E#','.baABE#'][random(4)];
      l.map=tiny(l.id,row).map;
    }
    if(random(2))w.links.push({from:'pump',to:'turbine',requires:[]});
    if(random(2))w.links.push({from:'turbine',to:'pump',requires:[]});
    if(random(2))w.links[4].requires.pop();
    if(random(2))w.links.reverse();
    const test=await World.prepare(w),proof=test.review(),finish=test.review(proof.solution);
    assert.equal(finish.steps,shortest(w));assert(finish.complete);
    assert.equal(finish.steps,proof.remaining);
  }
  const reply=await api.run({api:api.version,op:'world',world:tide,journey:solution});
  assert.deepEqual(reply.result,won);
  console.log('World Builder passed · 1,000 cell-level comparisons, 125 steps, both orders, traps and save replay');
})().catch(e=>{console.error(e);process.exitCode=1;});
