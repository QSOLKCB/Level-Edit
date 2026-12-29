// Apache-2.0 · The Factory. Task identity and results never include scheduling or timing.
const LevelFactory=(()=>{
  const node=typeof module!=='undefined';
  const api=node?require('./api.js'):LevelEdit;
  const generate=node?require('./generator.js'):GeneratePlan;
  const {canonical}=node?require('./architect.js'):Architect;
  const version='1.0.0',format='le-factory/1';
  const limits={workers:8,count:1000,agents:1000,jobBytes:4000000,resultBytes:32000000};
  const encoder=new TextEncoder();
  function check(ok,message){
    if(!ok)throw Object.assign(Error(message),{issue:{code:'FACTORY',message}});
  }
  function snapshot(input,max){
    let text;
    try{
      text=JSON.stringify(input,(_,v)=>{
        if(!['string','boolean','object','number'].includes(typeof v)||
            typeof v==='number'&&!Number.isFinite(v))throw Error();
        return v;
      });
    }catch{check(false,'Use finite, acyclic JSON data.');}
    check(encoder.encode(text).length<=max,'Input exceeds '+max+' bytes.');
    return JSON.parse(text);
  }
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  function integer(n,min,max,key){
    check(Number.isInteger(n)&&n>=min&&n<=max,key+' must be an integer from '+min+' to '+max+'.');
  }
  function prepare(input){
    const job=snapshot(input,limits.jobBytes);
    check(object(job)&&job.format===format,'Expected a le-factory/1 job.');
    const {mode}=job;
    check(['generate','simulate','requests'].includes(mode),'Unknown Factory mode.');
    const fields=mode==='requests'?['requests']:['seed','count','agents',
      ...(mode==='generate'?['size','style']:['map','layout'])];
    for(const k of Object.keys(job))check(['format','mode',...fields].includes(k),'Unknown job field '+k.slice(0,64)+'.');
    if(mode==='requests'){
      check(Array.isArray(job.requests),'Supply an array of API requests.');
      integer(job.requests.length,1,limits.count,'requests.length');
    }else{
      integer(job.count,1,limits.count,'count');
      integer(job.seed,0,4294967295,'seed');
      integer(job.agents,1,limits.agents,'agents');
      if(mode==='generate'){
        check(['compact','standard','large'].includes(job.size),'Choose compact, standard or large.');
        check(['light','standard','intense'].includes(job.style),'Choose light, standard or intense.');
      }else{
        check(object(job.map),'Provide a map to simulate.');
        if(Object.hasOwn(job,'layout'))check(object(job.layout),'Expected a Director layout.');
      }
    }
    return job;
  }
  async function digest(value){
    const bytes=encoder.encode(canonical(value));
    const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  }
  // Each worker sees only the inputs for its own row.
  function task(job,index){
    if(job.mode==='requests')return {request:job.requests[index]};
    if(job.mode==='generate')return {generate:{...job,seed:(job.seed+index)>>>0}};
    const request={api:api.version,op:'simulate',map:job.map,
      seed:(job.seed+index*job.agents)>>>0,agents:job.agents};
    if(job.layout)request.layout=job.layout;
    return {request};
  }
  async function execute(work){
    if(!work.generate)return {reply:await api.run(work.request)};
    const {seed,size,style,agents}=work.generate;
    const map=generate(seed,size);
    const directed=await api.run({api:api.version,op:'direct',map,style});
    if(!directed.ok)return {map,reply:directed};
    const layout=directed.result;
    const reply=await api.run({api:api.version,op:'simulate',map,layout,seed,agents});
    return {map,layout,reply};
  }

  // One outstanding task per lane. Browser workers use the same source offline.
  function workerLane(){
    let worker,url,pending,failure;
    const bun=node&&typeof Bun!=='undefined';
    if(bun){
      worker=new Worker(require.resolve('../cli/worker.cjs'));
    }else if(node){
      const {Worker}=require('node:worker_threads');
      worker=new Worker(require.resolve('../cli/worker.cjs'));
    }else{
      const entry=globalThis.document?.getElementById('factorySource');
      const inline=typeof bundledWorker==='string'?bundledWorker:entry&&
        Array.from(document.querySelectorAll('script[data-factory]'),s=>s.textContent).join('\n')+'\n'+entry.textContent;
      if(inline)url=URL.createObjectURL(new Blob(['const RainlineData=',JSON.stringify(RainlineData),';\n',inline],{type:'text/javascript'}));
      try{worker=new Worker(url||new URL('src/factory-worker.js',document.baseURI));}
      catch(e){if(url)URL.revokeObjectURL(url);throw e;}
    }
    function fail(e){
      failure=Error(e.message||'Factory worker stopped.');
      pending?.reject(failure);
    }
    function receive(data){
      if(data.error)fail(data);
      else pending.resolve(data.value);
      pending=null;
    }
    if(node&&!bun){
      worker.on('message',receive);
      worker.on('error',fail);
      worker.on('exit',()=>fail(Error('Factory worker exited.')));
    }else{
      worker.onmessage=e=>receive(e.data);
      worker.onerror=fail;
      if(bun)worker.addEventListener('close',()=>fail(Error('Worker exited.')));
      worker.onmessageerror=fail;
    }
    return {
      submit(work){
        if(failure)throw failure;
        return new Promise((resolve,reject)=>{
          pending={resolve,reject};
          worker.postMessage(work);
        });
      },
      close(){if(url)URL.revokeObjectURL(url);return worker.terminate();}
    };
  }
  function summary(rows){
    const s={accepted:0,rejected:0,agents:0,wins:0,losses:0,timeouts:0,turns:0};
    for(const {reply} of rows){
      if(!reply.ok){s.rejected++;continue;}
      s.accepted++;
      if(reply.op==='simulate')for(const k of ['agents','wins','losses','timeouts','turns'])s[k]+=reply.result[k];
    }
    return s;
  }
  async function run(input,options={}){
    const {workers=1,limit=limits.count,previous,storage,onProgress,signal}=options;
    integer(workers,1,limits.workers,'workers');
    integer(limit,1,limits.count,'limit');
    check(!(storage&&previous),'Use a single checkpoint source.');
    const started=performance.now(),job=prepare(input);
    const prior=previous===undefined?null:snapshot(previous,limits.resultBytes+limits.jobBytes+100000);
    const total=job.mode==='requests'?job.requests.length:job.count;
    const jobId=await digest({version,api:api.version,job});
    const header={format:'le-results/1',version,jobId,total};
    const slots=new Array(total);
    let bytes=0,done=0;
    function account(row){
      bytes+=encoder.encode(JSON.stringify(row)).length;
      check(bytes<=limits.resultBytes,'Result budget exceeded. Split the job.');
    }
    function fingerprint({index,digest:ignored,...payload}){
      return digest({jobId,index,payload});
    }
    const seal=rows=>digest({jobId,rows:rows.map(row=>row.digest)});
    async function restore(row){
      check(object(row)&&object(row.reply),'Malformed checkpoint row.');
      integer(row.index,0,total-1,'index');
      check(!slots[row.index]&&row.digest===await fingerprint(row),'Duplicate or damaged checkpoint row '+row.index+'.');
      account(row);
      slots[row.index]=row;
      done++;
    }
    if(prior!==null){
      check(object(prior)&&Object.keys(header).every(k=>prior[k]===header[k])&&Array.isArray(prior.rows),
        'Checkpoint belongs to a different job.');
      check(canonical(prior.job)===canonical(job),'Checkpoint input changed.');
      for(const row of prior.rows)await restore(row);
      const rows=slots.filter(Boolean);
      check(prior.rows.every((row,i)=>row===rows[i])&&prior.receipt===await seal(rows),'Checkpoint receipt mismatch.');
      check(prior.complete===(done===total)&&canonical(prior.summary)===canonical(summary(rows)),
        'Checkpoint summary changed.');
    }
    if(storage)for(const row of storage.open(header))await restore(row);
    const reused=done,queue=[];
    for(let i=0;i<total&&queue.length<limit;i++)if(!slots[i])queue.push(i);
    const lanes=[],width=Math.min(workers,queue.length);
    let cursor=0,stopped=false;
    async function consume(lane){
      try{
        while(!stopped&&!signal?.aborted&&cursor<queue.length){
          const index=queue[cursor++],work=task(job,index);
          const data=lane?await lane.submit(work):await execute(work);
          if(stopped)return;
          if(data.reply.exit===3)throw Error('Internal engine failure at index '+index+'.');
          const row={index,...data};
          row.digest=await fingerprint(row);
          if(stopped)return;
          account(row);
          storage?.save(row);
          slots[index]=row;
          done++;
          onProgress?.({done,total,index});
        }
      }catch(e){stopped=true;throw e;}
    }
    // Bun may otherwise exit between the last worker closing and the Web
    // Crypto digest resolving. Keep the batch alive through its final receipt.
    const live=node&&typeof Bun!=='undefined'?setInterval(()=>{},1000):null;
    try{
      return await finish();
    }finally{if(live)clearInterval(live);}
    async function finish(){
      try{
        if(width>1)for(let i=0;i<width;i++)lanes.push(workerLane());
        if(width>1)await Promise.all(lanes.map(consume));
        else if(width)await consume(null);
      }finally{
        stopped=true;
        await Promise.all(lanes.map(lane=>lane.close()));
      }
      const rows=slots.filter(Boolean);
      const result={...header,job,complete:done===total,summary:summary(rows),rows,receipt:await seal(rows)};
      const elapsedMs=performance.now()-started;
      const executed=done-reused;
      const stats={workers:width,executed,reused,elapsedMs,tasksPerSecond:elapsedMs?executed*1000/elapsedMs:0};
      return {result,stats};
    }
  }
  async function benchmark(input,{workers=2,onProgress}={}){
    integer(workers,2,limits.workers,'workers');
    const job=prepare(input);
    check((job.count??job.requests.length)>1,'Benchmark needs at least two tasks.');
    const progress=phase=>p=>onProgress?.({...p,phase});
    const serial=await run(job,{workers:1,onProgress:progress('serial')});
    const parallel=await run(job,{workers,onProgress:progress('parallel')});
    check(serial.result.receipt===parallel.result.receipt,'Serial and parallel results differ.');
    return {result:parallel.result,stats:{serial:serial.stats,parallel:parallel.stats,
      matched:true,speedup:parallel.stats.elapsedMs?serial.stats.elapsedMs/parallel.stats.elapsedMs:null}};
  }
  return Object.freeze({version,format,limits:Object.freeze(limits),run,benchmark,execute});
})();
if(typeof module!=='undefined')module.exports=LevelFactory;
else globalThis.LevelFactory=LevelFactory;
