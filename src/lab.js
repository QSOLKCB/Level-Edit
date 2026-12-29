// QSOL-IMC · Apache-2.0. The simulation owns all accepted actions.
const Lab=(()=>{
  const el=id=>document.getElementById(id),dialog=el('lab'),canvas=el('battle');
  const C=Combat,compass=Level.compass,tints={runner:'#88e8ff',sentry:'#ffdeb0',heavy:'#ff96ce'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let kit,game,source,slot,dir,lock,report,download,name,timer,epoch=0,searchId=0;
  let original,plan,previous,isolated=false;
  function message(text,error=false){
    el('labFeedback').textContent=text;el('labFeedback').className=error?'bad':'good';
  }
  function stop(){
    clearInterval(timer);timer=null;el('labDemo').textContent='AI run';
  }
  function reset(next=C.start(kit,game.layout,game.settings)){
    el('restoreFight').hidden=!original;
    stop();epoch++;game=next;lock=null;slot=0;dir=compass.indexOf((plan||kit).route[0]);
    render();
  }
  function label(button,text,info,pressed){
    const span=document.createElement('span');span.textContent=info;
    button.replaceChildren(text,span);button.setAttribute('aria-pressed',pressed);
  }
  function target(){
    const visible=game.targets();
    return visible.find(b=>b.id===lock)||visible[0];
  }
  function render(){
    const {p,g,bots,settings,layout,dist}=game,b=target(),live=p.status==='live';
    const view={pos:p.pos,dir,mask:p.mask};
    if(b&&lock===b.id){
      const r=Math.sqrt(dist(b));
      view.aim=[(b.at[0]-p.pos%g.w)/r,(b.at[1]-Math.floor(p.pos/g.w))/r];
    }else lock=null;
    const walked=plan?p.log.replace(/[^NESW]/g,''):'';
    const onPath=plan&&plan.route.startsWith(walked);
    const guide=live&&el('guide').getAttribute('aria-pressed')==='true';
    const route=guide?(onPath?plan.route.slice(walked.length):Level.routeFrom(g,p.pos,p.mask)):'';
    const path=route?Level.trace({...g,start:p.pos},route.slice(0,8)):[];
    Art.firstPerson(canvas.getContext('2d'),g,view,{combat:true,path,bots:bots.filter(u=>u.hp&&u.at)
      .map(u=>({...u,tint:tints[u.kind],selected:u===b}))});
    const w=C.weapons[slot],a=p.ammo[slot];
    const image=slot?Gear.tern:Gear.swift;
    if(el('weapon').getAttribute('src')!==image)el('weapon').src=image;
    el('labSource').textContent=source+' · '+layout.units.length+' drones · '+layout.zones.length+' zones'+
      (plan?' · '+plan.label+(onPath?'':' · off route, shortest hints'):'');
    el('mission').textContent=(p.mask===g.need?'EXIT OPEN':'RELAY '+['a','b'].filter(t=>Level.bit(t)&g.need&~p.mask).join(' + '))+'  /  '+compass[dir]+' ↑'+
      (route?' · NEXT '+'WDSA'[(compass.indexOf(route[0])-dir+4)%4]:'');
    el('round').textContent='TURN '+p.turn+' · '+p.kills+' DOWN';
    el('life').textContent=p.hp+' HP';el('life').className=p.hp<=30?'bad':'good';el('lifeBar').value=p.hp;
    el('rounds').textContent=w.name+'  '+a.mag+' / '+a.reserve;
    el('result').hidden=live;
    el('result').textContent=({won:'EXIT REACHED',lost:'SIGNAL LOST',limit:'TURN LIMIT'})[p.status]||'';
    el('result').className=p.status==='won'?'good':'bad';
    C.weapons.forEach((weapon,i)=>label(el(i?'tern':'swift'),(i+1)+'   '+weapon.name,
      weapon.damage+' dmg · '+weapon.range+' tiles · '+p.ammo[i].mag+'/'+p.ammo[i].reserve,i===slot));
    const list=el('contacts'),targets=game.targets();
    list.replaceChildren();
    const alerts=[];
    for(const u of targets){
      const button=document.createElement('button');
      const state=u.charge?'hit in '+u.charge:dist(u)>w.range**2?'far':Math.sqrt(dist(u)).toFixed(1)+' t';
      label(button,(u===b?'◆ ':'')+u.kind+' '+(u.id+1),u.hp+' HP · '+state,u.id===lock);
      button.onclick=()=>{stop();lock=u.id;render();};
      if(u.charge){
        button.classList.add('bad');
        alerts.push(u.kind==='heavy'?'Heavy targets a tile. Move away.':u.kind==='runner'?'Runner closing. Step back or fire.':'Sentry tracking. Break sight or fire.');
      }
      list.append(button);
    }
    if(!targets.length)list.textContent='No clear targets · '+(layout.units.length-p.kills)+' remaining';
    const threat=targets.filter(u=>u.charge).sort((a,b)=>a.charge-b.charge)[0];
    el('incoming').hidden=!live||!threat;
    if(threat)el('incoming').textContent=threat.kind+' · hit in '+threat.charge+(alerts.length>1?'  +'+(alerts.length-1):'');
    el('danger').textContent=alerts[0]||'◆ marks your target in any direction. Lock to face it. Movement follows the compass heading.';
    el('danger').className=alerts.length?'bad':'';
    el('currentTune').textContent='Power '+settings.power+'% · Armour '+settings.armour+'%';
    el('stockTune').hidden=settings.power===100&&settings.armour===100;
    message(p.events.join('  /  ')||(layout.units.length?'Activate relays for HP and ammo. Reach the exit.':'Empty layout. Add units in Director to fight.'));
  }
  function control(key){
    if(game.p.status!=='live')return;
    const b=target();
    if(key==='f'){
      const choices=game.targets();
      if(!b)return message('No clear target.');
      lock=choices[(choices.findIndex(u=>u.id===lock)+1)%choices.length].id;
    }else if(key==='q'||key==='e'){
      dir=(dir+(key==='q'?3:1))%4;lock=null;
    }else if(key==='1'||key==='2')slot=+key-1;
    else{
      let cmd=key;
      if(key===' '||key==='x'){
        if(!b)return message('No clear target. Move until the drone is in sight.');
        cmd=C.fire(key==='x'?2:slot,b.id);
      }else if(key==='r')cmd=C.reload(slot);
      else if('wdsa'.includes(key))cmd=compass[('wdsa'.indexOf(key)+dir)%4];
      try{play(cmd);}catch(error){message(error.message,true);}
      return;
    }
    render();
  }
  function play(cmd){
    const hp=game.p.hp;
    game.step(cmd);
    if(cmd.length===2){
      lock=parseInt(cmd[1],12);
      if(cmd[0]!=='x')slot=Number(cmd[0]==='t');
    }else if(cmd==='r'||cmd==='q')slot=Number(cmd==='q');
    else if(compass.includes(cmd))lock=null;
    render();
    if(!reduced.matches){
      if(cmd.length===2)el('weapon').animate([{transform:'translate(0,5%) rotate(-3deg)',filter:'brightness(1.65)'},{transform:'none'}],170);
      if(game.p.hp<hp)canvas.animate([{filter:'sepia(1) saturate(5) hue-rotate(-40deg)'},{filter:'none'}],320);
    }
  }
  dialog.addEventListener('click',e=>{
    const key=e.target.closest('[data-lab]')?.dataset.lab;
    if(key){stop();control(key);}
  });
  canvas.onclick=()=>{stop();control(' ');};
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input'))return;
    const k=e.key.toLowerCase();
    if(k.length===1&&'wasdqefrx12. '.includes(k)){
      e.preventDefault();if(!e.repeat){stop();control(k);}
    }
  });
  el('labDemo').onclick=()=>demo();
  function demo(seed=3){
    if(timer){stop();return;}
    const log=C.simulate(plan?{...kit,route:plan.route}:kit,game.layout,game.settings,seed).p.log;
    reset();let i=0;
    el('labDemo').textContent='Take over';
    timer=setInterval(()=>{
      const cmd=log.slice(i,i+('stx'.includes(log[i])?2:1));
      if(compass.includes(cmd))dir=compass.indexOf(cmd);
      play(cmd);i+=cmd.length;
      if(i===log.length)stop();
    },240);
  }
  function backup(){
    if(!original)original={file:game.save(),source,slot,dir,lock,plan,guide:el('guide').getAttribute('aria-pressed')};
  }
  function paths(){
    stop();epoch++;
    Trails.open(kit,game.layout,game.settings,download,name,(row,seed)=>{
      backup();plan=row;clearReport();
      el('guide').setAttribute('aria-pressed','true');
      if(seed===undefined)reset();else demo(seed);
      dialog.scrollTop=0;
    });
  }
  el('planFight').onclick=paths;
  el('guide').onclick=()=>{
    el('guide').setAttribute('aria-pressed',el('guide').getAttribute('aria-pressed')!=='true');
    render();
  };
  function review(){
    stop();epoch++;
    Replay.open(kit,game.save(),download,name,file=>{
      const next=C.replay(kit,file);
      backup();plan=null;
      clearReport();source='Replay branch';reset(next);
      dialog.scrollTop=0;
    });
  }
  el('reviewFight').onclick=review;
  el('restoreFight').onclick=()=>{
    if(!original)return;
    const saved=original;
    // Restore hides the focused button. Keep movement keys inside the lab.
    el('planFight').focus({preventScroll:true});
    el('guide').setAttribute('aria-pressed',saved.guide);
    original=null;plan=saved.plan;source=saved.source;clearReport();reset(C.replay(kit,saved.file));
    slot=saved.slot;dir=saved.dir;lock=saved.lock;render();
  };
  el('resetLab').onclick=()=>reset();
  el('labClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    stop();epoch++;
    if(!isolated&&game?.p.turn)previous=game.save();
  };
  function restore(file){
    epoch++;game=null;previous=file;
  }
  function loadRun(file,label){
    const next=C.replay(kit,file);
    if(!isolated)previous=file;
    original=null;plan=null;source=label;clearReport();reset(next);
    el('lastFight').hidden=isolated;
  }
  el('lastFight').onclick=()=>loadRun(previous,'Last fight');
  el('saveLab').onclick=()=>{stop();download(name+'.combat.json',game.save());};
  el('loadLab').onclick=()=>{stop();el('labFile').click();};
  el('labFile').onchange=async()=>{
    const file=el('labFile').files[0],id=epoch,old=game.p.turn;
    el('labFile').value='';
    if(!file)return;
    try{
      if(file.size>100000)throw Error('File exceeds 100,000 bytes.');
      const input=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(id!==epoch||!dialog.open||game.p.turn!==old)return;
      loadRun(JSON.parse(input),'Imported run');
    }catch(error){if(id===epoch)message(error.message,true);}
  };
  function clearReport(){
    searchId++;report=null;el('acceptTune').hidden=el('saveTune').hidden=true;
    el('analysis').textContent='Compare three local AI play styles on the shortest route. The target is a simulated clear rate.';
  }
  el('goal').onchange=clearReport;
  el('tune').onclick=()=>{
    stop();clearReport();
    const id=searchId,work=C.search(kit,game.layout,game.settings,+el('goal').value);
    let runs=0;
    function advance(){
      if(id!==searchId||!dialog.open)return;
      const until=performance.now()+12;
      let batch;
      do{
        batch=work.next();
        if(batch.done)break;
        runs+=4;
      }while(performance.now()<until);
      if(!batch.done){
        el('analysis').textContent='Simulating · '+runs+' runs';
        requestAnimationFrame(advance);
        return;
      }
      report=batch.value;
      const {before,after,trials,improved}=report,{power,armour}=after.settings;
      const title=document.createElement('strong');
      title.textContent=before.rate+'% → '+after.rate+'% cleared';
      el('analysis').replaceChildren(title,document.createElement('br'),
        before.wins+' → '+after.wins+' of 24 paired tests · '+before.hp+' → '+after.hp+' avg HP',
        document.createElement('br'),trials+' simulations · '+(improved?'Try power '+power+'% and armour '+armour+'%.':'No verified improvement. Keep current values.'));
      el('acceptTune').hidden=!improved;el('saveTune').hidden=false;
    }
    advance();
  };
  el('saveTune').onclick=()=>download(name+'.balance.json',report);
  function tune(settings){clearReport();reset(C.start(kit,game.layout,settings));}
  el('acceptTune').onclick=()=>tune(report.after.settings);
  el('stockTune').onclick=()=>tune(C.defaults);
  function begin(prepared,match,save,slug,label,branch){
    original=null;plan=null;kit=prepared;source=label;name=slug;download=save;isolated=branch;
    el('labTitle').textContent=kit.map.name;
    el('lastFight').hidden=isolated||previous?.layout.base!==kit.base;
    el('goal').value='65';clearReport();reset(match);
    dialog.showModal();dialog.scrollTop=0;
  }
  // A Proving Ground branch lives above the paused comparison. Save run is
  // explicit so closing the branch also preserves the editor's Last fight.
  function branch(prepared,file,save,slug,label){
    begin(prepared,C.replay(prepared,file),save,slug,label,true);
  }
  async function open(map,layout,save,slug,current,entry){
    const next=await Director.prepare(map);
    if(!current()||document.querySelector('dialog[open]'))return;
    begin(next,C.start(next,layout||next.suggest()),save,slug,layout?'Applied Director':'Standard preview',false);
    if(entry==='openDebrief')review();
    if(entry==='openPaths')paths();
  }
  return {open,branch,restore,recording:()=>previous};
})();
