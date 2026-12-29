// Apache-2.0 · Measure the walkable cross section independently of the sampler.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{spawnSync}=require('node:child_process');
const terrain=require('../src/terrain'),api=require('../src/api'),{Client}=require('../sdk/javascript');
const world=require('../examples/rainline.world.json');

// Layer-one collision footprints from range.gd below the player's 1.8 m head.
function checkLanes({rows}){
  const boxes=[],sizes={relay:[.9,.9],tower:[2.45,2.45],basalt:[2.3,2],split:[2.3,2],
    scree:[1.8,1.4],log:[4,.8],fir:[.45,.45]};
  for(const [kind,x,z] of rows){
    if(kind==='hut')for(const s of [-1,1]){
      boxes.push([x+s*2.9,z,.2,5]);
      for(const t of [-1,1])boxes.push([x+s*2,z+t*2.4,2,.2]);
    }
    else if(kind==='exit')for(const s of [-1,1])boxes.push([x+s*1.6,z,.42,.96]);
    else if(!['rush','cache'].includes(kind))boxes.push([x,z,...sizes[kind]]);
  }
  // Sweep a conservative box around the entire segment, including its ends.
  function sweep(x,z,u,v,margin=.32){
    for(const [cx,cz,w,d] of boxes){
      if(cx+w/2+margin<Math.min(x,u)||cx-w/2-margin>Math.max(x,u)||
         cz+d/2+margin<Math.min(z,v)||cz-d/2-margin>Math.max(z,v))continue;
      assert.fail('Blocked lane '+[x,z,u,v]+' by '+[cx,cz,w,d]);
    }
  }
  const station=key=>{
    const matches=rows.filter(([kind])=>kind===key);
    assert.equal(matches.length,1);
    return matches[0].slice(1);
  };
  const side=Math.sign(station('relay')[0]);
  assert.deepEqual(station('relay'),[side*6,0]);
  assert.deepEqual(station('cache'),[-side*4,16]);
  assert.deepEqual(station('exit'),[0,-24]);
  sweep(0,24,0,24,3);
  sweep(0,24,0,-25,1);
  sweep(0,16,-side*4,16);
  sweep(0,0,side*4,0);
  for(const [kind,x,z] of rows)if(kind==='hut')sweep(x,z-4,x,z+4);
}
function grade({heights:h,channel}){
  assert.equal(h.length,49*49);
  assert(h.every(Number.isInteger));
  assert.equal(channel.length,49);
  const side=Math.sign(channel[0]);
  for(let j=6;j<=42;j++){
    assert(Math.abs(channel[j]-side*14)<=1);
    assert.equal(h[j*49+24+side*7],-680-42*(j*2-48));
  }
  let peak=0;
  for(let j=0;j<48;j++)for(let i=0;i<48;i++){
    // Include all triangles intersecting the storm perimeter.
    if((2*i-47)**2+(2*j-47)**2>41**2)continue;
    const k=j*49+i,a=h[k],b=h[k+1],c=h[k+49],d=h[k+50];
    peak=Math.max(peak,(b-a)**2+(c-a)**2,(b-d)**2+(c-d)**2);
  }
  assert(peak<2000**2,'Exceeds the controller floor angle');
  return Math.atan(Math.sqrt(peak)/2000)*180/Math.PI;
}
async function main(){
  const old=createHash('sha256'),unique=new Set();
  let peak=0;
  for(let seed=0;seed<1000;seed++){
    const classic=terrain.site(seed,'classic'),wet=terrain.site(seed,'watershed');
    old.update(JSON.stringify(classic.rows)+'\n');
    checkLanes(classic);checkLanes(wet);
    peak=Math.max(peak,grade(wet));
    const data=JSON.stringify(wet);
    assert.equal(JSON.stringify(terrain.site(seed,'watershed')),data);
    unique.add(createHash('sha256').update(JSON.stringify(wet.heights)).digest('hex'));
  }
  assert.equal(unique.size,1000);
  assert.equal(old.digest('hex'),'49686f3a4dfb94fa0505a3e277ee0ddbcd302b3f77d3b902fd3f8260f501218b');
  const bad=terrain.site(21021,'watershed');
  for(const obstruction of [['log',2,6],['basalt',0,24],['tower',4,16],['fir',-4,0],['fir',0,-24]])
    assert.throws(()=>checkLanes({rows:[...bad.rows,obstruction]}),/Blocked lane/);
  const q={api:api.version,op:'world',world,format:'rainline',terrain:'watershed',preview:true};
  const reply=await api.run(q);
  assert(reply.ok);
  assert.equal(reply.result.format,'le-terrain/1');
  assert.deepEqual(reply.result,await new Client().rainline(world,21021,{preview:true,terrain:'watershed'}));
  assert.deepEqual((await api.run({...q,seed:4294967295})).result.sites.map(s=>s.seed),[4294967295,0]);
  for(const fields of [{terrain:'future'},{seed:4294967296},{preview:'yes'},{format:'godot'},{journey:{}}])
    assert.equal((await api.run({...q,...fields})).exit,2);
  const conflict=spawnSync(process.execPath,['cli/level-edit.cjs','world','examples/rainline.world.json',
    '--format','rainline','--preview','--asset'],{encoding:'utf8'});
  assert.equal(conflict.status,2);
  assert.match(conflict.stderr+conflict.stdout,/FLAGS/);
  console.log('Terrain · 1000 Classic + 1000 Watershed, clear lanes and stations, peak '+peak.toFixed(2)+'°');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
