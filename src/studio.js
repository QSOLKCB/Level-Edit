// QSOL-IMC · Apache-2.0. Drafts stay local until explicitly applied.
const Studio=(()=>{
  const el=id=>document.getElementById(id),dialog=el('directorBox'),canvas=el('dMap');
  const colours={runner:'#88e8ff',sentry:'#ffdeb0',heavy:'#ff96ce',zone:'#ffb255'};
  const cp=data=>JSON.parse(JSON.stringify(data));
  const coord=p=>'('+p.slice(0,2).join(', ')+')';
  const fmt=v=>JSON.stringify(v,null,2);
  let ctx,data,report,history,active,mode,corner,probe,cover,box,timer,latest,download,name,ticket=0;
  let applied;
  function match(map){return applied?.key===Architect.canonical(map);}
  function frame(map,p){
    if(!match(map))return null;
    const {kit,layout}=applied;
    const point=[p.pos%kit.g.w,Math.floor(p.pos/kit.g.w)];
    p.triggers=Director.enter(layout,point,p.steps,p.triggers||[]);
    return {...kit.sample(layout,point,p.steps,p.mask,p.triggers),bots:layout.units.map(u=>({
      at:Director.pose(u,p.steps,p.triggers),kind:u.kind,tint:colours[u.kind]})).filter(bot=>bot.at)};
  }
  function notice(text,bad=false){el('dNotice').textContent=text;el('dNotice').className=bad?'bad':'';}
  function stop(){clearInterval(timer);timer=null;el('dirGo').textContent='▶ Replay';}
  function pressure(n){
    return n===0?'#204058':n<20?'#657563':n<35?'#da9940':n<50?'#e57538':n<70?'#ed4953':'#eb225e';
  }
  function paint(){
    if(!dialog.open||!report)return;
    const t=+el('dirStep').value,f=report.steps[t],{g}=ctx;
    const c=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    c.setTransform(scale,0,0,scale,0,0);
    const s=Math.min((w-36)/g.w,(h-32)/g.h);
    box={s,x:(w-s*g.w)/2+6,y:(h-s*g.h)/2+6};
    Art.board(c,g,box,[]);
    const grid=ctx.grid(data,t,f.mask,f.triggers);
    c.save();c.translate(box.x,box.y);c.scale(s,s);
    grid.forEach((row,y)=>row.forEach((cell,x)=>{
      if(!cell)return;
      const shade=cell.seen.length?'#c14b58':cell.blocked.length?'#22d2a3':['#2b4259','#476984','#6a98ae','#96c4d8','#c6e2eb'][cell.faces];
      c.fillStyle=(cover?shade:pressure(cell.score))+'cc';c.fillRect(x+.02,y+.02,.96,.96);
    }));
    function line(points,color,width,dash=[]){
      c.beginPath();c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';
      for(const [x,y] of points)c.lineTo(x+.5,y+.5);
      c.stroke();c.setLineDash([]);
    }
    line(report.steps.map(v=>v.at),'#8dffe4',.085,[.18,.14]);
    data.zones.forEach(([x,y,w,h],i)=>{
      c.fillStyle='#ffb25538';c.fillRect(x,y,w,h);
      c.lineWidth=.11;c.strokeStyle=active===i+data.units.length?'white':colours.zone;
      c.setLineDash([.32,.12]);c.strokeRect(x+.05,y+.05,w-.1,h-.1);c.setLineDash([]);
    });
    for(let p=0;p<g.cells.length;p++)if(Art.labels[g.cells[p]])Art.icon(c,g.cells[p],p%g.w,Math.floor(p/g.w),1);
    data.units.forEach((unit,i)=>{
      const position=Director.pose(unit,t,f.triggers);
      const [x,y]=position||unit.path[0],col=colours[unit.kind];
      c.save();
      if(!position)c.globalAlpha=.5;
      line(unit.path,'#0b1723',.23);line(unit.path,col,.12);
      for(const [a,b] of unit.path){c.fillStyle=col;c.fillRect(a+.38,b+.38,.24,.24);}
      if(f.seen.includes(i+1))line([[x,y],f.at],'#ffdcd1',.055,[.1,.12]);
      c.beginPath();c.arc(x+.5,y+.5,.42,0,2*Math.PI);
      c.fillStyle=col;c.fill();c.lineWidth=.09;c.strokeStyle=active===i?'white':'#0a1017';c.stroke();
      c.fillStyle='#131920';c.font='bold .58px monospace';c.textAlign='center';c.textBaseline='middle';
      c.fillText(i+1,x+.5,y+.53);c.restore();
    });
    const [x,y]=f.at;
    c.beginPath();c.arc(x+.5,y+.5,.26,0,2*Math.PI);
    c.fillStyle='white';c.fill();c.strokeStyle='#0f1822';c.lineWidth=.07;c.stroke();
    const pick=corner||probe||f.at,[i,j]=pick,cell=grid[j][i];
    if(probe||corner){c.strokeStyle='white';c.lineWidth=.07;c.strokeRect(i,j,1,1);}
    c.restore();
    el('dInfo').textContent=(probe||corner?'Tile ':'Player ')+coord(pick)+(cell?
      ' · '+cell.score+'/100 · '+cell.seen.length+' watching · '+cell.blocked.length+' screened · '+cell.faces+' solid sides'+(cell.zone?' · Ambush '+cell.zone:''):' · Blocked');
    el('dTime').textContent='Step '+t+' / '+report.route.length;
    const bar=el('graph'),b=bar.getContext('2d'),dx=bar.width/report.steps.length;
    b.clearRect(0,0,bar.width,bar.height);
    report.steps.forEach((a,k)=>{
      b.fillStyle=pressure(a.score);
      const height=4+a.score*.62;
      b.fillRect(k*dx,68-height,Math.max(1,dx-.8),height);
      if(a.zone){b.fillStyle=colours.zone;b.fillRect(k*dx,0,dx,4);}
    });
    b.fillStyle='white';b.fillRect(Math.min(bar.width-3,(t+.5)*dx),0,3,68);
  }
  new ResizeObserver(paint).observe(canvas);
  function jump(t){
    el('dirStep').value=t;probe=null;paint();
  }
  function brush(next){
    mode=next;corner=null;
    for(const b of el('dBrush').children)b.setAttribute('aria-pressed',b.dataset.mode===mode);
    el('dHint').textContent={
      inspect:'Tap a tile to inspect it. White lines show enemies watching the player. Select a list item to locate it.',
      place:'Choose a role and tap plain floor at least 3 tiles from spawn. Then use Patrol to extend its track.',
      extend:'Select an enemy. Tap in a straight line from its last waypoint. It will patrol the track in both directions.',
      zone:'Tap opposite corners on clear floor. Each tile inside the amber boundary adds 25 pressure.'
    }[mode];
  }
  function wakeControl(){
    const unit=data.units[active];
    el('dWakeBox').hidden=!unit||!data.zones.length;
    el('dWake').replaceChildren(new Option('At spawn','0'),...data.zones.map((_,i)=>new Option('Ambush '+(i+1),i+1)));
    el('dWake').value=unit?.wake||0;
  }
  el('dWake').onchange=()=>{
    const next=cp(data),zone=+el('dWake').value;
    if(zone)next.units[active].wake=zone;
    else delete next.units[active].wake;
    stage(next,active);
  };
  function roster(){
    wakeControl();
    const list=el('roster');list.replaceChildren();
    el('removeUnit').disabled=active<0;
    el('rosterTitle').textContent=data.units.length+' enemies · '+data.zones.length+' zones';
    [...data.units,...data.zones].forEach((v,i)=>{
      const b=document.createElement('button'),s=document.createElement('span');
      b.style.setProperty('--tint',colours[v.kind||'zone']);
      b.setAttribute('aria-pressed',i===active);
      b.textContent=v.kind?(i+1)+' · '+v.kind:'Ambush '+(i+1-data.units.length);
      s.textContent=v.kind?(v.wake?'Z'+v.wake+' · ':'')+coord(v.path[0])+' · '+(v.path.length>1?v.path.length+' tiles':'Hold'):coord(v)+' · '+v[2]+'×'+v[3];
      b.append(s);list.append(b);
      b.onclick=()=>{
        stop();active=i;probe=v.kind?v.path.at(-1):v;
        if(!v.kind||mode!=='extend')brush('inspect');
        for(const [j,item] of Array.from(list.children).entries())item.setAttribute('aria-pressed',j===i);
        el('removeUnit').disabled=false;wakeControl();paint();
      };
    });
  }
  function update(peak=false){
    stop();
    const route=el('dirRoute').value==='last'?latest:ctx.route;
    report=ctx.analyse(data,route);
    el('dirStep').max=route.length;
    el('dirPeak').textContent='Peak '+report.steps[report.peak].score;
    el('dStats').replaceChildren();
    for(const [title,value] of [['Mean',report.mean],['Exposed',Math.round(100*report.exposed/report.steps.length)+'%'],['Ambushes',report.entries.length]]){
      const d=document.createElement('div'),b=document.createElement('b');
      b.textContent=value;d.append(b,title);el('dStats').append(d);
    }
    el('dirUndo').disabled=!history.length;
    roster();jump(peak?report.peak:+el('dirStep').value);
    notice(report.steps[0].seen.length?'Spawn exposed to '+report.steps[0].seen.length+' enemies. Move their starting positions.':
      'Spawn clear · '+report.protectedSteps+' positions fully screened. Pressure estimates exposure.',!!report.steps[0].seen.length);
  }
  function stage(next,select=-1,peak=false){
    ctx.validate(next);
    history.push(data);if(history.length>50)history.shift();
    data=next;active=select;corner=null;update(peak);
  }
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left-box.x)/box.s),y=Math.floor((e.clientY-r.top-box.y)/box.s);
    if(x<0||y<0||x>=ctx.g.w||y>=ctx.g.h)return;
    stop();const next=cp(data),p=[x,y];
    try{
      if(mode==='inspect'){probe=p;paint();}
      if(mode==='place'){
        next.units.push({kind:el('role').value,path:[p]});stage(next,next.units.length-1);
      }
      if(mode==='extend'){
        const path=next.units[active]?.path;
        if(!path)throw Error('Select an enemy first.');
        const [a,b]=path.at(-1),dx=x-a,dy=y-b;
        if((dx&&dy)||(!dx&&!dy))throw Error('Choose a different tile in the same row or column as '+coord([a,b])+'.');
        for(let i=1;i<=Math.abs(dx+dy);i++)path.push([a+i*Math.sign(dx),b+i*Math.sign(dy)]);
        stage(next,active);
      }
      if(mode==='zone'){
        if(!corner){corner=p;notice('First corner '+coord(p)+'. Tap the opposite corner.');paint();return;}
        const [a,b]=corner;corner=null;
        next.zones.push([Math.min(x,a),Math.min(y,b),Math.abs(x-a)+1,Math.abs(y-b)+1]);
        stage(next,next.units.length+next.zones.length-1);
      }
    }catch(error){notice(error.message,true);paint();}
  };
  for(const b of el('dBrush').children)b.onclick=()=>{stop();brush(b.dataset.mode);paint();};
  el('role').onchange=()=>{
    const r=Director.roles[el('role').value];
    el('roleInfo').textContent='Radius '+r.range+' · Power '+r.power+' · Pace '+r.period;
  };
  el('role').onchange();
  function layer(on){
    cover=on;
    el('heat').setAttribute('aria-pressed',!on);el('shelter').setAttribute('aria-pressed',on);
    el('dLegend').className=on?'cover':'';
    el('dLegend').textContent=on?'Seen / Neutral / Screened':'Pressure 0 – 100';
    paint();
  }
  el('shelter').onclick=()=>layer(true);el('heat').onclick=()=>layer(false);
  el('dirRoute').onchange=()=>{brush('inspect');update(true);};
  el('dirStep').oninput=()=>{stop();jump(+el('dirStep').value);};
  el('dirPeak').onclick=()=>{stop();jump(report.peak);};
  el('graph').onclick=e=>{stop();jump(Math.floor(e.offsetX/el('graph').clientWidth*report.steps.length));};
  el('dirGo').onclick=()=>{
    if(timer){stop();return;}
    brush('inspect');
    if(+el('dirStep').value===report.route.length)jump(0);
    el('dirGo').textContent='Ⅱ Pause';
    timer=setInterval(()=>{jump(+el('dirStep').value+1);if(+el('dirStep').value===report.route.length)stop();},220);
  };
  el('suggest').onclick=()=>{brush('inspect');stage(ctx.suggest(el('intensity').value),-1,true);};
  el('dirUndo').onclick=()=>{brush('inspect');active=-1;data=history.pop();update();};
  el('dirClear').onclick=()=>{brush('inspect');stage({...data,units:[],zones:[]});};
  el('removeUnit').onclick=()=>{
    const next=cp(data);
    if(active<next.units.length)next.units.splice(active,1);
    else {
      const removed=active-next.units.length+1;
      next.zones.splice(removed-1,1);
      for(const u of next.units){
        if(u.wake===removed)delete u.wake;
        else if(u.wake>removed)u.wake--;
      }
    }
    brush('inspect');stage(next);
  };
  function apply(play){
    applied={kit:ctx,key:Architect.canonical(ctx.map),layout:data};
    dialog.close();el('directorState').textContent='Applied';
    if(play)el('play').click();
  }
  el('dirApply').onclick=()=>apply(true);el('dirUse').onclick=()=>apply(false);
  el('dirSave').onclick=()=>download(name+'.director.json',data);
  el('dirReport').onclick=()=>{
    const step=+el('dirStep').value;
    download(name+'.pressure.json',{...report,layout:data,step,grid:ctx.grid(data,step,report.steps[step].mask,report.steps[step].triggers)});
  };
  function parse(text){
    if(new TextEncoder().encode(text).length>100000)throw Error('Keep encounter JSON below 100,000 bytes.');
    const proposal=JSON.parse(text);
    ctx.validate(proposal);brush('inspect');stage(proposal,-1,true);
  }
  el('dirLoad').onclick=()=>{stop();el('dirFile').click();};
  el('dirFile').onchange=async()=>{
    const file=el('dirFile').files[0],id=ticket;
    el('dirFile').value='';
    if(!file)return;
    try{
      if(file.size>100000)throw Error('File exceeds 100,000 bytes.');
      const input=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(ticket===id&&dialog.open)parse(input);
    }catch(error){if(id===ticket)notice(error.message,true);}
  };
  el('dirAI').onclick=()=>{
    stop();el('dText').value=fmt(data);el('dError').textContent=el('dCopyStatus').textContent='';
    el('directorAI').showModal();
  };
  el('copyD').onclick=async()=>{
    const text=ctx.brief(data,el('dGoal').value);
    el('dText').value=text;el('dText').select();
    try{await navigator.clipboard.writeText(text);el('dCopyStatus').textContent='Copied. Paste the returned JSON below.';}
    catch{el('dCopyStatus').textContent='Select and copy the brief below.';}
  };
  el('dPreview').onclick=()=>{
    try{parse(el('dText').value);el('directorAI').close();}
    catch(error){el('dError').textContent=error.message;}
  };
  dialog.onclose=()=>{if(!dialog.open){stop();ticket++;}};
  function compare(tool){
    stop();
    // Invalidate any pending file read before taking the draft snapshot.
    ticket++;
    tool.open(ctx,data,download,name,(next,select)=>{
      brush('inspect');stage(next,select,true);
      notice('Trial layout staged. Undo to revert, or apply to use it in the lab.');
    });
  }
  el('dirProve').onclick=()=>compare(Arena);
  el('dirEvolve').onclick=()=>compare(EvolutionUI);
  async function open(map,save,slug,current,action){
    const id=++ticket,kit=await Director.prepare(map);
    if(id!==ticket||!current()||document.querySelector('dialog[open]'))return;
    ctx=kit;download=save;name=slug;history=[];active=-1;report=null;latest=Runs.last(map);
    el('dirRoute').options[1].disabled=!latest;el('dirRoute').value='short';
    el('intensity').value='standard';
    data=match(map)?applied.layout:kit.suggest();
    el('dirTitle').textContent=map.name+' · Encounter preview';
    brush('inspect');dialog.showModal();dialog.scrollTop=0;layer(false);update(true);
    if(action==='openProving')compare(Arena);
    if(action==='openEvolution')compare(EvolutionUI);
  }
  el('dirFight').onclick=()=>{apply(false);el('combat').click();};
  function restore(kit,layout){
    applied=layout?{kit,key:Architect.canonical(kit.map),layout}:null;
  }
  return {open,match,frame,layout:map=>match(map)?applied.layout:null,restore,record:()=>applied?.layout};
})();
