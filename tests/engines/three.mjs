// Run against a local copy of Three.js. No WebGL renderer or network required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const THREE=await import(pathToFileURL(process.argv[2]));
const {createLevel}=await import(pathToFileURL('level.mjs'));
const level=createLevel(THREE),proof=JSON.parse(readFileSync('proof.json'));
const {route,rows,spawn,edges,events}=proof;
const delta=[[0,-1],[1,0],[0,1],[-1,0]];
let checks=0;
function spatial(){
  level.root.updateMatrixWorld();
  const boxes=level.colliders.map(m=>new THREE.Box3().setFromObject(m));
  rows.forEach((row,z)=>[...row].forEach((_,x)=>{
    const point=new THREE.Vector3(x*2+1,.1,z*2+1);
    assert.equal(boxes.some(b=>b.containsPoint(point)),level.blocked(x,z));
    checks++;
  }));
}
const position=[spawn[0]/1000,1.55,spawn[1]/1000];
assert.deepEqual(level.camera.position.toArray(),position);
const [dx,dz]=delta['NESW'.indexOf(spawn[2])];
assert(level.camera.getWorldDirection(new THREE.Vector3()).distanceTo(new THREE.Vector3(dx,0,dz))<1e-6);
spatial();
for(const [i,c] of [...route].entries()){
  const {x,z,mask}=level.state;
  const available=delta.reduce((m,[u,v],d)=>m+(level.blocked(x+u,z+v)?0:1<<d),0);
  assert.equal(available.toString(16),edges[i]);
  assert(level.step('NESW'.indexOf(c)));
  const s=level.state,t=rows[s.z][s.x];
  assert.equal(s.mask!==mask||'ABE'.includes(t)?t:'.',events[i]);
  assert.deepEqual(level.camera.position.toArray(),[s.x*2+1,1.55,s.z*2+1]);
  if(s.mask!==mask)spatial();
}
assert(level.state.won);
assert(!level.step(0));
level.key('r');
assert.equal(level.state.mask,0);
assert.deepEqual(level.camera.position.toArray(),position);
spatial();
level.key('e');level.key('q');level.key('w');
assert.notDeepEqual(level.camera.position.toArray(),position);
level.dispose();
console.log('THREE PASS',THREE.REVISION,proof.name,checks,'cell checks');
