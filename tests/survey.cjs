const assert=require('node:assert/strict');
const L=require('../src/engine.js');
const bypass=require('../examples/bypass.plan.json');
const cinder=require('../examples/cinder.plan.json');
const {spawnSync}=require('node:child_process');

function run(map,compile=false){
  const p=spawnSync(process.execPath,['tools/check.cjs',...(compile?['--compile']:[])],
    {input:JSON.stringify(map),encoding:'utf8'});
  return [p.status,JSON.parse(p.stdout)];
}
const fail=L.check(bypass);
assert.equal(fail.ok,false);
assert.equal(fail.steps,14);
assert.deepEqual(fail.issues.map(i=>i.code),['TOO_SHORT','BYPASS']);
assert.deepEqual(fail.checks[0].witness.coordinates,Array.from({length:15},(_,i)=>[i+2,5]));
assert.deepEqual(run(bypass),[1,fail]);
assert.deepEqual(run(bypass,true),[1,fail]);
assert.deepEqual(run(cinder,true),[0,L.compile(cinder)]);
const fixed={...bypass,marks:bypass.marks.concat([[9,5,'#']])};
const pass=L.check(fixed);
assert(pass.ok);assert.equal(pass.steps,20);assert.equal(pass.checks.length,3);
assert.deepEqual(L.check(L.compile(fixed)),pass);
const legacy={format:'le/1',name:'Unchanged',rows:['#######','#S...E#','#######']};
assert.deepEqual(L.compile(legacy),legacy);
assert(!Object.hasOwn(L.check(legacy),'checks'));
for(const survey of [null,0,'x',[],{minSteps:-1},{minSteps:'5'},{minSteps:1.5},{minSteps:6145},
  {minimum:4},{checkpoints:null},{checkpoints:[[1,1,2]]},{checkpoints:[[0,1]]},
  {checkpoints:[[1,1],[1,1]]},{optionalRooms:[[2,1,0,1]]},{optionalRooms:[[2,1,5,1]]},
  {optionalRooms:[[2,1,1.4,1]]},{optionalRooms:Array(9).fill([1,1,1,1])}]){
  const r=L.check({...legacy,survey});
  assert(!r.ok&&!r.width&&r.issues.length===1,JSON.stringify(survey));
}
// The shortest path satisfies the checkpoint, a longer path still bypasses it.
const branch={...legacy,rows:['#######','#S...E#','#.....#','#######'],
  survey:{minSteps:4,optionalRooms:[[2,2,3,1]],checkpoints:[[3,1]]}};
const check=L.check(branch);
assert.equal(check.route,'EEEE');assert.equal(check.checks[1].skipSteps,4);
const detour=check.checks[2].witness;
assert.equal(detour.route.length,6);
assert(!detour.coordinates.some(([x,y])=>x===3&&y===1));
const required=L.check({...legacy,survey:{optionalRooms:[[3,1,1,1]],checkpoints:[[1,1],[5,1]]}});
assert.deepEqual(required.issues.map(i=>i.code),['ROOM_REQUIRED']);
assert.equal(required.checks[0].witness.kind,'required-crossing');
const isolated=L.check({...legacy,rows:['#######','#SE...#','#######'],survey:{optionalRooms:[[4,1,1,1]]}});
assert.equal(isolated.checks[0].code,'ROOM_UNREACHABLE');
assert.equal(isolated.checks[0].witness.kind,'nearest');
assert.deepEqual(isolated.checks[0].witness.coordinates.at(-1),[2,1]);
const gates={...legacy,rows:['########','#a.SAE.#','########'],survey:{minSteps:7,checkpoints:[[2,1]],optionalRooms:[[1,1,1,1]]}};
const revisit=L.check(gates);
assert.deepEqual(revisit.checks.map(c=>c.ok),[false,false,true]);
assert.equal(revisit.checks[0].witness.route,'WWEEEE');
const dead=L.check({...legacy,rows:['#######','#S#..E#','#######'],survey:{minSteps:1,checkpoints:[[2,1]]}});
assert.equal(dead.route,null);assert(!dead.checks);

// Independent fixed-point flood over (x,y,activated relays) with a forbidden set.
function flood(rows,excluded){
  const queue=[[1,1,'',0]],seen=new Set(),entered=new Set();
  let steps;
  for(const [x,y,keys,n] of queue){
    const t=rows[y][x],id=[x,y,keys].join('/');
    if(excluded(x,y)||seen.has(id)||'#~'.includes(t)||('AB'.includes(t)&&!keys.includes(t.toLowerCase())))continue;
    if(t==='E'&&keys.length!==2)continue;
    entered.add(x+','+y);seen.add(id);
    if(t==='E'){steps??=n;continue;}
    const next=['a','b'].filter(k=>k===t||keys.includes(k)).join('');
    for(const [u,v] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])queue.push([u,v,next,n+1]);
  }
  return {entered,steps};
}
let seed=232,solved=0,violations=0;
function rnd(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);}
for(let i=0;i<1000;i++){
  const rows=Array.from({length:7},(_,y)=>Array.from({length:9},(_,x)=>x*y===0||x===8||y===6||rnd(5)===0?'#':'.'));
  rows[1][1]='S';rows[5][7]='E';rows[3][3]='a';rows[3][5]='b';rows[4][4]='A';rows[2][4]='B';
  const x=1+rnd(6),y=1+rnd(4),sx=1+rnd(7),sy=1+rnd(5),minSteps=8+rnd(11);
  const map={...legacy,rows:rows.map(r=>r.join('')),survey:{minSteps,optionalRooms:[[x,y,2,2]],checkpoints:[[sx,sy]]}};
  const r=L.check(map),base=flood(rows,()=>false);
  assert.equal(r.steps,base.steps);
  if(!r.route)continue;
  solved++;
  const room=(u,v)=>u>=x&&u<x+2&&v>=y&&v<y+2;
  const canEnter=[...base.entered].some(k=>room(...k.split(',').map(Number)));
  const skip=flood(rows,room).steps,avoid=flood(rows,(u,v)=>u===sx&&v===sy).steps;
  const results=[base.steps>=minSteps,canEnter&&skip!==undefined,avoid===undefined];
  assert.deepEqual(r.checks.map(c=>c.ok),results);
  assert.equal(r.ok,results.every(Boolean));
  for(const check of r.checks.filter(c=>!c.ok)){
    violations++;
    const {coordinates,route,kind}=check.witness;
    let state={pos:10,mask:0};
    const g=L.world(map);
    assert.deepEqual(coordinates[0],[1,1]);
    assert.equal(coordinates.length,route.length+1);
    for(let j=0;j<route.length;j++){
      state=L.move(g,state.pos,state.mask,L.compass.indexOf(route[j]));
      assert.deepEqual(coordinates[j+1],[state.pos%9,Math.floor(state.pos/9)]);
    }
    if(kind!=='nearest')assert.equal(state.pos,g.exit);
    if(check.code==='BYPASS'){
      assert.equal(route.length,avoid);
      assert(!coordinates.some(([u,v])=>u===sx&&v===sy));
    }
  }
}
assert(solved>500&&violations>500);
console.log('Survey: 1000 maps,',solved,'playable,',violations,'failure traces replayed.');
