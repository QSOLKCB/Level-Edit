const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const C=require('../src/combat.js'),D=require('../src/director.js');
const map=require('../examples/cinder.plan.json'),fixture=require('../examples/cinder.combat.json');
const plan=rows=>D.prepare({format:'le/1',name:'Test',rows});
function layout(kit,units,zones=[]){return {format:'le-director/1',base:kit.base,units,zones};}
(async()=>{
  const L=require('../src/engine.js');
  const k=await D.prepare(map),l=k.suggest(),first=C.start(k,l);
  let walker={pos:k.g.start,mask:0};
  for(const [i,c] of [...k.route].entries()){
    assert.equal(L.routeFrom(k.g,walker.pos,walker.mask),k.route.slice(i));
    walker=L.move(k.g,walker.pos,walker.mask,L.compass.indexOf(c));
  }
  const invalid=cmd=>{
    const old=JSON.stringify(first);
    assert.throws(()=>first.step(cmd));assert.equal(JSON.stringify(first),old);
  };
  for(const cmd of ['s3','x1','r','q',null,'','NE','sC','.x'])invalid(cmd);
  for(const c of 'NNNN')first.step(c);
  assert.deepEqual(first.targets().map(b=>[b.id,b.charge]),[[3,1],[2,2]]);
  invalid('W');invalid('t2');
  first.step('t3');assert.equal(first.p.hp,100);
  assert.equal(first.p.kills,1);invalid('s3');
  first.step('q');assert.equal(first.p.hp,56);
  assert.deepEqual(first.p.ammo[1],{mag:4,reserve:3});
  assert.deepEqual(C.replay(k,first.save()).p,first.p);
  const loss=C.start(k,l);
  for(const c of 'NNNN......')loss.step(c);
  assert.equal(loss.p.status,'lost');assert.equal(loss.p.hp,0);assert.throws(()=>loss.step('.'));
  assert.equal(C.replay(k,fixture).p.status,'won');
  assert.deepEqual(C.simulate(k,l,C.defaults,3).save(),fixture);
  for(const delta of [{settings:{power:0,armour:90}},{settings:{power:100,armour:80,x:1}},
    {actions:'s'},{actions:fixture.actions+'.'},{format:'le-run/1'},{actions:['W']},{hp:99},
    {layout:{...l,base:'x'.repeat(64)}}])assert.throws(()=>C.replay(k,{...fixture,...delta}));
  // A runner can see a retreating player but can only hit at contact.
  const lane=await plan(['#########','#S.....E#','#########']);
  const runner=layout(lane,[{kind:'runner',path:[[4,1]]}]);
  for(const [action,hp] of [['W',100],['.',84]]){
    const fight=C.start(lane,runner);
    fight.step('E');fight.step('.');
    assert.equal(fight.bots[0].charge,1);
    fight.step(action);
    assert.equal(fight.p.hp,hp);
    assert.equal(fight.bots[0].charge,0);
    assert.deepEqual(fight.bots[0].at,[3,1]);
    assert.equal(C.replay(lane,fight.save()).p.hp,hp);
  }
  const hall=await plan(['##########','#S.aA...E#','##########']);
  const sentry={kind:'sentry',path:[[6,1]]};
  const gate=C.start(hall,layout(hall,[sentry]));
  assert.throws(()=>gate.step('s0'));
  for(const c of 'EEWE')gate.step(c);
  assert.equal(gate.p.mask,1);assert.equal(gate.p.ammo[0].reserve,18);
  assert.equal(gate.p.hp,78);
  const ambush=C.start(hall,layout(hall,[{...sentry,wake:1}],[[6,1,1,1]]));
  for(const c of 'EEEEE')ambush.step(c);
  assert.equal(ambush.bots[0].at,null);
  ambush.step('W');assert.deepEqual(ambush.bots[0].at,[6,1]);assert.equal(ambush.p.triggers[0],5);
  ambush.step('x0');assert.equal(ambush.p.spent,0);assert.equal(ambush.bots[0].hp,50);
  const heavy=C.start(hall,layout(hall,[{...sentry,kind:'heavy'}]));
  for(const c of 'EE.E')heavy.step(c);
  assert.equal(heavy.p.hp,100);assert.ok(heavy.p.events.includes('Heavy dodged'));
  const cover=await plan(['#########','#S.....E#','#.#######','#########']);
  const guard=C.start(cover,layout(cover,[sentry]));
  guard.step('.');guard.step('S');assert.equal(guard.p.hp,100);assert.throws(()=>guard.step('t0'));
  // Exercise an empty magazine, failed shots, replenishment and retreat.
  const ammo=C.start(cover,layout(cover,[{kind:'heavy',path:[[6,1]]}]),{power:50,armour:200});
  for(let i=0;i<6;i++)ammo.step('s0');
  assert.equal(ammo.p.ammo[0].mag,0);
  assert.throws(()=>ammo.step('s0'),/Empty/);
  assert.equal(ammo.p.turn,6);ammo.step('r');
  assert.deepEqual(ammo.p.ammo[0],{mag:6,reserve:6});
  const patrol=C.start(cover,layout(cover,[{kind:'runner',path:[[6,1],[5,1]]}]));
  patrol.step('.');assert.deepEqual(patrol.bots[0].at,[5,1]);
  patrol.step('.');assert.deepEqual(patrol.bots[0].at,[4,1]);
  patrol.step('S');assert.deepEqual(patrol.bots[0].at,[4,1]);
  const empty=C.start(hall,layout(hall,[]));
  for(let i=0;i<8192;i++)empty.step('.');
  assert.equal(empty.p.status,'limit');assert.throws(()=>empty.step('.'));
  const report=C.balance(k,l);
  assert.equal(report.before.wins,10);assert.equal(report.after.wins,18);assert.ok(report.improved);
  assert.deepEqual(C.balance(k,l),report);
  assert.equal(report.trials,1488);assert.equal(report.search.length,60);
  assert.deepEqual(report.after.settings,{power:60,armour:120});
  assert.equal(C.balance(k,l,C.defaults,90).after.wins,21);
  assert.equal(C.balance(k,l,C.defaults,35).after.wins,9);
  assert.equal(C.balance(hall,empty.layout).improved,false);
  assert.throws(()=>C.balance(k,l,C.defaults,90.5));
  for(let seed=0;seed<1000;seed++){
    const config={power:50+seed%151,armour:50+(seed*41)%151};
    const match=C.simulate(k,l,config,seed),again=C.replay(k,match.save());
    assert.deepEqual(again.p,match.p);assert.deepEqual(again.bots,match.bots);
    assert.equal(match.p.status,match.p.hp?'won':'lost');
    for(const [i,a] of match.p.ammo.entries()){
      assert.ok(a.mag>=0&&a.mag<=C.weapons[i].size&&a.reserve>=0);
    }
  }
  for(const flag of ['--combat','--balance']){
    const proc=spawnSync(process.execPath,['tools/check.cjs',flag,'examples/cinder.plan.json'],{input:JSON.stringify(fixture),encoding:'utf8'});
    assert.equal(proc.status,0,proc.stdout+proc.stderr);
    const data=JSON.parse(proc.stdout);
    if(flag==='--combat')assert.equal(data.player.status,'won');
    else assert.deepEqual(data,report);
  }
  console.log('Combat · 1,000 seeded replay checks, encounter rules, tuning and CLI passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
