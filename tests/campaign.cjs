// Apache-2.0 · Generate independent, turn-by-turn reference data for Godot.
const assert=require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {Client}=require('../sdk/javascript/index.js');
const W=require('../src/world.js'),api=require('../src/api.js');
const demo=require('../examples/current.world.json'),win=require('../examples/current.journey.json');
const ember=require('../examples/ember.expedition.json');
const read=name=>require('../examples/'+name+'.json');
function snapshot(r){
  const c=r.combat;
  return [r.level,...r.at,r.complete,r.progress.map(p=>[p.visits,p.relays,p.cleared]),
    ...(c?[c.status,c.hp,c.slot,c.turns,c.spent,c.kills,...c.ammo.flatMap(a=>[a.mag,a.reserve]),
      c.targets.map(t=>t.id),c.bots.map(b=>[b.hp,b.at,b.clock,b.charge,b.rest])]:[])];
}
function trace(kit,journey){
  const cursor=kit.review().journey,rows=[];
  for(const [i,leg] of journey.legs.entries()){
    const field='actions' in leg?'actions':'walk';
    if(i)cursor.legs.push({level:leg.level,[field]:''});
    rows.push(['@'+leg.level,snapshot(kit.review(cursor))]);
    for(const token of leg[field].match(/[stx].|./g)||[]){
      cursor.legs[i][field]+=token;
      rows.push([token,snapshot(kit.review(cursor))]);
    }
  }
  return rows;
}
// Vary combat decisions on all three Ember Line stages. Bind the resulting
// inventory and outcomes to a World Builder replay before passing them on.
async function agents(kit,world){
  const D=require('../src/director.js'),C=require('../src/combat.js');
  const stages=await Promise.all(world.levels.map(l=>D.prepare(l.map)));
  const samples=[];
  let wins=0,total=0;
  for(let seed=1;seed<=1000;seed++){
    let previous,slot=0;
    const legs=[];
    for(const [i,level] of world.levels.entries()){
      const {p}=C.simulate(stages[i],level.layout,C.defaults,seed,true,previous);
      const actions=p.log.replace(/[strq]/g,key=>{
        const next=Number('tq'.includes(key));
        if(slot===next)return key;
        slot=next;
        return String(slot+1)+key;
      });
      legs.push({level:level.id,actions});
      previous=p;
      if(p.status!=='won')break;
    }
    const journey={base:kit.base,format:'le-journey/2',legs};
    const report=kit.review(journey);
    total+=report.combat.turns;
    if(report.complete)wins++;
    samples.push([journey,snapshot(report)]);
  }
  console.log('1,000 Ember Line replays',wins,'wins',total,'turns');
  return samples;
}
async function main(){
  const client=new Client();
  const out=process.argv[2];
  const outside=await client.rainline(demo);
  assert.equal(outside.target,'godot-rainline');
  assert.deepEqual(outside,await client.rainline(demo,21021));
  assert.notEqual(outside.sha256,(await client.rainline(demo,0)).sha256);
  for(const fields of [{seed:0,format:'godot'},{journey:win},{seed:-1},{seed:1.1},{seed:4294967296}]){
    const r=await client.request('world',{world:demo,format:'rainline',...fields});
    assert(!r.ok&&r.exit===2);
  }
  const cases=[['current',demo,win],['tide',read('tide.world'),read('tide.journey')],
    ['ember',ember.world,ember.journey]];
  for(const [name,world,journey] of cases){
    const kit=await W.prepare(world);
    assert(kit.review(journey).complete);
    const file=await client.godotCampaign(world,journey);
    const bytes=Buffer.from(file.content,'base64');
    assert.equal(file.sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.equal(file.bytes,bytes.length);
    assert.equal(file.target,'godot-campaign');
    const reordered=Object.fromEntries(Object.entries(world).reverse());
    assert.deepEqual(await client.godotCampaign(reordered,journey),file);
    const runs=[trace(kit,journey)];
    if(name==='current'){
      // Death, switching and reloading, adjacent pulse, breaking contact.
      for(const actions of ['.'.repeat(16),'s0s0r2','E.W','Ex0x0x0']){
        runs.push(trace(kit,{...journey,legs:[{level:'dock',actions}]}));
      }
    }
    if(out){
      if(name==='ember')writeFileSync(out+'/agents.json',JSON.stringify(await agents(kit,world)));
      writeFileSync(out+'/'+name+'.zip',bytes);
      writeFileSync(out+'/'+name+'.json',JSON.stringify(runs));
    }
    console.log(name,runs.reduce((total,r)=>total+r.length,0),'reference states');
  }
  for(const fields of [{format:'glb'},{journey:{...win,base:'0'.repeat(64)}},
    {journey:{...win,hp:99}},{journey:{...win,legs:[{level:'dock',actions:'t0'}]}},
    {world:{...demo,links:[]}}]){
    const r=await api.run({api:api.version,op:'world',world:demo,format:'godot',...fields});
    assert(!r.ok&&!r.result);
  }
  const tricky={...demo,name:'"\\n[ext_resource] </script> 🌊'};
  const project=Buffer.from((await client.godotCampaign(tricky)).content,'base64').toString();
  assert(!project.includes('packet = "'+tricky.name));
  assert(project.includes(JSON.stringify(tricky.name)));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
