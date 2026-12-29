// Run against a local copy of Three.js. No WebGL renderer or network required.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const THREE=await import(pathToFileURL(process.argv[2]));
const {createLevel}=await import(pathToFileURL('level.mjs'));
const level=createLevel(THREE),proof=JSON.parse(readFileSync('proof.json'));
const {route,rows,spawn,edges,events}=proof;
const delta=[[0,-1],[1,0],[0,1],[-1,0]];
let checks=0;
const frames=[];
function record(event){
  const {x,z,mask,won}=level.state;
  const frame={cell:[x,z],mask,event};
  if(!won)frame.edges=delta.reduce((m,[u,v],d)=>m+(level.blocked(x+u,z+v)?0:1<<d),0);
  frames.push(frame);
}
function spatial(){
  level.root.updateMatrixWorld();
  const boxes=level.colliders.map(m=>new THREE.Box3().setFromObject(m));
  return rows.map((row,z)=>[...row].map((_,x)=>{
    const point=new THREE.Vector3(x*2+1,.1,z*2+1);
    const solid=boxes.some(b=>b.containsPoint(point));
    assert.equal(solid,level.blocked(x,z),'collision at '+[x,z]+' mask '+level.state.mask);
    checks++;
    return solid?'#':'.';
  }).join(''));
}
try{
  record('.');
  const position=[spawn[0]/1000,1.55,spawn[1]/1000];
  assert.equal(level.route,route);
  assert.deepEqual(level.camera.position.toArray(),position);
  const [dx,dz]=delta['NESW'.indexOf(spawn[2])];
  assert(level.camera.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(dx,0,dz))<1e-6);
  frames[0].grid=spatial();
  for(const [i,c] of [...route].entries()){
    const {mask}=level.state;
    assert.equal(frames.at(-1).edges.toString(16),edges[i]);
    assert(level.step('NESW'.indexOf(c)));
    const s=level.state,t=rows[s.z][s.x];
    record(s.mask!==mask||'ABE'.includes(t)?t:'.');
    assert.equal(frames.at(-1).event,events[i]);
    assert.deepEqual(level.camera.position.toArray(),[s.x*2+1,1.55,s.z*2+1]);
    if(s.mask!==mask)frames.at(-1).grid=spatial();
  }
  assert(level.state.won);
  assert(!level.step(0));
  level.key('r');
  assert.equal(level.state.mask,0);
  assert.deepEqual(level.camera.position.toArray(),position);
  spatial();
  level.key('e');level.key('q');level.key('w');
  assert.notDeepEqual(level.camera.position.toArray(),position);
  console.log('THREE PASS',THREE.REVISION,proof.name,checks,'cell checks');
}finally{
  writeFileSync('trace.json',JSON.stringify(frames));
  level.dispose();
}
