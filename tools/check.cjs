// Usage: bun tools/check.cjs [--compile] [map.json] or read stdin.
const fs = require('node:fs');
const Level = require('../src/engine.js');
const args = process.argv.slice(2);
const compile = args[0]==='--compile';
if (compile) args.shift();
function print(value){console.log(JSON.stringify(value,null,2));}
try{
  if(args.length>1)throw new Error('Expected one file path or stdin.');
  const input=fs.readFileSync(args[0]||0);
  if(input.length>100000)throw new Error('Input exceeds 100,000 bytes.');
  const map=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input));
  const report=Level.check(map);
  print(compile&&report.ok?Level.compile(map):report);
  if(!report.ok)process.exitCode=1;
}catch(e){
  print({ok:false,issues:[{code:'INPUT',message:e.message}]});
  process.exitCode=2;
}
