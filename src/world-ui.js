// Apache-2.0 · The campaign and its editable draft are separate from the map editor.
const WorldSession=(()=>{
  const el=id=>$('wc'+id),panel=$('worldPanel');
  const key='level-edit:world:1:'+location.pathname;
  let world,kit,report,draft,timer,epoch=0,showRoute=true;
  const linkHistory=[];
  const relayKey='phaseone:relay:1:/PhaseOne/relay.html';
  function relayAvailable(){
    try{el('Return').hidden=!localStorage.getItem(relayKey);}
    catch{el('Return').hidden=true;}
  }
  addEventListener('storage',relayAvailable);
  el('Return').onclick=async()=>{
    pause();
    try{
      const data=JSON.parse(localStorage.getItem(relayKey));
      if(!data?.journey)throw Error();
      await load(data.world,data.journey);
    }catch(e){problem(e);}
  };
  el('CombatDemo').onclick=async()=>{
    if(report?.steps&&!confirm('Start Black Current and replace this local journey?'))return;
    try{await load(clone(currentWorld));}catch(e){problem(e);}
  };
  function tag(type,label){
    const element=document.createElement(type);
    if(label!==undefined)element.textContent=label;
    return element;
  }
  function button(label,fn){
    const b=tag('button',label);
    b.onclick=fn;
    return b;
  }
  function message(text,bad=false){
    el('Msg').textContent=text;
    el('Msg').className=bad?'bad':'good';
  }
  function problem(e){
    const issue=e.issue;
    message(issue?[issue.path,issue.code,issue.message].filter(Boolean).join(' · '):'Cannot read this JSON file.',true);
  }
  function pause(){
    clearInterval(timer);timer=null;el('Auto').textContent='Auto run';
  }
  function persist(){
    try{
      localStorage.setItem(key,JSON.stringify({world,journey:report.journey}));
      el('Storage').textContent='Saved on this device';
    }catch{el('Storage').textContent='Storage unavailable · save both files';}
  }
  function tab(selected){
    pause();epoch++;
    for(const [button,view] of [['Play','Game'],['Build','Edit'],['Graph','GraphView']]){
      el(button).setAttribute('aria-pressed',button===selected);
      el(view).hidden=button!==selected;
    }
    el('Graph').disabled=false;
    el('Import').disabled=el('CombatDemo').disabled=selected!=='Play';
    el('Title').textContent=world.name;
    terrain.install(world);
  }
  function mode(build){
    tab(build?'Build':'Play');
    if(build){
      draft??=clone(world);
      drawDraft();
      message('Edit a copy. Each level awards its pass when you reach E.');
    }else{
      draw();
      message(instructions());
    }
  }
  // Compare only connections. Never transplant a recording to a new world revision.
  function interrupted(source){
    if(Architect.canonical({...source,links:world.links})!==Architect.canonical(world))return;
    const {legs}=report.journey,earned=new Set();
    for(let i=0;i+1<legs.length;i++){
      const from=legs[i].level,to=legs[i+1].level;
      earned.add(from);
      if(source.links.some(l=>l.from===from&&l.to===to&&l.requires.every(id=>earned.has(id))))continue;
      const prefix=kit.review({...report.journey,legs:legs.slice(0,i+1)});
      return 'Current journey first breaks at visit '+(i+1)+' · '+find(from).map.name+' → '+
        find(to).map.name+' · '+prefix.passes.join(' + ');
    }
  }
  async function graph(editing,failure){
    pause();
    const ticket=++epoch,source=editing?clone(draft):world;
    const changed=editing&&Architect.canonical(source)!==Architect.canonical(world);
    let prepared=kit;
    if(changed){
      // A draft can have missing or stale layouts. Prove only the pass graph,
      // never bind an old journey or claim combat survival on edited geometry.
      const levels=source.levels.map(({id,map,pass})=>({id,map,pass}));
      prepared=null;
      if(!failure){
        try{prepared=await WorldBuilder.prepare({...source,format:'le-world/1',levels});}
        catch(e){failure=e;}
      }
    }
    if(ticket!==epoch||!panel.open)return;
    if(failure&&!failure.witness){mode(true);problem(failure);return;}
    tab('Graph');
    el('Title').textContent=source.name;
    el('GraphUndo').hidden=!editing||!linkHistory.length;
    CampaignGraph.show(source,prepared,changed?null:report.journey,failure?.witness);
    panel.scrollTop=0;
    if(failure){
      problem(failure);
      const broken=interrupted(source);
      if(broken)el('Stranded').append(tag('div',broken));
    }
    else message(changed?'Draft · Movement and pass requirements only. Play returns to your saved journey.':
      'Inspect a visit without moving the player. Play returns to your current position.');
  }
  el('Graph').onclick=()=>{
    if(el('GraphView').hidden)graph(!el('Edit').hidden);
  };
  function install(source,next,checked){
    epoch++;
    pause();
    world=source;kit=next;report=checked;draft=null;linkHistory.length=0;
    el('Title').textContent=world.name;
    el('Outdoor').textContent='Fresh outdoor run · '+world.levels.length+' sites · '+
      (world.format==='le-world/2'?world.levels.reduce((n,l)=>n+l.layout.units.length,0)+' drones':'exploration only')+
      '. Keeps links and passes. Your tactical save stays here. In Godot use Tab for 9 weapons and 15 finishes, M for sound and V for low motion.';
    el('Build').disabled=el('Play').disabled=el('Import').disabled=false;
  }
  // Commit only after checking the entire world and replaying every move.
  async function load(source,save,remember=true,ticket=++epoch){
    pause();
    const next=await WorldBuilder.prepare(source);
    const checked=next.review(save);
    if(ticket!==epoch)return;
    install(source,next,checked);
    mode(false);
    if(remember)persist();
  }
  $('openWorld').onclick=async()=>{
    panel.showModal();relayAvailable();
    if(kit){mode(false);return;}
    el('Build').disabled=el('Play').disabled=el('Import').disabled=true;
    let saved,warning='';
    try{
      const data=localStorage.getItem(key);
      if(data)saved=JSON.parse(data);
    }catch{warning='Local save unavailable.';}
    try{
      if(saved){
        await load(saved.world,saved.journey,false);
        el('Storage').textContent='Journey restored';
        return;
      }
    }catch{warning='Invalid saved journey. Loaded demo instead.';}
    finally{if(kit)el('Build').disabled=el('Play').disabled=el('Import').disabled=false;}
    try{
      await load(clone(tideWorld),undefined,false);
      el('Storage').textContent=warning||'Autosave on first move';
    }catch(e){problem(e);}
    finally{el('Build').disabled=el('Play').disabled=el('Import').disabled=!kit;}
  };
  panel.addEventListener('close',()=>{epoch++;pause();});
  el('Play').onclick=()=>mode(false);
  el('Build').onclick=()=>mode(true);

  function miniature(map){
    const c=tag('canvas'),ctx=c.getContext('2d'),g=Level.world(Level.compile(map));
    c.width=134;c.height=88;
    const s=Math.min(134/g.w,88/g.h);
    ctx.translate((134-s*g.w)/2,(88-s*g.h)/2);
    for(let i=0;i<g.cells.length;i++){
      const t=g.cells[i];
      ctx.fillStyle=({S:'#63efce',E:'#ffb562','#':'#243443','~':'#ca5735'})[t]||'#8399ae';
      ctx.fillRect(i%g.w*s,Math.floor(i/g.w)*s,s+.3,s+.3);
    }
    return c;
  }
  function board(level,record){
    const canvas=el('Board'),ctx=canvas.getContext('2d');
    const g=Level.world(Level.compile(level.map)),[x,y]=report.at,p=y*g.w+x;
    const s=Math.min(900/g.w,490/g.h),left=(960-g.w*s)/2,top=(550-g.h*s)/2;
    canvas.width=960;canvas.height=550;
    const points=[p];
    for(const d of report.route){
      const [dx,dy]=Level.directions[Level.compass.indexOf(d)];
      points.push(points.at(-1)+dx+dy*g.w);
    }
    const cells=g.cells.replace(/[abAB]/g,t=>record.relays&Level.bit(t.toLowerCase())?'.':t);
    Art.board(ctx,{...g,cells},{x:left,y:top,s},showRoute?points:[]);
    for(const b of report.combat?.bots||[]){
      if(!b.hp||!b.at)continue;
      const bx=left+(b.at[0]+.5)*s,by=top+(b.at[1]+.5)*s;
      ctx.save();ctx.translate(bx,by);ctx.scale(s,s);
      ctx.fillStyle=b.charge?'#ff5969':({runner:'#ffac60',heavy:'#ffa3cf',sentry:'#8ad9ff'})[b.kind];
      ctx.strokeStyle='#1c0e1d';ctx.lineWidth=.08;
      ctx.beginPath();ctx.roundRect(-.39,-.37,.78,.74,.14);ctx.fill();ctx.stroke();
      ctx.fillStyle='#101821';ctx.font='bold .49px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(b.id+1,0,0);ctx.fillRect(-.39,.35,.78,.1);
      ctx.fillStyle='#83f7cc';ctx.fillRect(-.39,.35,.78*b.hp/b.max,.1);ctx.restore();
    }
    ctx.beginPath();ctx.arc(left+(x+.5)*s,top+(y+.5)*s,s*.34,0,2*Math.PI);
    ctx.fillStyle='#081c26';ctx.fill();ctx.lineWidth=s*.095;ctx.strokeStyle='#fff';ctx.stroke();
    ctx.fillStyle='#77ffdc';ctx.fillRect(left+(x+.38)*s,top+(y+.38)*s,.24*s,.24*s);
    el('Relays').textContent='Relays  '+(['a','b'].filter(t=>g.need&Level.bit(t))
      .map(t=>t.toUpperCase()+(record.relays&Level.bit(t)?' ✓':' ○')).join('   ')||'—');
  }
  const find=id=>world.levels.find(l=>l.id===id);
  function instructions(){
    return report.combat?'WASD move · 1/2 switch · F fire · R reload · X pulse · . wait. Red drones are charging.':
      'Walk with WASD or arrows. Clear levels to unlock connections.';
  }
  function fight(c){
    el('Fight').hidden=!c;
    for(const id of ['Walk','Auto','Solution'])el(id).hidden=!!c;
    if(!c)return;
    const live=c.status==='live',w=Combat.weapons[c.slot];
    el('Hp').textContent=c.hp+' HP';
    el('Turn').textContent='T'+c.turns+' · '+c.kills+' down';
    el('Event').textContent=c.status==='lost'?'Signal lost · Restart or import a save':
      c.status==='limit'?'Turn limit reached · Restart':c.events.join(' / ')||'Relays repair 25 HP and add reserve ammo once.';
    const target=el('Target'),last=target.value;
    target.replaceChildren(...c.targets.map(({id,distance2})=>{
      const b=c.bots[id];
      return new Option((id+1)+' '+b.kind+' · '+b.hp+' HP'+(b.charge?' · hit in '+b.charge:'')+
        (distance2>w.range**2?' · far':''),id);
    }));
    if(c.targets.some(t=>String(t.id)===last))target.value=last;
    if(!c.targets.length)target.add(new Option('No line of sight',''));
    const active=c.targets.find(t=>t.id===Number(target.value));
    for(const [i,id] of ['Swift','Tern'].entries()){
      const a=c.ammo[i];
      el(id).textContent=(i+1)+' '+Combat.weapons[i].name+'  '+a.mag+'/'+a.reserve;
      el(id).setAttribute('aria-pressed',c.slot===i);
      el(id).disabled=!live||c.slot===i;
    }
    el('Reload').disabled=!live||!c.ammo[c.slot].reserve||c.ammo[c.slot].mag===w.size;
    el('Wait').disabled=!live;
    el('Fire').disabled=!live||!active||active.distance2>w.range**2||!c.ammo[c.slot].mag;
    el('Pulse').disabled=!live||!active||active.distance2!==1;
  }
  el('Target').onchange=()=>fight(report.combat);
  for(const [id,key] of Object.entries({Fire:'f',Reload:'r',Wait:'.',Pulse:'x',Swift:'1',Tern:'2'})){
    el(id).onclick=()=>{
      const slot=report.combat.slot,target=Number(el('Target').value);
      const control=el(id),focused=document.activeElement===control;
      advance(key==='f'||key==='x'?Combat.fire(key==='x'?2:slot,target):key==='r'?Combat.reload(slot):key);
      // A kill can disable Fire. Keep subsequent shortcuts inside the dialog.
      if(focused&&control.disabled)el('Board').focus({preventScroll:true});
    };
  }
  function draw(){
    const r=report,level=find(r.level),record=r.progress.find(p=>p.id===r.level);
    el('Map').textContent=level.map.name;
    el('Visit').textContent='Visit '+record.visits+' · '+r.at.join(', ');
    el('Progress').textContent=r.passes.length+' / '+world.levels.length+' passes';
    el('Stats').textContent=r.steps+' steps · '+r.remaining+' left';
    fight(r.combat);board(level,record);
    const cards=el('Cards');cards.replaceChildren();
    for(const [i,l] of world.levels.entries()){
      const item=tag('div'),name=tag('div'),p=r.progress[i];
      item.className='wcItem';item.setAttribute('aria-current',l.id===r.level);
      name.append(tag('b',l.map.name),tag('small',l.id+' · '+(l.id===world.finish?'Final exit':p.visits+(p.visits===1?' visit':' visits'))));
      const badge=tag('small',(p.cleared?'✓ ':'○ ')+l.pass);
      if(p.cleared)badge.className='good';
      item.append(miniature(l.map),name,badge);cards.append(item);
    }
    el('Proof').textContent=r.combat?'Geometry only · '+r.optimalSteps+' minimum moves. Survival depends on combat.':r.optimalSteps+' steps · '+r.states+' exit states · '+r.solution.legs.map(l=>l.level).join(' → ');
    const doors=el('Doors');doors.replaceChildren();
    for(const exit of r.exits){
      const label=find(exit.to).map.name;
      const b=button(label+(exit.missing.length?' · Needs '+exit.missing.join(' + '):' →'),()=>{pause();advance('',exit.to);});
      b.dataset.to=exit.to;b.disabled=!exit.open;
      if(exit.open&&exit.to===r.next)b.className='primary';
      doors.append(b);
    }
    el('Help').textContent=r.complete?'Campaign complete · '+r.steps+' steps · '+(r.steps-r.optimalSteps)+' above minimum':
      r.atExit?'Pass secured. Choose a destination.':'Reach E to travel · '+r.route.length+' steps to exit';
    el('Walk').disabled=r.atExit;el('Auto').disabled=r.complete;
    const dead=['lost','limit'].includes(r.combat?.status);
    if(dead)el('Help').textContent='Run ended · Restart below to try again.';
    for(const b of el('Pad').children)b.disabled=r.atExit||dead;
    if(r.complete)pause();
  }
  function advance(walk,to){
    const journey=clone(report.journey);
    const field=report.combat?'actions':'walk';
    if(to)journey.legs.push({level:to,[field]:''});
    else journey.legs.at(-1)[field]+=walk;
    try{
      report=kit.review(journey);draw();persist();
      message(report.complete?'Final exit reached. Journey verified.':report.atExit?'Choose a connection below the map.':
        instructions());
    }catch(e){pause();problem(e);}
  }
  for(const b of el('Pad').children)b.onclick=()=>{pause();advance(b.dataset.step);};
  panel.onkeydown=e=>{
    if(e.target.closest('select,input,textarea'))return;
    if(el('Game').hidden||!kit||report.atExit||e.altKey||e.metaKey||e.ctrlKey)return;
    if(report.combat){
      const key=({f:'Fire',r:'Reload',x:'Pulse','1':'Swift','2':'Tern','.':'Wait'})[e.key.toLowerCase()];
      if(key){e.preventDefault();if(!e.repeat)el(key).click();return;}
      if(report.combat.status!=='live')return;
    }
    const d=({arrowup:'N',arrowright:'E',arrowdown:'S',arrowleft:'W',w:'N',d:'E',s:'S',a:'W'})[e.key.toLowerCase()];
    if(d){e.preventDefault();pause();advance(d);}
  };
  el('Hint').onclick=()=>{showRoute=!showRoute;el('Hint').setAttribute('aria-pressed',showRoute);draw();};
  el('Walk').onclick=()=>{pause();advance(report.route);};
  el('Auto').onclick=()=>{
    if(timer)return pause();
    el('Auto').textContent='Pause';
    timer=setInterval(()=>report.atExit?advance('',report.next):advance(report.route[0]),120);
  };
  el('Save').onclick=()=>{pause();download('campaign.journey.json',report.journey,true);};
  const terrain=TerrainPreview(el,pause);
  el('Godot').onclick=()=>project('Godot',world);
  el('Rain').onclick=()=>project('Rain',world);
  el('Range').onclick=()=>project('Range',rainlineWorld);
  async function project(id,source){
    pause();
    const button=el(id),fps=id!=='Godot';
    if(fps&&!el('Seed').reportValidity())return;
    const options=fps?{format:'rainline',seed:el('Seed').valueAsNumber,terrain:el('Terrain').value}:{format:'godot',journey:report.journey};
    button.disabled=true;
    try{
      const reply=await LevelEdit.run({api:LevelEdit.version,op:'world',world:source,...options});
      if(!reply.ok)return problem({issue:reply.issues[0]});
      const file=reply.result,link=tag('a');
      const bytes=Uint8Array.from(atob(file.content),ch=>ch.charCodeAt(0));
      link.href=URL.createObjectURL(new Blob([bytes],{type:file.mime}));
      link.download=fps?'Rainline-'+(options.terrain==='classic'?'':'Watershed-')+options.seed+'.zip':'Level-Edit-Campaign.zip';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      message((fps?'Rainline · '+source.name:'All maps + journey')+' · Extract, import project.godot and press F5 · SHA-256 '+file.sha256.slice(0,16)+'…');
    }catch{message('Cannot create the Godot project. Check the world and journey.',true);}
    finally{button.disabled=false;}
  }
  el('Scene').onclick=()=>{pause();showExport(find(report.level).map);};
  el('Export').onclick=()=>download('campaign.world.json',world,true);
  el('Solution').onclick=()=>download('solution.journey.json',report.solution,true);
  el('Reset').onclick=()=>{pause();report=kit.review();draw();persist();message('Journey restarted.');};
  el('Import').onclick=()=>{pause();el('File').click();};
  async function readFile(input,fn){
    const file=input.files[0];input.value='';
    if(!file)return;
    const ticket=++epoch;
    try{
      if(file.size>150000)throw Error();
      const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      if(!panel.open||ticket!==epoch)return;
      await fn(data);
    }catch(e){problem(e);}
  }
  el('File').onchange=()=>readFile(el('File'),async data=>{
    if(['le-journey/1','le-journey/2'].includes(data?.format))await load(world,data);
    else if(data?.format==='le-expedition/1'){
      const verified=await WorldBuilder.expedition(data);
      await load(verified.world);
      message('Winning run verified · '+verified.win.combat.turns+' turns. Your run starts at spawn.');
    }else await load(data);
  });

  function add(map){
    if(draft.levels.length>=8)return message('Eight levels maximum.',true);
    const checked=Level.check(map);
    if(!checked.ok)return message(checked.issues[0].message,true);
    let n=1;
    while(draft.levels.some(l=>l.id==='zone'+n))n++;
    const id='zone'+n;
    draft.levels.push({id,map:clone(map),pass:'Pass '+n});
    if(draft.levels.length===1)draft.start=id;
    if(draft.levels.length<=2)draft.finish=id;
    drawDraft();message('Added '+id+'. Connect the new level below.');
  }
  function choose(id,value){
    const s=el(id);
    s.replaceChildren(...draft.levels.map(l=>new Option(l.id+' · '+l.map.name,l.id)));
    if(draft.levels.some(l=>l.id===value))s.value=value;
  }
  function drawDraft(){
    epoch++;
    el('UndoLink').disabled=!linkHistory.length;
    const armed=draft.format==='le-world/2';
    el('Armed').checked=armed;el('StyleLabel').hidden=!armed;
    el('Name').value=draft.name;
    choose('Start',draft.start);choose('Finish',draft.finish);
    choose('From',el('From').value);choose('To',el('To').value||draft.finish);
    const levels=el('Levels'),links=el('Links'),needs=el('Needs');
    levels.replaceChildren();links.replaceChildren();needs.replaceChildren(tag('legend','Required passes'));
    el('Editor').textContent='Editor map · '+current.name+'. Open copies a level into the main editor with undo. Return here and use Replace to bring changes back.';
    draft.levels.forEach((l,i)=>{
      const item=tag('div'),name=tag('div'),pass=tag('input'),label=tag('label','Pass');
      item.className='wcItem';pass.value=l.pass;pass.maxLength=24;pass.setAttribute('aria-label',l.id+' pass');
      pass.oninput=()=>{l.pass=pass.value;};
      label.append(pass);name.append(tag('b',l.map.name),tag('small',l.id));
      item.append(name,label,button('Open',()=>{replace(clone(l.map));panel.close();}),
        button('Replace',()=>{
          if(!Level.check(current).ok)return message('Resolve editor map issues first.',true);
          l.map=clone(current);delete l.layout;drawDraft();
        }),button('Remove',()=>{
          linkHistory.length=0;
          draft.levels.splice(i,1);
          draft.links=draft.links.filter(c=>c.to!==l.id&&c.from!==l.id&&!c.requires.includes(l.id));
          if(draft.start===l.id)draft.start=draft.levels[0]?.id||'';
          if(draft.finish===l.id)draft.finish=draft.levels.at(-1)?.id||'';
          drawDraft();
        }));
      if(armed){
        const file=tag('input');file.type='file';file.accept='.json';file.hidden=true;
        file.onchange=()=>readFile(file,async data=>{
          const kit=await Director.prepare(l.map);
          kit.validate(data);l.layout=data;drawDraft();
        });
        const tools=tag('div');tools.className='wcLoadout';
        tools.append(tag('small',l.layout?l.layout.units.length+' drones':'Suggest on verify'),
          button('Layout ↑',()=>file.click()),file);
        if(l.layout)tools.append(button('Regenerate',()=>{delete l.layout;drawDraft();}));
        item.append(tools);
      }
      levels.append(item);
      const tick=tag('input'),need=tag('label');
      tick.type='checkbox';tick.value=l.id;need.append(tick,l.id);needs.append(need);
    });
    draft.links.forEach((c,i)=>{
      const row=tag('div'),name=tag('div');
      row.className='wcItem';name.append(tag('b',c.from+' → '+c.to),tag('small',c.requires.length?'Needs '+c.requires.join(' + '):'No pass required'));
      row.append(name,button('Remove',()=>{rememberLinks();draft.links.splice(i,1);drawDraft();}));
      links.append(row);
    });
    if(!draft.links.length)links.append(tag('p','Add a connection from the start to the next level.'));
  }
  function rememberLinks(){
    linkHistory.push(clone(draft.links));
    if(linkHistory.length>56)linkHistory.shift();
  }
  el('UndoLink').onclick=el('GraphUndo').onclick=()=>{
    if(!linkHistory.length)return;
    draft.links=linkHistory.pop();
    if(!el('GraphView').hidden)graph(true);
    else{drawDraft();message('Link edit undone.');}
  };
  // Invalidate a pending graph or verification even for edits without a redraw.
  el('Edit').addEventListener('input',()=>epoch++);
  el('Armed').onchange=()=>{
    draft.format=el('Armed').checked?'le-world/2':'le-world/1';
    drawDraft();
  };
  el('Name').oninput=()=>{draft.name=el('Name').value;};
  el('Start').onchange=()=>{draft.start=el('Start').value;};
  el('Finish').onchange=()=>{draft.finish=el('Finish').value;};
  el('Add').onclick=()=>add(current);
  el('New').onclick=()=>{
    if(!Level.check(current).ok)return message('Resolve editor map issues first.',true);
    linkHistory.length=0;
    draft={format:'le-world/1',name:'New campaign',levels:[],links:[]};add(current);
  };
  el('Upload').onclick=()=>el('MapFile').click();
  el('MapFile').onchange=()=>readFile(el('MapFile'),add);
  el('Demo').onclick=()=>{linkHistory.length=0;draft=clone(tideWorld);drawDraft();};
  el('Discard').onclick=()=>{linkHistory.length=0;draft=null;mode(false);};
  el('Connect').onclick=()=>{
    const from=el('From').value,to=el('To').value;
    if(!from||!to||from===to||draft.links.some(c=>c.from===from&&c.to===to))
      return message('Choose two different levels with no existing connection in that direction.',true);
    rememberLinks();
    draft.links.push({from,to,requires:Array.from(el('Needs').querySelectorAll(':checked'),c=>c.value)});
    drawDraft();message('Connection added.');
  };
  el('Apply').onclick=async()=>{
    const candidate=clone(draft),ticket=++epoch;
    try{
      for(const level of candidate.levels){
        if(candidate.format==='le-world/1')delete level.layout;
        else if(!level.layout)level.layout=(await Director.prepare(level.map)).suggest(el('Style').value);
      }
      if(!panel.open||ticket!==epoch)return;
      const unchanged=Architect.canonical(candidate)===Architect.canonical(world);
      await load(candidate,unchanged?report.journey:undefined,true,ticket);
    }
    catch(e){
      if(!panel.open||ticket!==epoch)return;
      if(e.witness)graph(true,e);
      else problem(e);
    }
  };
  const designer=$('designPanel'),form=$('briefForm'),results=$('designResults');
  const status=text=>{$('designStatus').textContent=text;};
  const validationSeed=$('designSeed'),seedRule=InterfaceContracts.defs.validationSeed;
  validationSeed.value=seedRule.default;
  function showGroup(){
    const start=validationSeed.valueAsNumber,count=InterfaceContracts.design.holdout;
    const overlap=start>=seedRule.not.minimum&&start<=seedRule.not.maximum;
    validationSeed.setCustomValidity(overlap?'Validation cannot include a search seed (101–106).':'');
    $('designGroup').textContent=overlap?'Overlaps search seeds':validationSeed.validity.valid?
      count+' agents · '+start+'–'+((start+count-1)>>>0):'Choose a whole seed';
    $('designGroup').className=validationSeed.validity.valid?'':'bad';
  }
  showGroup();
  const fields=Object.keys(emberBrief).filter(k=>k!=='format');
  for(const key of fields)form.elements.namedItem(key).value=emberBrief[key];
  function brief(){
    const value={format:emberBrief.format};
    for(const k of fields){
      const raw=form.elements.namedItem(k).value;
      value[k]=typeof emberBrief[k]==='number'?Number(raw):raw;
    }
    return value;
  }
  el('Design').onclick=()=>{pause();designer.showModal();};
  $('designBrief').onclick=()=>{if(form.reportValidity())download('campaign.brief.json',brief());};
  let designTicket=0;
  function invalidate(){
    designTicket++;
    showGroup();
    results.replaceChildren();
    $('designReview').disabled=$('designReport').disabled=true;
    $('designRun').disabled=false;
    status('Run this brief to compare new drafts.');
  }
  form.oninput=invalidate;
  function evidenceTable(headers,rows){
    const table=tag('table'),head=table.createTHead().insertRow(),body=table.createTBody();
    for(const label of headers)head.append(tag('th',label));
    for(const values of rows){
      const row=body.insertRow();
      for(const value of values)row.append(tag('td',value));
    }
    return table;
  }
  function opinion(v){
    const panel=tag('div'),head=tag('div'),scores=tag('div'),stages=tag('div');
    panel.id='designOpinion';head.className='wcBar';scores.id='designScores';stages.id='designStages';
    head.append(tag('b','Second opinion'),tag('span',v.count+' linked runs · seeds '+v.first+'–'+v.seeds.at(-1)));
    for(const [value,label] of [[v.wins,'Wins'],[v.losses,'Losses'],[v.timeouts,'Timeouts'],[v.worstStage||'None','Worst stage']]){
      const cell=tag('div');
      cell.append(tag('strong',value),tag('span',label));scores.append(cell);
    }
    for(const s of v.stages){
      const row=tag('div'),bar=tag('div'),label=tag('span',s.level);
      row.dataset.level=s.level;
      if(s.level===v.worstStage)label.className='worst';
      for(const n of [s.wins,s.losses,s.timeouts]){
        const part=tag('i');part.style.width=100*n/v.count+'%';bar.append(part);
      }
      row.append(label,bar,tag('span',s.entered+' entered · '+s.wins+' won · '+s.losses+' lost · '+s.timeouts+' timed out'));
      stages.append(row);
    }
    const {linked,routes,cleared}=v.coverage;
    const note=tag('p','Linked runs reached '+linked+' of '+routes+' routes, following the shortest path with carried gear. '+
      'Worst stage counts losses and timeouts. Grey means the agent never arrived.');
    const runs=tag('details');
    runs.append(tag('summary','Agent outcomes · '+v.count+' runs'),evidenceTable(
      ['Seed','Last stage','Result','Turns','HP','Kills','Shots'],
      v.outcomes.map(o=>[o.seed,o.level,o.status==='limit'?'timeout':o.status,o.turns,o.hp,o.kills,o.shots])));
    const paths=tag('details'),pct=n=>(n/100).toFixed(2);
    paths.id='designCoverage';
    paths.append(tag('summary','Evolution · '+cleared+' of '+routes+' routes cleared · '+v.routeSimulations+' fresh starts'),
      tag('p','Shortest route · Compare only the agents who reached each stage. Evolution starts with full gear and uses single-map spawn rules.'),
      evidenceTable(['Stage','Entered','Linked wins','Fresh wins','Linked only','Fresh only'],v.stages.map(s=>
        [s.level,s.entered,s.wins,s.paired.freshWins,s.paired.linkedOnly,s.paired.freshOnly])),
      tag('p','All routes · '+v.count+' fresh starts per route. One win counts as a cleared route. '+
        'These fights are scored separately from the campaign. Pace target '+v.stages[0].evolution.pace+'%.'),
      evidenceTable(['Stage','Worst gap','Stationary','Pace gap','Diversity'],v.stages.map(({level,evolution:e})=>
        [level,pct(e.difficultyGap)+' pp',pct(e.stationary)+'%',pct(e.paceGap)+' pp',pct(e.diversity)+'%'])));
    const rows=[];
    for(const {level,evolution:e} of v.stages)e.paths.forEach(({label,route},i)=>{
      const {wins,outcomes}=e.rows[i],limits=outcomes.filter(x=>x==='limit').length;
      rows.push([level,label,route.length,wins,v.count-wins-limits,limits]);
    });
    paths.append(evidenceTable(['Stage','Route','Steps','Wins','Losses','Timeouts'],rows));
    panel.append(head,scores,stages,note,paths,runs);
    return panel;
  }
  function reviewDesign(reply){
    const {trials,candidates,simulations,brief,budget,selected,validation}=reply.result;
    $('designReview').disabled=$('designReport').disabled=false;
    $('designReview').onclick=()=>WorkbenchUI.design(reply.result.brief,reply.result.validation.first);
    $('designReport').onclick=()=>download('campaign.evidence.json',reply,true);
    status(budget.used+' / '+budget.limit+' trials · '+budget.repairs+' repairs · '+budget.rejected+
      ' rejected · '+simulations+' search runs · target '+brief.target+'%'+
      (selected?'':' · No winning run. Validation skipped. Check the trial log.'));
    for(const {trial,expedition} of candidates){
      const card=tag('article'),t=trials[trial-1],win=t.outcomes.find(o=>o.seed===t.witness);
      const maps=tag('div'),bar=tag('div'),r=t.repair;
      maps.className='designMaps';bar.className='wcBar';
      card.append(tag('b',(trial===selected.trial?'Selected · ':'')+'Trial '+trial+' · '+t.wins+'/'+t.outcomes.length+
        ' search clears · agent '+t.witness+' · '+win.turns+' turns · '+win.hp+' HP at finish'),
        tag('p',r?'Trial '+r.parent+' repair · '+r.level+' drone '+r.unit+' · '+r.from+' → '+r.to:'Generated from seed '+t.seed));
      if(trial===selected.trial)card.append(opinion(validation));
      for(const [i,l] of expedition.world.levels.entries()){
        const figure=tag('figure');
        figure.append(miniature(l.map),tag('figcaption',l.map.name+' · '+t.steps[i]+' steps · '+l.layout.units.length+' drones'));
        maps.append(figure);
      }
      const start=button('Play in World Builder',async()=>{
        if(!el('Edit').hidden||report?.journey.legs.some(l=>l.actions||l.walk)){
          if(!confirm('Replace the current draft and journey with this campaign?'))return;
        }
        try{await load(clone(expedition.world));designer.close();}
        catch(e){status(e.message);}
      });
      start.className='primary';
      bar.append(start,button('Expedition JSON ↓',()=>download('trial-'+trial+'.expedition.json',expedition,true)),
        button('Winning journey ↓',()=>download('trial-'+trial+'.journey.json',expedition.journey,true)));
      card.append(maps,bar);results.append(card);
    }
    const log=tag('details');
    log.open=!candidates.length;
    log.append(tag('summary','Trial log · receipt '+reply.receipt.slice(0,12)));
    for(const row of trials){
      const r=row.repair;
      const origin=r?'Repair of '+r.parent+' · '+r.level+' drone '+r.unit+' · '+r.from+' → '+r.to:'Seed '+row.seed;
      const score=row.outcomes?' · '+row.wins+'/'+row.outcomes.length+' clears':'';
      const reason=row.rejected?row.rejected.issue+' '+(row.rejected.level||''):'winning agent '+row.witness;
      log.append(tag('p','#'+row.trial+' · '+origin+score+' · '+reason));
    }
    results.append(log);
  }
  form.onsubmit=async e=>{
    e.preventDefault();invalidate();
    const ticket=designTicket,request={api:LevelEdit.version,op:'design',brief:brief()};
    if(validationSeed.valueAsNumber!==seedRule.default)request.validationSeed=validationSeed.valueAsNumber;
    $('designRun').disabled=true;
    status('Checking survey routes and simulating campaigns…');
    const reply=await LevelEdit.run(request);
    if(ticket!==designTicket)return;
    $('designRun').disabled=false;
    if(!reply.ok)return status(reply.issues[0].message);
    reviewDesign(reply);
  };
  return {
    snapshot:()=>({world,journey:report?.journey,draft:!!draft}),
    restore(source,next,checked){
      install(source,next,checked);
      el('Storage').textContent='Opened from project · Autosave on next move';
    }
  };
})();
