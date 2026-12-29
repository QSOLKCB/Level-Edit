// Apache-2.0 · The comparator must agree with an uninterrupted engine run.
const assert=require('node:assert/strict');
const D=require('../src/director'),C=require('../src/combat'),P=require('../src/proving');
const Decision=require('../src/decision'),F=require('../src/pathfinder');
const map=require('../examples/cinder.plan.json'),layout=require('../examples/cinder.director.json');

async function main(){
  const kit=await D.prepare(map),report=P.analyse(kit,layout);
  const files=P.pair(kit,report,0,208),saved=structuredClone(files);
  const diff=Decision.compare(kit,files);
  assert.deepEqual(diff.state,{turn:0,unit:5,key:'hp',left:70,right:115});
  assert.deepEqual(diff.response,{turn:68,unit:5,key:'charge',left:1,right:0});
  assert.equal(diff.impact.turn,69);
  assert.equal(diff.impact.key,'hp');
  assert.deepEqual(diff.command,{turn:73,left:null,right:'s4'});
  assert.equal(diff.end,92);
  assert.deepEqual(diff.pair.map(({summary:s})=>[s.turns,s.hp,s.status]),[[72,0,'lost'],[92,68,'won']]);
  const blocked=diff.seek(67)[0];
  assert.deepEqual(blocked.cover,[[5,7]]);
  assert.deepEqual(blocked.rays[0].block,[5,6]);
  const hit=diff.seek(69);
  for(const [i,s] of hit.entries()){
    assert.deepEqual(s.frame.at,[4,8]);
    assert.equal(s.frame.action,'r');
    assert.equal(s.frame.hp,i?43:21);
    assert.deepEqual(s.frame.ammo,[[6,12],[1,8]]);
    assert.deepEqual(s.cover,[]);
    assert.deepEqual(s.rays[0],{unit:5,kind:i?'heavy':'sentry',from:[5,2],range:i?5:7,
      distance2:37,block:null,seen:i===0,charge:0,damage:i?0:22});
  }
  assert.equal(diff.seek(72)[0].rays[0].damage,21); // capped fatal damage
  assert(diff.seek(73)[0].held);
  assert(!diff.seek(73)[1].held);
  for(const t of [-1,0.1,93,NaN])assert.throws(()=>diff.seek(t),RangeError);
  for(const t of [-1,1.5,72,73,92])assert.throws(()=>diff.branch(0,t),e=>e.issue?.code==='TURN');
  assert.throws(()=>diff.branch(1,92),e=>e.issue?.code==='TURN');
  for(const side of [0,1]){
    // Snapshot independent uninterrupted playback, then seek in both directions.
    const states=[];
    C.replay(kit,files[side],({p,bots},cmd)=>{
      states.push(structuredClone({p,bots,cmd}));
    });
    const last=states.length-1;
    for(const t of [0,68,69,70,last,0,92,69,...states.keys()]){
      const {frame:f}=diff.seek(t)[side];
      const {p,bots,cmd}=states[Math.min(t,last)];
      assert.deepEqual([f.turn,f.action,f.hp,f.mask,f.status,f.end],[p.turn,cmd,p.hp,p.mask,p.status,p.log.length]);
      assert.deepEqual(f.at,[p.pos%kit.g.w,Math.floor(p.pos/kit.g.w)]);
      assert.deepEqual(f.ammo,p.ammo.map(a=>[a.mag,a.reserve]));
      assert.deepEqual(f.triggers,p.triggers);
      assert.deepEqual(f.drones,bots.filter(b=>b.hp&&b.at).map(b=>({unit:b.id+1,at:b.at,hp:b.hp,
        charge:b.charge,clock:b.clock,rest:b.rest,lock:b.kind==='heavy'&&b.charge?[b.lock%kit.g.w,Math.floor(b.lock/kit.g.w)]:null})));
      if(p.status!=='live')continue;
      const branch=diff.branch(side,t);
      assert.equal(branch.actions,p.log);
      const next=C.replay(kit,branch);
      assert.deepEqual([next.p,next.bots],[p,bots]);
    }
    const fork=diff.branch(side,70);
    assert(fork.actions.endsWith('s4'));
    fork.layout.units.pop();fork.settings.power=50;
    assert.deepEqual(diff.branch(side,0),{...saved[side],actions:''});
    const same=Decision.compare(kit,[files[side],files[side]]);
    for(const key of ['state','response','impact','command'])assert.equal(same[key],null);
    for(const t of [0,69,last]){
      const [a,b]=same.seek(t);
      assert.deepEqual(a,b);
    }
  }
  assert.deepEqual(files,saved);
  // The command comparison is symmetric and distinguishes two actual commands
  // from an unpaired tail. Imported alternatives can contain different units.
  assert.deepEqual(Decision.compare(kit,files.slice().reverse()).command,{turn:73,left:'s4',right:null});
  assert.deepEqual(Decision.compare(kit,P.pair(kit,report,0,207)).command,{turn:73,left:'N',right:'s4'});
  const empty={...files[0],actions:'',layout:{...layout,units:[]}};
  const extra=Decision.compare(kit,[empty,{...empty,actions:'.'}]);
  assert.deepEqual(extra.command,{turn:1,left:null,right:'.'});
  assert.equal(extra.state,null);
  assert.throws(()=>extra.branch(0,1));
  assert.equal(Decision.compare(kit,[empty,files[0]]).state.unit,2);
  assert.throws(()=>Decision.compare(kit,[files[0],{...files[1],actions:files[1].actions+'.'}]));
  assert.throws(()=>Decision.compare(kit,[files[0],{...empty,layout:{...layout,base:'0'.repeat(64)}}]));
  const paths=F.analyse(kit,layout);
  assert.deepEqual([paths.firstSeed,paths.count,paths.routes[0].wins,paths.routes[2].wins],[101,24,10,21]);
  const {first,count,routes}=report.validation;
  assert.deepEqual([first,count,routes[0].before.wins,routes[0].after.wins],[201,24,6,12]);
  console.log('Deciding Turn passed · spawn, response 68, hit 69, shared commands through 72, branches, seek and self comparison');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
