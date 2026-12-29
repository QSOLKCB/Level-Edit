#!/usr/bin/env bun
// Apache-2.0 · CLI transport only. Only explicit Factory checkpoints write files.
const fs=require('node:fs');
const {once}=require('node:events');
const api=require('../src/api.js');
const info=api.capabilities(),{commands,limits}=info;
const flag=k=>'--'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
function usage(op){
  const {positionals,options}=commands[op];
  const args=positionals.map(k=>k.toUpperCase());
  for(const [key,type] of Object.entries(options)){
    const arg=type==='flag'?'':type==='point'?' X Y':' '+type.toUpperCase();
    args.push('['+flag(key)+arg+']');
  }
  return [op,...args].join(' ');
}
function help(){
  return ['Level-Edit '+info.cli+' · API '+info.api,'Usage  level-edit COMMAND [--json | --raw] [--compact]',
    'Use - for one input document on stdin. Only Factory checkpoints write files.',
    ...info.operations.map(op=>'  '+usage(op)+'\n    '+commands[op].description),
    '  world WORLD [--journey FILE] --format godot --asset   Emit a project ZIP',
    '  world WORLD --format rainline [--seed N] [--terrain classic|watershed] --asset   Emit a fresh Godot FPS ZIP',
    '  world WORLD --format rainline --terrain watershed --preview --raw   Inspect site layouts',
    '  export MAP --format godot|three|glb --asset   Emit file bytes on stdout',
    '  request [FILE|-]   Run one API request',
    '  batch [FILE|-]     JSONL in and out, one reply per line',
    '  mcp                Serve local MCP tools on stdin/stdout',
    '  http [--port N]    Serve JSON on 127.0.0.1 (default 7315, 0 chooses a free port)',
    require('./factory.cjs').usage,
    'Use schema request --raw for all request shapes. Exit 0 success, 1 rejection, 2 input, 3 internal.'].join('\n');
}
function fail(code,message){throw Object.assign(Error(message),{issue:{code,message}});}
function error(e){
  return {api:info.api,id:null,op:null,ok:false,exit:e.issue?2:3,
    issues:[e.issue||{code:'INTERNAL',message:'Unexpected CLI failure.'}]};
}
function parse(data){
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(data);}catch{fail('UTF8','Use UTF-8 input.');}
  try{return JSON.parse(text);}catch{fail('JSON','Expected one JSON value.');}
}
async function* chunks(path){
  try{
    if(path==='-'){
      // A pipe from a non-JS caller can reach EOF before Bun's stdin iterator
      // delivers its data. Read fd 0 in bounded pieces, including short reads.
      const buffer=Buffer.alloc(65536);
      while(true){
        let n;
        try{n=fs.readSync(0,buffer,0,buffer.length,null);}
        catch(e){
          if(e.code==='EINTR')continue;
          if(e.code!=='EAGAIN')throw e;
          await new Promise(resolve=>setTimeout(resolve,5));
          continue;
        }
        if(!n)return;
        yield Buffer.from(buffer.subarray(0,n));
      }
    }
    for await(const chunk of fs.createReadStream(path))yield chunk;
  }catch{fail('READ','Cannot read the input file or stdin.');}
}
async function read(path,max){
  let size=0;
  const parts=[];
  for await(const part of chunks(path)){
    size+=part.length;
    if(size>max)fail('LIMIT','Input exceeds '+max+' bytes.');
    parts.push(part);
  }
  return parse(Buffer.concat(parts));
}
async function write(response,compact=false,raw=false){
  const result=JSON.stringify(raw&&response.ok?response.result:response,null,compact?0:2);
  const stream=raw&&!response.ok?process.stderr:process.stdout;
  if(!stream.write(result+'\n'))await once(stream,'drain');
  process.exitCode=Math.max(process.exitCode||0,response.exit);
}
// Buffer a single bounded line. Discard any overflow up to LF and then resume.
async function* lines(path,max){
  const line=Buffer.alloc(max+1);
  let length=0;
  function flush(){
    if(length&&length<=line.length&&line[length-1]===13)length--;
    const data=length>max?null:line.subarray(0,length);
    length=0;
    return data;
  }
  for await(const chunk of chunks(path)){
    let start=0;
    while(start<chunk.length){
      const end=chunk.indexOf(10,start),until=end<0?chunk.length:end;
      if(length<line.length)chunk.copy(line,length,start,until);
      length+=until-start;
      if(end<0)break;
      yield flush();
      start=end+1;
    }
  }
  if(length)yield flush();
}
async function batch(path){
  for await(const line of lines(path,limits.requestBytes)){
    let response;
    try{
      if(!line)fail('LIMIT','Request line exceeds '+limits.requestBytes+' bytes.');
      response=await api.run(parse(line));
    }catch(e){response=error(e);}
    await write(response,true);
  }
}
async function command(op,args){
  if(!Object.hasOwn(commands,op))fail('OPERATION','Choose a command from capabilities or --help.');
  const {positionals,options}=commands[op];
  const q={api:info.api,op},files=[];
  const bad=()=>fail('USAGE','Use level-edit '+usage(op));
  function take(){
    if(!args.length||args[0].startsWith('--'))bad();
    return args.shift();
  }
  function number(){
    const s=take();
    if(!/^(0|[1-9][0-9]*)$/.test(s)||!Number.isSafeInteger(+s))bad();
    return Number(s);
  }
  function assign(key,type){
    if(Object.hasOwn(q,key))bad();
    switch(type){
      case 'flag':q[key]=true;break;
      case 'point':q[key]=[number(),number()];break;
      case 'generations':case 'pace':case 'evolutionSeed':case 'validationSeed':
      case 'rainSeed':case 'seed':case 'count':case 'goal':case 'turn':q[key]=number();break;
      case 'schemaName':case 'style':case 'worldFormat':case 'terrain':case 'exportFormat':q[key]=take();break;
      default:q[key]=take();files.push(key);
    }
  }
  let i=0;
  while(args.length){
    if(args[0].startsWith('--')){
      const token=args.shift(),key=Object.keys(options).find(k=>flag(k)===token);
      if(!key)bad();
      assign(key,options[key]);
    }else{
      if(i>=positionals.length)bad();
      const key=positionals[i++];
      assign(key,info.fields[key]);
    }
  }
  if(i!==positionals.length)bad();
  if(files.filter(k=>q[k]==='-').length>1)fail('STDIN','Only one document can use stdin.');
  for(const key of files)q[key]=await read(q[key],limits.documentBytes);
  return api.run(q);
}
async function main(args){
  if(!args.length||args.length===1&&['help','--help','-h'].includes(args[0]))return console.log(help());
  if(args.length===1&&args[0]==='--version')return console.log(info.cli);
  if(args[0]==='mcp'||args[0]==='http'){
    const [mode,flag,value]=args;
    if(args.length!==1&&!(mode==='http'&&args.length===3&&flag==='--port'&&/^(0|[1-9][0-9]{0,4})$/.test(value)&&+value<=65535)){
      console.error('Use level-edit mcp or level-edit http [--port 0..65535]');
      process.exitCode=2;
      return;
    }
    if(mode==='http')return require('./http.cjs').serve(Number(value??info.bridge.port),parse);
    return require('./mcp.cjs').serve(lines,parse,async response=>{
      if(!process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain');
    });
  }
  const asset=args.includes('--asset'),raw=args.includes('--raw'),compact=args.includes('--compact');
  const filtered=args.filter(x=>!['--asset','--raw','--compact','--json'].includes(x));
  const op=filtered.shift();
  try{
    if(asset){
      if(args.includes('--preview'))fail('FLAGS','Choose either --preview or --asset.');
      if(args.includes('--summary'))fail('FLAGS','Choose either --summary or --asset.');
      if(!['world','export'].includes(op)||raw||compact||args.includes('--json')||args.indexOf('--asset')!==args.lastIndexOf('--asset'))
        fail('FLAGS','Use --asset only with export or world, without JSON output flags.');
      const reply=await command(op,filtered);
      if(!reply.ok)return await write(reply,false,true);
      const file=reply.result;
      if(file.format!=='le-asset/1')fail('FLAGS','Choose --format godot or rainline for a world, or godot, three or glb for a map.');
      const bytes=Buffer.from(file.content,file.encoding);
      if(!process.stdout.write(bytes))await once(process.stdout,'drain');
      return;
    }
    if(op==='factory'){
      if(raw)fail('FLAGS','Factory emits a result and execution statistics. Omit --raw.');
      return await require('./factory.cjs').main(filtered,read);
    }
    if(raw&&(args.includes('--json')||op==='batch'))fail('FLAGS','Use --raw only for a single result without --json.');
    if(op==='batch'||op==='request'){
      if(filtered.length>1||filtered[0]?.startsWith('--'))fail('USAGE','Supply one file or stdin.');
      const path=filtered[0]??'-';
      if(op==='batch')return await batch(path);
      return await write(await api.run(await read(path,limits.requestBytes)),compact,raw);
    }
    await write(await command(op,filtered),compact,raw);
  }catch(e){await write(error(e),compact||op==='batch',raw||asset);}
}
main(process.argv.slice(2));
