// Apache-2.0 · The open dialog stages a complete replay before offering replacement.
(()=>{
  const panel=$('projectPanel'),save=$('projectSave'),apply=$('projectApply');
  const labels={source:'Editable map',director:'Director',walk:'Latest walk',combat:'Last fight',
    world:'World Builder',journey:'Journey'};
  let ticket=0,baseline,session,preview;
  function snapshot(){
    return {source:current,director:Studio.record(),walk:Runs.recording(),combat:Lab.recording(),
      ...WorldSession.snapshot()};
  }
  function unchanged(){
    const now=snapshot();
    if(Object.keys(now).some(k=>now[k]!==baseline[k])||stroke||selection)
      throw Error('Workspace changed. Close Projects and review the current files again.');
  }
  function active(id){return panel.open&&ticket===id;}
  function status(message,bad=false){
    $('projectStatus').textContent=message;
    $('projectStatus').className=bad?'bad':'';
  }
  function tag(name,value){
    const el=document.createElement(name);
    el.textContent=value;
    return el;
  }
  function describe(state){
    const {docs,map,validation,walk,fight,campaign}=state;
    const route=validation.route?validation.steps+' steps':'unsolved';
    const rooms=map.rooms?.filter(r=>r[4]).length||0;
    return {
      source:map.name+' · '+docs.source.format+' · '+rooms+' named rooms · '+route+
        (map.survey?(validation.ok?' · survey passed':' · check survey'):''),
      director:docs.director&&docs.director.units.length+' drones · '+docs.director.zones.length+' zones',
      walk:docs.walk&&docs.walk.route.length+' steps · '+(walk?.complete?'complete':docs.walk.origin),
      combat:docs.combat&&(fight?fight.turn+' turns · '+fight.hp+' HP · '+fight.status:
        docs.combat.actions.replace(/[stx]./g,'!').length+' turns'),
      world:docs.world&&docs.world.name+' · '+docs.world.levels.length+' levels',
      journey:docs.journey&&(campaign?campaign.steps+' steps · '+(campaign.complete?'complete':'in progress'):
        docs.journey.legs.length+' visits')
    };
  }
  function hashes(state,title){
    const box=$('projectHashes');
    box.append(tag('b',title),tag('code','Source '+state.sourceRevision),tag('code','Map '+state.mapRevision));
    if(state.docs.world)box.append(tag('code','World '+(state.worldKit?.base||state.docs.journey.base)));
  }
  function inventory(){
    $('projectTitle').textContent='Save project';
    $('projectNote').textContent='The editable source includes its survey. Choose the recordings and campaign to take with it.';
    $('projectItems').replaceChildren();
    $('projectHashes').replaceChildren();
    const descriptions=describe(session);
    const missing={director:'Apply a layout in Director.',walk:'Play a route or open a walk in Review runs.',
      combat:'Play or open a run in Combat Lab.',world:'Open a campaign in World Builder.',journey:'No active journey.'};
    for(const [kind,title] of Object.entries(labels)){
      const row=tag('label',''),box=tag('input',''),detail=tag('span','');
      const stale=session.stale.includes(kind);
      box.type='checkbox';box.name=kind;
      box.disabled=!session.docs[kind]||stale||kind==='source';
      box.checked=kind==='source'||(!box.disabled&&!session.omit.has(kind));
      box.onchange=()=>box.checked?session.omit.delete(kind):session.omit.add(kind);
      detail.append(tag('b',title),tag('span',descriptions[kind]||missing[kind]));
      if(stale){
        const warning=tag('span','Different map revision · excluded');
        warning.className='bad';detail.append(warning);
      }
      row.append(box,detail);$('projectItems').append(row);
    }
    const world=choice('world'),journey=choice('journey');
    function linkJourney(){
      journey.checked=world.checked&&!session.omit.has('journey');
      journey.disabled=!world.checked;
    }
    world.addEventListener('change',linkJourney);linkJourney();
    hashes(session,'Current workspace');
    status(baseline.draft?'World Builder has an unapplied draft. Only the active campaign can be saved.':
      'Saved as one local .le-project.json file.');
    save.hidden=false;save.disabled=false;apply.hidden=true;apply.disabled=true;
  }
  function choice(kind){return $('projectItems').querySelector('[name="'+kind+'"]');}
  function compare(next){
    $('projectTitle').textContent='Review project';
    $('projectNote').textContent='Replacing clears map undo and redo, the pinned route and any layout or recordings missing from this file.';
    const before=describe(session),after=describe(next);
    const grid=tag('div','');
    grid.className='projectCompare';
    grid.append(tag('b','This workspace'),tag('b','After opening'));
    for(const [kind,title] of Object.entries(labels)){
      const left=tag('div',''),right=tag('div','');
      const kept=!next.docs.world&&(kind==='world'||kind==='journey');
      left.append(tag('b',title),tag('span',before[kind]||'None'));
      if(session.stale.includes(kind))left.append(tag('span','Different map revision'));
      right.append(tag('b',title),tag('span',after[kind]||(kept?'Unchanged':
        kind==='journey'?'Restart at spawn':before[kind]?'Cleared':'None')));
      grid.append(left,right);
    }
    $('projectItems').replaceChildren(grid);
    $('projectHashes').replaceChildren();
    hashes(session,'Current workspace');hashes(next,'Project file');
    status(next.docs.world&&baseline.draft?'Replacing the campaign discards the unapplied World Builder draft.':
      'All members checked. No changes until you replace the workspace.');
    save.hidden=true;apply.hidden=false;apply.disabled=false;
    panel.scrollTop=0;
  }
  $('projects').onclick=async()=>{
    const id=++ticket;
    baseline=snapshot();session=preview=null;
    $('projectRevisions').open=false;
    $('projectItems').replaceChildren();$('projectHashes').replaceChildren();
    $('projectTitle').textContent='Save project';$('projectNote').textContent='';
    save.hidden=false;save.disabled=apply.disabled=apply.hidden=$('projectOpen').disabled=true;
    panel.showModal();status('Checking revisions…');
    try{
      const sourceRevision=await Architect.revision(current),mapRevision=await Architect.revision(level);
      if(!active(id))return;
      unchanged();
      const {source,director,walk,combat,world,journey}=baseline;
      const docs={source,director,combat,world,journey},stale=[];
      if(director&&director.base!==mapRevision)stale.push('director');
      if(combat&&combat.layout.base!==mapRevision)stale.push('combat');
      if(walk){
        const {id,origin,plan,route}=walk;
        const base=id===Architect.canonical(level)?mapRevision:await Architect.revision(JSON.parse(id));
        if(base!==mapRevision)stale.push('walk');
        docs.walk={format:'le-run/1',base,origin,plan,route};
      }
      if(!active(id))return;
      session={sourceRevision,mapRevision,docs,stale,map:level,validation:report,omit:new Set()};
      inventory();$('projectOpen').disabled=false;
    }catch(e){if(active(id))status(e.message,true);}
  };
  save.onclick=async()=>{
    const id=++ticket;
    save.disabled=true;status('Checking selected recordings…');
    try{
      unchanged();
      const docs={source:session.docs.source};
      for(const kind of Object.keys(labels)){
        const box=choice(kind);
        if(!box.disabled&&box.checked)docs[kind]=session.docs[kind];
      }
      const file=await Project.pack(docs);
      if(!active(id))return;
      unchanged();
      download(slug()+'.le-project.json',file,true);
      status('Downloaded '+file.members.length+' verified members.');
    }catch(e){if(active(id))status(e.message,true);}
    finally{if(active(id))save.disabled=false;}
  };
  $('projectOpen').onclick=()=>$('projectFile').click();
  $('projectFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file||!session)return;
    const id=++ticket;
    preview=null;apply.disabled=save.disabled=true;
    status('Checking all members and replaying recordings…');
    try{
      if(file.size>Project.limit)throw Error('Project must be smaller than 1,000,000 bytes.');
      const bytes=await file.arrayBuffer();
      if(!active(id))return;
      const next=await Project.open(bytes);
      if(!active(id))return;
      unchanged();compare(next);preview=next;
    }catch(e){
      if(!active(id))return;
      inventory();status(e.message,true);
    }
  };
  apply.onclick=()=>{
    if(!preview||!panel.open)return;
    try{unchanged();}
    catch(e){apply.disabled=true;status(e.message,true);return;}
    // Install the prepared state synchronously. No file or storage access here.
    const {docs,map,kit,worldKit,campaign}=preview;
    clearTool();undo.length=redo.length=0;
    current=docs.source;level=map;
    Studio.restore(kit,docs.director);
    Runs.restore(map,docs.walk);
    Lab.restore(docs.combat);
    if(docs.world)WorldSession.restore(docs.world,worldKit,campaign);
    refresh();panel.close();toast('Opened '+map.name);
  };
  $('projectCancel').onclick=()=>panel.close();
  panel.onclose=()=>{if(!panel.open){ticket++;baseline=session=preview=null;}};
})();
