// Apache-2.0 · Replay a bounded review. Saved steps are evidence, never commands.
const AgentWorkbench=(()=>{
  const {canonical}=typeof module!=='undefined'?require('./architect.js'):Architect;

  async function review(value,{run,checkArgs,input,limits}){
    const format='le-workbench/1',replay=value?.format===format;
    const request=replay?value.request:value;
    if(!['apply','design'].includes(request?.op))
      input('REVIEW','Supply an apply or design request, or a saved le-workbench/1 bundle.');
    checkArgs(request);
    if(!request.id||(request.op==='apply'?request.dryRun!==false:!Object.hasOwn(request,'validationSeed')))
      input('REVIEW','Include an id and set dryRun to false for apply or specify validationSeed for design.');

    const steps=[];
    async function record(q,control=false){
      const {id,op,exit,result,receipt,issues,report}=await run(q);
      if(exit&&!(control&&exit===1&&report)){
        throw Object.assign(Error(issues[0].message),{exit,issue:issues[0],report});
      }
      steps.push({id,op,exit,...(exit?{issues}:{receipt})});
      return result??report;
    }
    function step(op,args,control=false){
      const name='workbench/'+op;
      return record({api:request.api,op,id:request.id===name?name+'-2':name,...args},control);
    }

    async function repair(){
      const {map,patch}=request;
      const before=await step('validate',{map},true);
      await step('apply',{map,patch,dryRun:true});
      const next=await record(request);
      const after=await step('inspect',{map:next});
      const style='standard',budget={limit:64,used:patch.ops.length};
      const layout=await step('direct',{map:next,style});
      const simulation=await step('simulate',{map:next,layout,seed:101,agents:24});
      return {budget,style,before:{sourceRevision:patch.base,steps:before.steps??null},after,simulation};
    }
    async function design(){
      const {budget,training,simulations,trials,selected,candidates,validation}=await record(request);
      if(selected){
        const {world,journey}=candidates[0].expedition;
        const proof=await step('world',{world,journey});
        if(!proof.complete)throw Error('Incomplete campaign witness.');
      }
      const {first,count,wins,losses,timeouts,routeSimulations}=validation;
      return {budget,training,simulations,selected,
        trials:trials.map(({outcomes,...trial})=>trial),
        validation:{first,count,wins,losses,timeouts,simulations:validation.simulations,routeSimulations}};
    }
    const evidence=await (request.op==='apply'?repair():design());
    const bundle={format,request,steps,evidence};
    if(replay&&canonical(bundle)!==canonical(value)){
      const message='The saved review differs from its replay. Check the input and receipts.';
      throw Object.assign(Error(message),{issue:{code:'MISMATCH',message}});
    }
    // Include the terminal newline in the compact CLI and editor downloads.
    if(new TextEncoder().encode(JSON.stringify(bundle)).length+1>limits.documentBytes)
      input('LIMIT','The replay bundle exceeds the document limit.');
    return bundle;
  }
  return {review};
})();
if(typeof module!=='undefined')module.exports=AgentWorkbench;
