import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
// Optional integration test. Use a local trusted PhaseOne checkout after building it.
const target=resolve(process.argv[2]||'../PhaseOne');
const {openLevel,fromFragment}=await import(pathToFileURL(resolve(target,'src/web/relay.mjs')));
const require=createRequire(import.meta.url);
const {phaseOne,fragment}=require('../src/translator.js');
const L=require('../src/engine.js');
const wasm=await WebAssembly.compile(readFileSync(resolve(target,'dist/relay.wasm')));
let total=0,passed=0,steps=0,ticks=0;
async function cross(m){
  const d=phaseOne(m);
  assert.deepEqual(fromFragment(fragment(d)),d);
  const w=d.rows[0].length,h=d.rows.length;
  const header=Buffer.concat([Buffer.from([w,h,'NESW'.indexOf(d.route[0])]),Buffer.from(d.rows.join(''))]);
  const buf=Buffer.alloc(d.route.length*40*6);
  let yaw=header[2]*900;
  for(let k=0;k<d.route.length;k++){
    const dir='NESW'.indexOf(d.route[k])*900;
    buf.writeInt16LE(dir-yaw,k*240+4);
    yaw=dir;
    for(let j=0;j<40;j++)buf.writeInt16LE(1,k*240+j*6);
  }
  const result=spawnSync(resolve(target,'build/relay'),[],{input:Buffer.concat([header,buf]),maxBuffer:8000000});
  assert.equal(result.status,0);
  let [x,z]=d.spawn,mask=0;
  const check=(i)=>{
    const off=i*40*24;
    const state=Array.from({length:6},(_,k)=>result.stdout.readUInt32LE(off+4*k));
    const [tick,px,pz,,bits,won]=state;
    assert.equal(bits,mask);
    assert.equal(won,+(i===d.route.length));
    if(!won)assert.deepEqual([px,pz],[x,z]);
    else assert.deepEqual([Math.floor(px/2000),Math.floor(pz/2000)],[Math.floor(x/2000),Math.floor(z/2000)]);
    if(won)ticks+=tick;
  };
  check(0);
  for(let i=0;i<d.route.length;i++){
    const a=L.directions['NESW'.indexOf(d.route[i])];
    x+=a[0]*2000;z+=a[1]*2000;
    mask|=L.bit(d.rows[Math.floor(z/2000)][Math.floor(x/2000)]);
    check(i+1);
  }
  // Match every recorded input and the full 24-byte state, including tick zero.
  {
    let k=0;
    const g=await openLevel(wasm,d,(input,output)=>{
      if(input)assert.equal(Buffer.from(input.buffer,input.byteOffset,6).compare(buf,(k-1)*6,k*6),0);
      assert.equal(Buffer.from(output.buffer,output.byteOffset,24).compare(result.stdout,k*24,(k+1)*24),0);
      k++;
    });
    assert.equal(k,result.stdout.readUInt32LE(result.stdout.length-24)+1);
    assert.equal(g.state().tick,0);
  }
  steps+=d.route.length;passed++;
}
for(const path of ['cinder','lock'])await cross(require('../examples/'+path+'.plan.json'));
// Match the deterministic corpus in engine.cjs.
let seed=1234567;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
for(let i=0;i<1000;i++){
  const cells=Array(63).fill('#'),free=[];
  for(let y=1;y<6;y++)for(let x=1;x<8;x++){
    const p=y*9+x;free.push(p);cells[p]=random()<.3?(random()<.5?'~':'#'):'.';
  }
  for(const t of 'SEabAB')cells[free.splice(Math.floor(random()*free.length),1)[0]]=t;
  const rows=cells.join('').match(/.{9}/g);
  const source={name:'Generated',format:'le/1',rows};
  total++;
  if(L.check(source).ok)await cross(source);else assert.throws(()=>phaseOne(source));
}
assert.equal(passed,677);
console.log({fixtures:2,generated:total,passed,rejected:total+2-passed,steps,ticks});
