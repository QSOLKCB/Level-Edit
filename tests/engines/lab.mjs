// Read a local 3D Lab checkout. Run its flag simulation without persistence.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const load=file=>import(pathToFileURL(resolve(process.argv[2],'site',file)));
const {validate,fresh,advance,defaults,dt}=await load('src/sim.js');
const {Level}=await load('vendor/level.js');
const source=JSON.parse(readFileSync('source.json'));
const map=validate(source),{route}=Level.check(source);
const state=fresh('flag',map,{persist:false}),g=state.world;
const frames=[],unit=4;
const cell=()=>[Math.round(state.x/unit),Math.round(state.z/unit)];
const distance=5.6*dt;
function record(before){
  const [x,y]=cell(),{mask}=state,pos=y*g.w+x,t=g.cells[pos];
  const event=mask!==before||'ABE'.includes(t)?t:'.';
  const frame={cell:[x,y],mask,event};
  if(!state.taken)frame.edges=Level.directions.reduce((bits,_,i)=>
    bits|(Level.move(g,pos,mask,i)?1<<i:0),0);
  if(!frames.length||mask!==before)
    frame.grid=map.rows.map(row=>[...row].map(t=>Level.blocked(t,mask,g.need)?'#':'.').join(''));
  frames.push(frame);
}
try{
  record(0);
  assert.deepEqual([state.x,state.z],cell().map(n=>n*unit));
  assert.equal(state.yaw,0);
  for(const dir of route){
    const [x,y]=cell(),before=state.mask,[dx,dy]=Level.directions[Level.compass.indexOf(dir)];
    const tx=(x+dx)*unit,tz=(y+dy)*unit;
    // Continuous, fixed-timestep movement. Never assign the player position.
    const remaining=()=>dx*(tx-state.x)+dy*(tz-state.z);
    for(let t=0;t<120&&remaining()>distance/2;t++)
      advance(state,{side:dx,forward:-dy},defaults);
    record(before);
    assert(Math.abs(remaining())<=distance/2,'blocked on step '+(frames.length-1));
  }
  assert(state.taken&&!state.done,'E picks up the flag. Capture requires the return leg.');
  console.log('LAB PASS',source.format,map.name,route.length,'steps to flag',state.tick,'ticks');
}finally{
  writeFileSync('lab.json',JSON.stringify(map));
  writeFileSync('trace.json',JSON.stringify(frames));
}
