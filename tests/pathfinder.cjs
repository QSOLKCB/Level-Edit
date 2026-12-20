const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const P=require('../src/pathfinder'),C=require('../src/combat'),L=require('../src/engine');
const D=require('../src/director'),T=require('../src/playtester');
const map=require('../examples/cinder.plan.json'),file=require('../examples/cinder.combat.json');

// Independent unweighted oracle. Don't call the game's move or blocked helpers.
function oracle(g,mode,tile){
  if(mode==='avoid'&&tile===g.start)return null;
  const q=[[g.start,0,g.start===tile,0]],seen=new Set();
  for(let i=0;i<q.length;i++){
    const [pos,mask,via,steps]=q[i],key=[pos,mask,via].join('/');
    if(seen.has(key))continue;
    seen.add(key);
    if(pos===g.exit){
      if(mode==='avoid'||via)return steps;
      continue;
    }
    for(const d of [1,-1,g.w,-g.w]){
      const p=pos+d,t=g.cells[p];
      if(mode==='avoid'&&p===tile||'#~'.includes(t)||t==='E'&&mask!==g.need||
        t==='A'&&!(mask&1)||t==='B'&&!(mask&2))continue;
      q.push([p,mask|(t==='a'?1:t==='b'?2:0),via||p===tile,steps+1]);
    }
  }
  return null;
}
(async()=>{
  const k=await D.prepare(map),{layout,settings}=file,original=JSON.stringify(file);
  const base=P.analyse(k,layout,settings);
  assert.deepEqual(base.routes.map(r=>[r.steps,r.wins,r.gained,r.lost]),[[76,10,0,0],[76,3,0,7],[84,21,11,0],[94,21,11,0]]);
  assert.deepEqual(base.routes[1].order,['a','b']);
  assert.deepEqual(base.routes[2].clears,{cautious:8,balanced:8,rushing:5});
  assert.equal(base.routes[2].exposed,26);
  assert.equal(k.route,base.routes[0].route);
  const mark={mode:'via',at:[1,13]},pinned=P.analyse(k,layout,settings,mark);
  assert.deepEqual(pinned.routes.slice(0,4),base.routes);
  assert.equal(pinned.routes[4].marked,true);
  assert.equal(pinned.routes[4].wins,14);
  for(const row of pinned.routes){
    const review=await T.review(map,P.walk(k,row));
    assert.equal(review.complete,true);assert.equal(review.steps,row.steps);
    assert.equal(row.wins,base.routes[0].wins+row.gained-row.lost);
    for(let i=0;i<200;i++){
      const trial=C.simulate({...k,route:row.route},layout,settings,101+i);
      const replay=C.replay(k,trial.save());
      assert.deepEqual(replay.p,trial.p);
      if(i<24)assert.equal(row.outcomes[i],trial.p.status);
      const moves=trial.p.log.replace(/[^NESW]/g,'');
      assert(row.route.startsWith(moves));
      if(trial.p.status==='won')assert.equal(moves,row.route);
    }
  }
  assert.equal(JSON.stringify(file),original);
  assert.throws(()=>P.analyse(k,{...layout,base:'wrong'}));
  assert.throws(()=>P.analyse(k,layout,{power:1,armour:200}));
  const lane=await D.prepare({format:'le/1',name:'Exit ends play',rows:['#########','#S...E..#','#########']});
  const bare={format:'le-director/1',base:lane.base,units:[],zones:[]};
  assert.throws(()=>P.pin(lane.g,'via',[6,1]),/No complete/);
  assert.throws(()=>P.pin(lane.g,'avoid',[3,1]),/No complete/);
  assert.throws(()=>P.pin(lane.g,'via',[0,1]),/walkable/);
  for(const bad of [[-1,1],[9,1],[2.5,1],null,['2',1]])assert.throws(()=>P.pin(lane.g,'via',bad));
  const one=P.analyse(lane,bare,undefined,{mode:'via',at:[3,1]});
  assert.equal(one.routes.length,1);assert.equal(one.routes[0].marked,true);assert.equal(one.routes[0].wins,24);
  const gated=await D.prepare({format:'le/1',name:'Forced order',rows:['#########','#SaAbB.E#','#########']});
  assert.equal(P.candidates(gated,{...bare,base:gated.base}).length,1);
  const worlds=[k.g,lane.g,gated.g,L.world(L.compile(require('../examples/lock.plan.json'))),
    L.world(L.compile(require('../examples/bypass.plan.json')))];
  let checks=0;
  for(const g of worlds)for(let i=0;i<g.cells.length;i++){
    if('#~'.includes(g.cells[i]))continue;
    const at=[i%g.w,Math.floor(i/g.w)];
    for(const mode of ['via','avoid']){
      const expected=oracle(g,mode,i);
      if(expected===null)assert.throws(()=>P.pin(g,mode,at),e=>e.issue.code==='NO_ROUTE');
      else{
        const route=P.pin(g,mode,at);
        assert.equal(route.length,expected);
        assert.equal(L.trace(g,route).some(([x,y])=>x+y*g.w===i),mode==='via');
      }
      checks++;
    }
  }
  const cli=(args,input=file)=>spawnSync(process.execPath,['tools/check.cjs','--paths','examples/cinder.plan.json',...args],
    {input:JSON.stringify(input),encoding:'utf8'});
  assert.deepEqual(JSON.parse(cli(['via','1','13']).stdout),pinned);
  assert.deepEqual(JSON.parse(cli([],layout).stdout),base);
  assert.deepEqual(JSON.parse(cli(['avoid','14','12','examples/cinder.combat.json']).stdout),
    P.analyse(k,layout,settings,{mode:'avoid',at:[14,12]}));
  assert.equal(cli(['avoid','14','16']).status,1);
  assert.equal(cli(['via','3']).status,2);
  assert.equal(cli([],{...file,actions:file.actions+'N'}).status,1);
  console.log('Pathfinder passed · '+checks+' independent tile checks · 1,000 combat replays · paired seeds and CLI');
})().catch(e=>{console.error(e);process.exitCode=1;});
