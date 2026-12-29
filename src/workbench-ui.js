// Apache-2.0 · Read-only local review. Never apply a patch or load a journey here.
const WorkbenchUI=(()=>{
  const panel=$('workbench'),picker=$('wbFile'),state=$('wbStatus');
  const {documentBytes}=InterfaceContracts.meta.limits;
  let ticket=0;
  function reset(){
    $('wbResult').hidden=$('wbReplay').disabled=$('wbSave').disabled=true;
    $('wbSave').onclick=$('wbReplay').onclick=$('wbReply').onclick=null;
    $('wbSteps').replaceChildren();
    $('wbSummary').replaceChildren();
    $('wbDetail').textContent=$('wbReceipt').textContent='';
    state.className='';
    state.textContent='Choose Workbench on a patch preview or a completed design review to capture your own.';
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
    return ++ticket;
  }
  function fail(message){
    state.className='bad';
    state.textContent=message;
  }
  function line(tag,label){
    const el=document.createElement(tag);
    el.textContent=label;
    return el;
  }
  function summary({request,evidence:e}){
    const box=$('wbSummary');
    if(request.op==='apply'){
      const {before,after,budget,simulation:s}=e;
      const edit=request.patch.ops[0];
      const label=budget.used===1&&edit[0]==='tile'?
        (edit[3]==='#'?'Wall':'Tile')+' at ('+edit[1]+', '+edit[2]+')':budget.used+' / '+budget.limit+' edits';
      box.append(line('strong',after.name+' · '+(before.steps??'No route')+' → '+after.steps+' steps'),
        line('div',label+' · Standard patrols · Seeds '+s.seed+'–'+(s.seed+s.agents-1)+
          ' · '+s.wins+' / '+s.agents+' clears'));
    }else{
      const {selected,budget,training,validation:v}=e;
      const range=g=>g.first+'–'+((g.first+g.count-1)>>>0);
      box.append(line('strong',request.brief.name+' · '+(selected?'Trial '+selected.trial+' selected':'No candidate')),
        line('div',budget.used+' / '+budget.limit+' trials · '+budget.rejected+' rejected · Search seeds '+range(training)));
      if(selected){
        const edit=e.trials[selected.trial-1].repair;
        if(edit)box.append(line('div',edit.level+' · Drone '+edit.unit+' · '+edit.from+' → '+edit.to));
        box.append(line('div','Validation seeds '+range(v)+' · '+v.wins+' / '+v.count+' clears'));
      }else box.append(line('div','Validation skipped'));
    }
  }
  function show(reply,replay){
    const bundle=reply.result;
    state.className='good';
    state.textContent=replay?'Verified · All steps match the saved bundle.':'Captured · Review the evidence before sharing.';
    summary(bundle);
    for(const {id,op,exit,receipt,issues} of bundle.steps){
      const row=line('li','');
      const result=line('span',exit?issues.map(i=>i.code).join(' · '):receipt.slice(0,12));
      result.className=exit?'bad':'good';
      const label=op==='apply'&&id!==bundle.request.id?'dry run':op;
      row.append(line('b',label),line('code',id),result);
      $('wbSteps').append(row);
    }
    $('wbDetail').textContent=text(bundle);
    $('wbLabel').textContent=(replay?'Replay':'Capture')+' receipt · SHA-256';
    $('wbReceipt').textContent=reply.receipt;
    $('wbResult').hidden=$('wbReplay').disabled=$('wbSave').disabled=false;
    $('wbSave').onclick=()=>download('review.workbench.json',bundle,true);
    $('wbReply').onclick=()=>download('workbench.reply.json',reply,true);
    $('wbReplay').onclick=()=>run(bundle);
  }
  async function run(review){
    const current=reset();
    state.textContent='Replaying review…';
    if(review instanceof File){
      if(review.size>documentBytes)return fail('LIMIT · Review exceeds '+documentBytes+' bytes.');
      try{
        const bytes=await review.arrayBuffer();
        review=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      }catch{
        if(current===ticket)fail('JSON · Choose a readable UTF-8 JSON file.');
        return;
      }
    }
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(current!==ticket||!panel.open)return;
    const reply=await LevelEdit.run({api:LevelEdit.version,op:'workbench',review});
    if(current!==ticket||!panel.open)return;
    if(!reply.ok)return fail(reply.issues[0].code+' · '+reply.issues[0].message);
    show(reply,review.format==='le-workbench/1');
  }
  function design(brief,validationSeed){
    return run({api:LevelEdit.version,id:'design',op:'design',brief,validationSeed});
  }
  $('openWorkbench').onclick=reset;
  $('patchReview').onclick=()=>{
    if(staged?.patch&&staged.base===current)
      run({api:LevelEdit.version,id:'repair',op:'apply',map:current,patch:staged.patch,dryRun:false});
  };
  $('wbDemo').onclick=()=>design(emberBrief,InterfaceContracts.defs.validationSeed.default);
  $('wbOpen').onclick=()=>picker.click();
  picker.onchange=()=>{
    const file=picker.files[0];
    picker.value='';
    if(file)run(file);
  };
  return {design};
})();
