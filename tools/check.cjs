// bun tools/check.cjs [--compile|--revision|--phaseone] [map.json] or --prove|--recommend MAP GOAL [layout.json] or --versus MAP GOAL ORIGINAL [challenger.json] or --paths MAP [via X Y | avoid X Y] [combat.json or layout.json] or --debrief MAP [run.json] or --rewind MAP TURN [run.json] or --combat MAP [run.json] or --balance MAP [run.json] or --direct MAP [light|standard|intense] or --encounters MAP [layout.json] or --review BASE [run.json] or --apply BASE [patch.json]
const fs = require('node:fs');
const Level = require('../src/engine.js');
const Architect = require('../src/architect.js');
function print(value){console.log(JSON.stringify(value,null,2));}
function read(path){
  const input=fs.readFileSync(path||0);
  if(input.length>100000)throw new Error('Input exceeds 100,000 bytes.');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input));
}
async function main(){
  const args=process.argv.slice(2);
  const mode=args[0]?.startsWith('--')?args.shift():'';
  if(['--prove','--recommend','--versus'].includes(mode)){
    const versus=mode==='--versus',n=versus?3:2;
    if(args.length<n||args.length>n+1||!['35','65','90'].includes(args[1]))
      throw Error('Use --prove or --recommend MAP GOAL [layout.json], or --versus MAP GOAL ORIGINAL [challenger.json]. Choose 35, 65 or 90.');
    const kit=await require('../src/director.js').prepare(read(args[0]));
    const original=read(args[2]);
    const challenger=versus?kit.validate(read(args[3])):null;
    const report=require('../src/proving.js').analyse(kit,original,Number(args[1]),challenger);
    if(mode==='--recommend'){
      if(!report.improved)throw Object.assign(Error(report.reason),{issue:{code:'NO_IMPROVEMENT',message:report.reason}});
      return print(report.proposed);
    }
    return print(report);
  }
  if(mode==='--paths'){
    let mark=null;
    if(args[1]==='via'||args[1]==='avoid'){
      const [mode,x,y]=args.splice(1,3);
      if(![x,y].every(v=>/^(0|[1-9][0-9]*)$/.test(v)))throw Error('Use via X Y or avoid X Y with integer coordinates.');
      mark={mode,at:[Number(x),Number(y)]};
    }
    if(args.length<1||args.length>2)throw Error('Use --paths MAP [via X Y | avoid X Y] [combat.json or layout.json].');
    const kit=await require('../src/director.js').prepare(read(args[0]));
    const input=read(args[1]);
    const game=input?.format==='le-director/1'?{layout:input}:require('../src/combat.js').replay(kit,input);
    return print(require('../src/pathfinder.js').analyse(kit,game.layout,game.settings,mark));
  }
  if(mode==='--rewind'){
    if(args.length<2||args.length>3||!/^(0|[1-9][0-9]*)$/.test(args[1]))
      throw new Error('Use --rewind MAP TURN [run.json] with a non-negative integer turn.');
    const kit=await require('../src/director.js').prepare(read(args[0]));
    return print(require('../src/debrief.js').inspect(kit,read(args[2])).prefix(Number(args[1])));
  }
  if(!['','--debrief','--combat','--balance','--direct','--encounters','--compile','--phaseone','--revision','--apply','--review'].includes(mode)||
    (['--debrief','--combat','--balance','--apply','--review','--direct','--encounters'].includes(mode)?(args.length<1||args.length>2):args.length>1))
    throw new Error('Use [--compile|--revision|--phaseone] [map.json] or --prove|--recommend MAP GOAL [layout.json] or --versus MAP GOAL ORIGINAL [challenger.json] or --paths MAP [via X Y | avoid X Y] [combat.json or layout.json] or --debrief MAP [run.json] or --rewind MAP TURN [run.json] or --combat MAP [run.json] or --balance MAP [run.json] or --direct MAP [light|standard|intense] or --encounters MAP [layout.json] or --review BASE [run.json] or --apply base.json [patch.json].');
  let source=read(args[0]);
  if(mode==='--debrief'||mode==='--combat'||mode==='--balance'){
    const kit=await require('../src/director.js').prepare(source);
    if(mode==='--debrief')return print(require('../src/debrief.js').analyse(kit,read(args[1])));
    const C=require('../src/combat.js');
    const game=C.replay(kit,read(args[1]));
    print(mode==='--balance'?C.balance(kit,game.layout,game.settings):
      {format:'le-result/1',base:kit.base,player:game.p,bots:game.bots});
    return;
  }
  if(mode==='--direct'||mode==='--encounters'){
    const kit=await require('../src/director.js').prepare(source);
    print(mode==='--direct'?kit.suggest(args[1]):kit.analyse(read(args[1])));
    return;
  }
  if(mode==='--review'){
    print(await require('../src/playtester.js').review(source,read(args[1])));
    return;
  }
  if(mode==='--revision'){
    console.log(await Architect.revision(source));
    return;
  }
  if(mode==='--apply')source=await Architect.apply(source,read(args[1]));
  const report=Level.check(source);
  if(!report.ok){print(report);process.exitCode=1;return;}
  if(mode==='--phaseone')return print(require('../src/translator.js').phaseOne(source));
  print(mode==='--compile'?Level.compile(source):mode==='--apply'?source:report);
}
main().catch(e=>{
  print({ok:false,issues:[e.issue||{code:'INPUT',message:e.message}]});
  process.exitCode=e.issue?1:2;
});
