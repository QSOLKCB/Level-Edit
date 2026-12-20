// Keep trial plans separate from the open draft until the user chooses one.
(()=>{
  const panel=$('factory'),state=$('fxState'),fields=$('fxOptions'),progress=$('fxProgress');
  const workers=$('fxWorkers'),mode=$('fxMode'),run=$('fxRun'),bench=$('fxBench');
  const client=new LevelEditSDK.Client();
  let output,selected,controller;
  const serialOnly=location.protocol==='file:'&&!$('factorySource');
  if(serialOnly)workers.value='1';
  function status(message,bad=false){
    state.textContent=message;state.classList.toggle('bad',bad);
  }
  function job(){
    const value={format:'le-factory/1',mode:mode.value,seed:$('fxSeed').valueAsNumber,
      count:$('fxCount').valueAsNumber,agents:$('fxAgents').valueAsNumber};
    if(mode.value==='generate')return {...value,size:$('fxSize').value,style:$('fxStyle').value};
    return {...value,map:clone(current)};
  }
  function controls(){
    const generating=mode.value==='generate',busy=!!controller;
    for(const field of fields.querySelectorAll('input,select'))field.disabled=busy;
    workers.disabled=busy||serialOnly;
    $('fxStyle').disabled=$('fxSize').disabled=busy||!generating;
    $('fxCountLabel').textContent=generating?'Plans':'Cohorts';
    $('fxHint').textContent=(generating?'Each seed creates a plan with two relays and a Director layout.':
      'Each cohort tests consecutive seeds on the current map with the standard Director layout.')+
      (serialOnly?' Open the standalone build for parallel workers.':'');
    run.disabled=busy;
    run.textContent=output&&!output.result.complete?'Resume':'Run batch';
    bench.disabled=busy||workers.value==='1'||$('fxCount').valueAsNumber<2;
    $('fxJob').disabled=busy;
    $('fxReport').disabled=busy||!output;
    $('fxLoad').disabled=busy;
  }
  function reset(){
    output=null;selected=null;
    progress.value=0;$('fxOutput').hidden=true;
    status('Ready · Your editor draft stays untouched.');controls();
  }
  fields.oninput=e=>e.target===workers?controls():reset();
  function select(row,button){
    for(const b of $('fxList').children)b.setAttribute('aria-pressed',b===button);
    selected=row;
    const source=row.map||output.result.job.map;
    const canvas=$('fxMap'),c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    const accepted=row.reply.ok;
    $('fxName').textContent=accepted?source.name:row.reply.issues[0].message;
    for(const id of ['fxLoad','fxSave','fxLayout'])$(id).hidden=!accepted||!row.map;
    if(!accepted)return;
    const world=Level.world(Level.compile(source)),path=Level.check(source).route;
    const s=Math.min((canvas.width-52)/world.w,(canvas.height-52)/world.h);
    Art.board(c,world,{s,x:(canvas.width-world.w*s)/2,y:(canvas.height-world.h*s)/2},
      Level.trace(world,path).map(([x,y])=>y*world.w+x),null,'#',false);
  }
  function render(){
    const {result,stats}=output,{rows,summary:s,job:q}=result;
    progress.max=result.total;progress.value=rows.length;
    const rate=r=>r.tasksPerSecond.toFixed(1);
    const speed=stats.matched?'Matched · '+rate(stats.serial)+' serial / '+rate(stats.parallel)+
      ' parallel tasks/s · '+stats.speedup?.toFixed(2)+'×':
      rate(stats)+' tasks/s · '+stats.reused+' reused';
    status((result.complete?'Complete':'Paused')+' · '+rows.length+' / '+result.total+' · '+speed);
    $('fxSummary').textContent=s.wins+' / '+s.agents+' wins   ·   '+s.turns+' turns   ·   '+
      s.rejected+' rejected   ·   SHA-256 '+result.receipt.slice(0,12);
    $('fxOutput').hidden=!rows.length;
    const list=$('fxList');list.replaceChildren();list.scrollTop=0;
    for(const row of rows){
      const b=document.createElement('button'),r=row.reply.result;
      b.className='fxLine';
      const seed=(q.seed+row.index*(q.mode==='generate'?1:q.agents))>>>0;
      for(const value of [seed,r?.steps??'—',r?Math.round(r.winRate*100)+'%':'Error']){
        const cell=document.createElement('span');cell.textContent=value;b.append(cell);
      }
      b.onclick=()=>select(row,b);list.append(b);
    }
    list.firstChild?.click();
  }
  async function start(compare){
    if(controller)return;
    const options={workers:+workers.value,onProgress:({done,total,phase})=>{
      progress.max=total;progress.value=done;
      status((phase||'Running')+' · '+done+' / '+total+' tasks');
    }};
    const resume=!compare&&output&&!output.result.complete;
    if(resume)options.previous=output.result;
    controller=new AbortController();
    options.signal=controller.signal;
    $('fxPause').disabled=compare;
    controls();status('Starting…');progress.value=0;
    $('fxOutput').hidden=true;
    try{
      output=compare?await client.benchmark(job(),options):await client.factory(job(),options);
      render();
    }catch(e){
      if(output)render();
      status(e.message,true);
    }finally{
      controller=null;$('fxPause').disabled=true;controls();
    }
  }
  $('openFactory').onclick=()=>{
    if(!controller&&mode.value==='simulate'&&output&&Architect.canonical(current)!==Architect.canonical(output.result.job.map))reset();
    controls();panel.showModal();panel.scrollTop=0;
  };
  $('fxPause').onclick=()=>{
    controller?.abort();$('fxPause').disabled=true;status('Finishing active tasks…');
  };
  $('fxJob').onclick=()=>{
    if(!fields.querySelector(':invalid'))download('factory.json',job());
    else fields.querySelector(':invalid').reportValidity();
  };
  $('fxReport').onclick=()=>download('factory-report.json',output,true);
  $('fxSave').onclick=()=>download('factory-'+selected.index+'.plan.json',selected.map);
  $('fxLayout').onclick=()=>download('factory-'+selected.index+'.director.json',selected.layout);
  $('fxLoad').onclick=()=>{
    if(!selected?.map||controller||stroke||!Level.check(selected.map).ok)return;
    replace(clone(selected.map));panel.close();toast('Opened '+level.name+' · Undo available');
  };
  run.onclick=()=>start(false);
  bench.onclick=()=>start(true);
  controls();
})();
