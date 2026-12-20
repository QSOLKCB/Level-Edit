const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const B=require('../src/debrief.js'),C=require('../src/combat.js'),D=require('../src/director.js');
const source=require('../examples/cinder.plan.json'),file=require('../examples/cinder.combat.json');
const cli=(args,input=file)=>spawnSync(process.execPath,['tools/check.cjs',...args],{input:JSON.stringify(input),encoding:'utf8'});
(async()=>{
  const kit=await D.prepare(source),original=JSON.stringify(file),run=B.inspect(kit,file);
  assert.deepEqual([run.frames.length,run.summary.damage,run.summary.healing,run.summary.hp],[92,88,50,62]);
  assert.equal(run.frames[0].hp,100);
  assert.deepEqual(run.frames[6].hits,[{unit:3,damage:44}]);
  assert.deepEqual(run.frames[6].at,[14,12]);
  assert.deepEqual(run.frames[5].ammo,[[6,12],[3,4]]);
  assert.equal(run.prefix(0).actions,'');
  assert.equal(run.prefix(5).actions,'NNNNt3');
  for(const turn of [91,92,-1,1.2,'3',null])assert.throws(()=>run.prefix(turn),/live turn/);
  const alternative=C.replay(kit,run.prefix(5));
  alternative.step('E');assert.equal(alternative.p.hp,100);
  assert.equal(run.frames[6].hp,56);
  assert.equal(JSON.stringify(file),original);
  for(const bad of [{actions:'NNNNt'},{actions:file.actions+'.'},{hp:99},{layout:{...file.layout,base:'0'.repeat(64)}}])
    assert.throws(()=>B.inspect(kit,{...file,...bad}));
  const loss=B.inspect(kit,{...file,actions:'NNNN......'});
  assert.equal(loss.summary.damage,100);
  assert.equal(loss.frames.at(-1).loss,8);
  assert.equal(loss.summary.tiles[0].deaths,1);
  assert.throws(()=>loss.prefix(10));

  // A relay and a sentry on the same turn produce zero net HP change.
  const lane=await D.prepare({format:'le/1',name:'Relay',rows:['#########','#S..a..E#','#########']});
  const layout={format:'le-director/1',base:lane.base,units:[{kind:'sentry',path:[[6,1]]}],zones:[]};
  const replay=B.inspect(lane,{...file,layout,actions:'EE..E'});
  assert.equal(replay.frames[5].healed,22);
  assert.equal(replay.frames[5].loss,22);
  assert.equal(replay.frames[4].hp,replay.frames[5].hp);
  assert.deepEqual([replay.summary.damage,replay.summary.healing],[44,22]);
  const empty={...file,layout:{...layout,units:[]},actions:''};
  assert.equal(B.analyse(lane,empty).comparison.wins,24);
  const limit=B.inspect(lane,{...empty,actions:'.'.repeat(8192)});
  assert.equal(limit.summary.status,'limit');
  assert.throws(()=>limit.prefix(8192));
  assert.equal(limit.prefix(8191).actions.length,8191);

  const report=B.analyse(kit,file),batch=report.comparison;
  assert.deepEqual(B.analyse(kit,file),report);
  assert.equal(batch.wins,10);
  assert.deepEqual(batch.groups.map(g=>[g.runs,g.wins]),[[8,7],[8,3],[8,0]]);
  assert.deepEqual(batch.tiles[0],{at:[14,12],damage:900,deaths:1,runs:16,seed:101,first:5});
  assert.equal(batch.tiles.reduce((a,t)=>a+t.deaths,0),14);
  assert.equal(batch.tiles.reduce((a,t)=>a+t.damage,0),batch.groups.reduce((a,t)=>a+t.damage,0));
  const map='examples/cinder.plan.json';
  const cmd=cli(['--debrief',map,'examples/cinder.combat.json']);
  assert.equal(cmd.status,0,cmd.stderr);
  assert.deepEqual(JSON.parse(cmd.stdout),report);
  assert.deepEqual(JSON.parse(cli(['--rewind',map,'5']).stdout),run.prefix(5));
  for(const arg of ['-1','5.5','91','1000','NaN'])assert.notEqual(cli(['--rewind',map,arg]).status,0);
  assert.notEqual(cli(['--rewind',map,'0'],{...file,actions:'NNNNs'}).status,0);
  for(let seed=0;seed<1000;seed++){
    const settings={power:50+seed%151,armour:50+(seed*41)%151};
    const game=C.simulate(kit,file.layout,settings,seed);
    const {summary,frames,prefix}=B.inspect(kit,game.save());
    assert.equal(summary.hp,100+summary.healing-summary.damage);
    assert.equal(summary.hp,game.p.hp);
    const i=seed%game.p.turn,branch=C.replay(kit,prefix(i));
    assert.equal(branch.p.turn,i);
    assert.deepEqual(branch.p.ammo.map(a=>[a.mag,a.reserve]),frames[i].ammo);
    for(const frame of frames.slice(i+1))branch.step(frame.action);
    assert.deepEqual(branch.p,game.p);
    assert.deepEqual(branch.bots,game.bots);
  }
  console.log('Debrief · 1,000 branches reproduced the original player and drone states. HP, heat, comparison and CLI checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
