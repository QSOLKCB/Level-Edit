// Offline CLI transport. Only an explicit checkpoint directory permits writes.
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const factory=require('../src/factory.js');
const {canonical}=require('../src/architect.js');
const usage=[
  'level-edit factory run JOB [--workers N] [--checkpoint NEW_DIR | --resume DIR] [--limit N]',
  'level-edit factory benchmark JOB [--workers N]',
  'Use - for stdin. Supply a le-factory/1 job. See FACTORY.md and examples/factory.json.'
].join('\n');
function fail(message){
  throw Object.assign(Error(message),{issue:{code:'FACTORY',message}});
}
function checkpoint(folder,resume){
  // A complete row is published once, after flushing. A killed process can
  // leave a temporary file, which is never treated as a completed result.
  function publish(name,value){
    const tmp=path.join(folder,'.'+randomUUID()+'.tmp');
    const fd=fs.openSync(tmp,'wx',0o600);
    try{
      try{fs.writeFileSync(fd,JSON.stringify(value)+'\n');fs.fsyncSync(fd);}
      finally{fs.closeSync(fd);}
      fs.linkSync(tmp,path.join(folder,name));
    }finally{fs.unlinkSync(tmp);}
  }
  function load(name,max){
    const file=path.join(folder,name),stat=fs.lstatSync(file);
    if(!stat.isFile()||stat.size>max)fail('Invalid checkpoint file '+name+'.');
    return JSON.parse(fs.readFileSync(file,'utf8'));
  }
  return {
    *open(header){
      try{
        if(!resume){
          fs.mkdirSync(folder,{mode:0o700});
          publish('job.json',header);
          return;
        }
        if(canonical(load('job.json',1024))!==canonical(header))fail('Checkpoint belongs to a different job.');
        for(const name of fs.readdirSync(folder)){
          if(name==='job.json'||/^\.[a-f0-9-]+\.tmp$/.test(name))continue;
          if(!/^(0|[1-9]\d*)\.json$/.test(name))fail('Unexpected checkpoint file.');
          const row=load(name,factory.limits.resultBytes+1);
          if(!row||row.index+'.json'!==name)fail('Mismatched checkpoint index.');
          yield row;
        }
      }catch(e){
        if(e.issue)throw e;
        fail(resume?'Cannot read checkpoint. Check its path and JSON.':'Use a new checkpoint directory with an existing parent.');
      }
    },
    save(row){
      try{publish(row.index+'.json',row);}
      catch{fail('Could not commit row '+row.index+'. Check storage and use a single writer.');}
    }
  };
}
async function main(args,read){
  const action=args.shift();
  if(['help','--help'].includes(action))return console.log(usage);
  const file=args.shift();
  if(!['run','benchmark'].includes(action)||!file||file.startsWith('--'))fail(usage);
  const options={},seen=new Set();
  while(args.length){
    const flag=args.shift(),value=args.shift();
    if(!value||value.startsWith('--')||seen.has(flag))fail(usage);
    seen.add(flag);
    if(action==='benchmark'&&flag!=='--workers')fail(usage);
    if(flag==='--checkpoint'||flag==='--resume'){
      if(options.storage)fail(usage);
      options.storage=checkpoint(value,flag==='--resume');
    }else if(['--workers','--limit'].includes(flag)&&/^[1-9]\d*$/.test(value)){
      options[flag.slice(2)]=Number(value);
    }else fail(usage);
  }
  const job=await read(file,factory.limits.jobBytes);
  const output=await factory[action](job,options);
  process.exitCode=Math.max(0,...output.result.rows.map(row=>row.reply.exit));
  process.stdout.write(JSON.stringify(output)+'\n');
}
module.exports={main,usage};
