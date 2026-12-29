// Independent reconstruction of solid cells from the emitted GLB nodes.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const Level=require('../src/engine.js'),api=require('../src/api.js');
const G=require('../src/geometry.js'),generate=require('../src/generator.js');
const {phaseOne}=require('../src/translator.js');
const cinder=require('../examples/cinder.plan.json');
const lock=require('../examples/lock.plan.json');

function parse(bytes){
  const b=Buffer.from(bytes);
  assert.equal(b.readUInt32LE(),0x46546c67);
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),bytes.length);
  assert.equal(b.readUInt32LE(16),0x4e4f534a);
  const end=20+b.readUInt32LE(12);
  assert.equal(end%4,0);
  const doc=JSON.parse(b.subarray(20,end).toString());
  assert.equal(b.readUInt32LE(end),doc.buffers[0].byteLength);
  assert.equal(b.readUInt32LE(end+4),0x004e4942);
  assert.equal(end+8+doc.buffers[0].byteLength,b.length);
  return doc;
}
function inspect(source){
  const gltf=parse(G.glb(G.build(source))),[camera,...parts]=gltf.nodes;
  const proof=phaseOne(source),g=Level.world(Level.compile(source));
  assert.deepEqual(gltf.scenes[0].extras.levelEdit,proof);
  assert.deepEqual(camera.translation,[proof.spawn[0]/1000,1.55,proof.spawn[1]/1000]);
  assert.equal(camera.camera,0);
  const terrain=new Uint8Array(g.cells.length);
  for(const {scale,translation,extras:{solid,requires}} of parts){
    const [x,y,z]=translation,[w,h,d]=scale;
    assert(w>0&&h>0&&d>0);
    if(!solid||y+h/2<=0)continue;
    assert(x-w/2>=0&&z-d/2>=0&&x+w/2<=2*g.w&&z+d/2<=2*g.h);
    for(const v of [x-w/2,z-d/2,w,d])assert.equal(v%2,0);
    for(let i=(x-w/2)/2;i<(x+w/2)/2;i++)for(let j=(z-d/2)/2;j<(z+d/2)/2;j++){
      const pos=i+j*g.w;
      assert.equal(terrain[pos],0);
      terrain[pos]=requires||4;
    }
  }
  for(let mask=0;mask<=3;mask++){
    if((mask&g.need)!==mask)continue;
    for(let pos=0;pos<terrain.length;pos++)
      assert.equal(Boolean(terrain[pos]&~mask),Level.blocked(g.cells[pos],mask,g.need));
  }
}
function cli(map,...options){
  return spawnSync(process.execPath,['cli/level-edit.cjs','export','-','--asset',...options],
    {input:JSON.stringify(map),maxBuffer:4e6});
}

module.exports=async function verify(){
  const hostile={format:'le/1',name:'" [node] </script> Δ',rows:['########','#SaA.E~#','########']};
  const summary=(map,format='phaseone')=>api.run({api:api.version,op:'export',map,format,summary:true});
  for(const target of ['phaseone','godot','three','glb']){
    const reply=await summary(cinder,target);
    assert(reply.ok,'Missing checked export summary for '+target);
    const s=reply.result;
    assert.equal(s.format,'le-interchange/1');
    assert.equal(s.target,target);
    assert.equal(s.playable,target!=='glb');
    assert.deepEqual(s.spawn.cell,[14,16]);
    assert.equal(s.spawn.heading,'N');
    assert.deepEqual(s.spawn.position,target==='phaseone'?[29000,33000]:[29,1.55,33]);
    assert.equal(s.cellSize,target==='phaseone'?2000:2);
    assert.equal(s.units,target==='phaseone'?'mm':'m');
    assert.deepEqual(s.axes,target==='phaseone'?{east:'+X',south:'+Z'}:{east:'+X',south:'+Z',up:'+Y'});
    if(target==='glb')assert.deepEqual(s.blender,{east:'+X',south:'-Y',up:'+Z',spawn:[29,-33,1.55]});
    else assert(!('blender' in s));
    assert.deepEqual(s.gates,{A:2,B:2,exitMask:3});
    assert.deepEqual(s.events.map(e=>e.cell),[[25,3],[3,3],[8,3],[14,2]]);
    assert.deepEqual(s.events.map(e=>[e.step,e.tile,e.mask]),[[24,'b',2],[64,'a',3],[69,'A',3],[76,'E',3]]);
    assert(s.unsupported.includes('survey')&&s.unsupported.includes('marks'));
    assert.equal(s.unsupported.includes('name'),target==='godot');
    assert.equal(s.unsupported.includes('rooms'),target==='godot');
    const tiles=(await summary(Level.compile(cinder),target)).result;
    assert.equal(tiles.mapRevision,s.mapRevision);
    assert(!tiles.unsupported.includes('marks'));
    assert.equal(tiles.unsupported.includes('rooms'),target==='godot');
    const other=(await summary(lock,target)).result;
    assert.deepEqual(other.spawn.cell,[8,5]);
    assert.equal(other.spawn.heading,'S');
    assert.deepEqual(other.events.map(e=>e.step),[17,39,45,51,57]);
    assert(!other.unsupported.includes('survey'));
    assert.deepEqual((await summary(hostile,target)).result.gates,{A:1,B:0,exitMask:1});
    assert.equal((await summary(require('../examples/bypass.plan.json'),target)).issues[0].code,'TOO_SHORT');
    const cmd=spawnSync(process.execPath,['cli/level-edit.cjs','export','examples/cinder.plan.json',
      '--format',target,'--summary','--compact'],{encoding:'utf8'});
    assert.equal(cmd.status,0);
    assert.deepEqual(JSON.parse(cmd.stdout),reply);
    const conflict=cli(cinder,'--format',target,'--summary');
    assert.equal(conflict.status,2);
    assert.equal(conflict.stdout.length,0);
    assert.equal(JSON.parse(conflict.stderr).issues[0].code,'FLAGS');
  }
  const open={format:'le/1',name:'Open',rows:['#####','#S.E#','#####']};
  const request={api:api.version,op:'export',map:open};
  assert.deepEqual((await api.run({...request,summary:true})).result,(await summary(open)).result);
  assert.deepEqual((await api.run({...request,summary:false})).result,phaseOne(open));
  assert.equal((await api.run({...request,summary:'true'})).exit,2);
  assert.deepEqual((await summary(open)).result.gates,{A:0,B:0,exitMask:0});
  assert.deepEqual((await summary(open)).result.unsupported,[]);
  assert.equal((await summary({...open,rows:['#######','#E.BbS#','#######']})).result.gates.exitMask,2);
  console.log('Interchange passed · four summaries, both relay orders, plan and tile losses, survey and CLI');
  for(const format of ['godot','three','glb']){
    const run=map=>api.run({api:api.version,op:'export',map,format});
    const {result:file}=await run(cinder);
    assert.equal(file.format,'le-asset/1');
    const bytes=Buffer.from(file.content,file.encoding);
    assert.equal(file.sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.equal(file.bytes,bytes.length);
    const raw=cli(cinder,'--format',format);
    assert.equal(raw.status,0,raw.stderr.toString());
    assert(bytes.equals(raw.stdout));
    assert.deepEqual(file,(await run(Level.compile(cinder))).result);
    const safe=(await run(hostile)).result;
    if(format==='three')assert(!safe.content.includes('</script>'));
    if(format==='godot')assert(!safe.content.includes(hostile.name));
    const bad=cli(require('../examples/bypass.plan.json'),'--format',format);
    assert.equal(bad.status,1);
    assert.equal(bad.stdout.length,0);
    assert.equal(JSON.parse(bad.stderr).issues[0].code,'TOO_SHORT');
  }
  for(const args of [[],['--format','obj'],['--format','glb','--raw'],['--format','glb','--json']]){
    const bad=cli(cinder,...args);
    assert.equal(bad.status,2);assert.equal(bad.stdout.length,0);
    assert.equal(JSON.parse(bad.stderr).exit,2);
  }
  inspect(cinder);inspect(hostile);
  inspect({format:'le/1',name:'No lock',rows:['#####','#S.E#','#####']});
  inspect({format:'le/1',name:'B only',rows:['#######','#E.BbS#','#######']});
  for(let seed=0;seed<60;seed++)inspect(generate(seed,['compact','standard','large'][seed%3]));
  console.log('Exporter passed · byte-exact CLI assets, rejected inputs and 64 reconstructed GLB grids');
};
