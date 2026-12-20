// bun tools/check.cjs [--compile|--revision|--phaseone] [map.json] or --review BASE [run.json] or --apply BASE [patch.json]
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
  if(!['','--compile','--phaseone','--revision','--apply','--review'].includes(mode)||
    (['--apply','--review'].includes(mode)?(args.length<1||args.length>2):args.length>1))
    throw new Error('Use [--compile|--revision|--phaseone] [map.json] or --review BASE [run.json] or --apply base.json [patch.json].');
  let source=read(args[0]);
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
