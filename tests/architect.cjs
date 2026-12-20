const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const L=require('../src/engine.js'),A=require('../src/architect.js');
const c=require('../examples/cinder.plan.json'),annex=require('../examples/annex.patch.json');
const lock=require('../examples/lock.plan.json'),bypass=require('../examples/bypass.plan.json');
const clone=o=>JSON.parse(JSON.stringify(o));
const reject=code=>e=>e.issue?.code===code;
function cli(args,input){
  const r=spawnSync(process.execPath,['tools/check.cjs',...args],{encoding:'utf8',input});
  return [r.status,r.stdout.trim()];
}
async function run(){
  const fixture='examples/cinder.plan.json',before=clone(c);
  assert.equal(await A.revision(c),annex.base);
  assert.equal(annex.base,createHash('sha256').update(A.canonical(c)).digest('hex'));
  assert.equal(await A.revision(Object.fromEntries(Object.entries(c).reverse())),annex.base);
  assert.deepEqual(cli(['--revision',fixture]),[0,annex.base]);
  const next=await A.apply(c,annex);
  assert.deepEqual(c,before);
  assert.equal(next.rooms.at(-1)[4],'Pump annex');
  assert.equal(L.check(next).steps,72);
  assert(L.check(next).ok);
  assert.deepEqual(L.compile(next).rooms,next.rooms);
  assert.equal(A.diff(c,next).cells.length,9);
  assert.deepEqual(A.diff(c,next).rooms,[[9,null,next.rooms[9]]]);
  const [ok,output]=cli(['--apply',fixture,'examples/annex.patch.json']);
  assert.equal(ok,0);assert.deepEqual(JSON.parse(output),next);
  for(const source of [lock,next,L.compile(c),{...c,name:'Changed'},
      {...c,links:[...c.links,[4,4,4,4]]},{...c,survey:{minSteps:69}},
      A.edit(c,[['room',0,[...c.rooms[0].slice(0,4),'Upper']]])]){
    await assert.rejects(A.apply(source,annex),reject('STALE'));
  }
  const [bad,issue]=cli(['--apply','examples/lock.plan.json'],JSON.stringify(annex));
  assert.equal(bad,1);assert.equal(JSON.parse(issue).issues[0].code,'STALE');
  const failed=cli(['--apply',fixture],JSON.stringify({...annex,ops:[['tile',14,16,'#']]}));
  assert.equal(failed[0],1);assert.equal(JSON.parse(failed[1]).issues[0].code,'MISSING');
  for(const invalid of [null,{},[1],{...annex,base:''},{...annex,extra:true},
      ...[[],Array(65).fill(['name','A']),[['bogus']], [['link',0,[1,1,3,3]]],
      [['room',10,[1,2,3,4]]],[['room',9,null]],[['tile',0,1,'#']],[['tile',1,2,'4']],
      [['tile',2,5,'.'],['room',0,[1,1,29,2]]],[['tile',1,1,'#'],['survey',null]],
      [['room',0,[1,1,4,3,'relay WEST']]]].map(ops=>({...annex,ops}))]){
    await assert.rejects(A.apply(c,invalid));assert.deepEqual(c,before);
  }
  for(const source of [c,L.compile(c)])for(const name of [false,null,'',' a','a\nb','a'.repeat(33)]){
    assert.throws(()=>L.compile({...source,rooms:[[1,1,2,2,name]]}),reject('ROOM_NAME'));
  }
  const grid=L.compile(c);
  assert.throws(()=>A.edit(grid,[['link',0,null]]));
  assert.throws(()=>A.edit(grid,[['tile',2,2,null]]));
  assert.deepEqual(A.edit(grid,[['room',0,[1,1,2,2,'Upper']]]).rows,grid.rows);
  const repaired=await A.apply(bypass,{format:'patch/1',base:await A.revision(bypass),ops:[['tile',9,5,'#']]});
  assert(L.check(repaired).ok);assert.deepEqual(A.edit(repaired,[['tile',9,5,null]]),bypass);
  assert.deepEqual(A.edit(c,[['link',c.links.length,[3,3,3,6]],['link',c.links.length,null]]),c);
  const full={format:'plan/1',name:'Busy',size:[48,32],rooms:[],links:[],
    marks:Array.from({length:256},(_,i)=>[1+i%46,1+Math.floor(i/46),'.'])};
  const painted=L.compile(full).rows;painted[10]='#.'+'#'.repeat(46);
  assert.throws(()=>A.paint(full,painted),reject('LIST'));
  let seed=93481;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let test=0;test<1000;test++){
    const source=[c,lock,bypass][rand(3)];
    const expected=L.compile(source).rows.map(r=>r.split('')),ops=[];
    for(let i=0;i<1+test%16;i++){
      const x=1+rand(source.size[0]-2),y=1+rand(source.size[1]-2),t=L.tiles[rand(9)];
      expected[y][x]=t;ops.push(['tile',x,y,t]);
    }
    const rows=expected.map(r=>r.join(''));
    const updated=A.edit(source,ops);
    assert.deepEqual(L.compile(updated).rows,rows);
    const drawn=A.paint(source,rows);
    assert.deepEqual(L.compile(drawn).rows,rows);
    assert.deepEqual(drawn.links,source.links);assert.deepEqual(drawn.rooms,source.rooms);
    assert.deepEqual(drawn.survey,source.survey);
    assert.deepEqual(A.edit(L.compile(source),ops).rows,rows);
  }
  assert.deepEqual(c,before);
  console.log('Architect passed 1,000 plan and tile edit comparisons, CLI, invalid and stale cases.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
