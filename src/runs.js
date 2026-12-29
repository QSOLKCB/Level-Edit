// QSOL-IMC · Apache-2.0. Session only. No storage, clock, identifiers or network.
const Runs=(()=>{
  const el=id=>document.getElementById(id);
  const modal=el('reviewRun'),pageSize=24;
  let latest,pinned,active,source,selected,ticket=0,page=0,save;
  const key=map=>Architect.canonical(map);
  function begin(map,shortest){
    const id=key(map);
    active={id,plan:pinned?.id===id?pinned.route:shortest,route:'',origin:null};
    el('inspect').disabled=true;
    el('recording').textContent='Local recording · '+(active.plan===shortest?'Shortest':'Pinned')+' plan · '+active.plan.length+' steps';
    return active.plan;
  }
  function record(direction,automatic){
    if(active.route.length===Playtester.limit){
      el('recording').textContent='Recording full · Only the first '+Playtester.limit+' steps are available';
      return;
    }
    const kind=automatic?'auto':'manual';
    active.origin=active.origin&&active.origin!==kind?'mixed':kind;
    active.route+=direction;
    latest=active;
    el('inspect').disabled=false;
  }

  function message(error){
    el('runError').hidden=!error;
    el('runError').textContent=error||'';
  }
  const coords=p=>'('+p.join(', ')+')';
  function label(e){
    switch(e.kind){
      case 'shortcut':return 'Shortcut · '+(-e.delta)+' steps saved';
      case 'detour':return 'Detour · +'+e.delta+' steps';
      case 'alternative':return 'Alternate route · same length';
      case 'off-route':return 'Left the plan';
      case 'backtrack':return 'Backtrack'+(e.gainedRelay?' after relay':'');
      case 'bypass':return 'Skipped checkpoint '+coords(e.tile);
      case 'too-short':return 'Below minimum of '+e.minimum+' steps';
      case 'relay':return 'Relay '+e.tile.toUpperCase()+' online';
      case 'gate':return 'Crossed gate '+e.tile;
      case 'exit':return 'Reached the exit';
      default:return 'Recording ends';
    }
  }
  function draw(){
    const {map,g,points,report,backdrop}=selected,index=Number(el('runStep').value);
    const c=el('runMap').getContext('2d'),{width,height}=c.canvas;
    const s=Math.min((width-68)/g.w,(height-66)/g.h);
    const box={s,x:(width-g.w*s)/2+10,y:(height-g.h*s)/2+10};
    if(!backdrop){
      const layer=document.createElement('canvas');
      layer.width=width;layer.height=height;
      const bg=layer.getContext('2d');
      const plan=Level.trace(g,selected.run.plan).map(([x,y])=>y*g.w+x);
      Art.board(bg,g,box,plan);
      Art.overlay(bg,box,map.survey);
      selected.backdrop=layer;
    }
    c.clearRect(0,0,width,height);
    c.drawImage(selected.backdrop,0,0);
    c.save();c.translate(box.x+s*.5,box.y+s*.5);
    c.lineCap=c.lineJoin='round';
    c.beginPath();
    for(let i=0;i<=index;i++){
      const [x,y]=points[i];
      c.lineTo(x*s,y*s+s*.15);
    }
    c.strokeStyle='#171e25';c.lineWidth=s*.16;c.stroke();
    c.strokeStyle='#ffac60';c.lineWidth=s*.10;c.stroke();
    for(const e of report.events){
      if(e.step>index)break;
      if(e.kind==='backtrack'){
        c.beginPath();c.arc(e.turn[0]*s,e.turn[1]*s,.33*s,0,Math.PI*2);
        c.strokeStyle='#ff778a';c.lineWidth=s*.08;c.stroke();
      }else if(e.kind==='bypass'){
        const [x,y]=e.tile;
        c.strokeStyle='#ff778a';c.lineWidth=s*.09;
        c.beginPath();
        for(const d of [-1,1]){c.moveTo((x-.22)*s,(y-.22*d)*s);c.lineTo((x+.22)*s,(y+.22*d)*s);}
        c.stroke();
      }
    }
    const [x,y]=points[index];
    c.beginPath();c.arc(x*s,y*s,s*.24,0,Math.PI*2);
    c.fillStyle='#fff';c.fill();c.strokeStyle='#10171b';c.lineWidth=.06*s;c.stroke();c.restore();
    const room=map.rooms?.find(([i,j,w,h,n])=>n&&x>=i&&x<i+w&&y>=j&&y<j+h)?.[4];
    el('moveInfo').textContent='Step '+index+' / '+report.steps+' · '+coords([x,y])+(room?' · '+room:'');
    el('prevMove').disabled=index===0;el('nextMove').disabled=index===report.steps;
    for(const b of el('runEvents').children)b.setAttribute('aria-pressed',Number(b.dataset.step)===index);
  }
  function jump(i){el('runStep').value=i;draw();}
  function showEvents(){
    const {events}=selected.report,start=page*pageSize;
    el('runEvents').replaceChildren();
    el('eventCount').textContent=(start+1)+'–'+Math.min(start+pageSize,events.length)+' / '+events.length;
    el('eventPager').hidden=events.length<=pageSize;
    el('prevPage').disabled=!page;el('nextPage').disabled=start+pageSize>=events.length;
    for(const e of events.slice(start,start+pageSize)){
      const b=document.createElement('button'),small=document.createElement('span');
      b.dataset.kind=e.kind;b.dataset.step=e.step;b.textContent=label(e);
      small.textContent=e.start?'Steps '+(e.from+1)+'–'+e.to+' · '+coords(e.start)+' → '+coords(e.end):
        'Step '+e.step+' · '+(e.turn?'Turn at '+coords(e.turn):coords(e.at));
      b.append(small);b.onclick=()=>jump(e.step);el('runEvents').append(b);
    }
    el('runEvents').scrollTop=0;
  }
  function planStatus(){
    const same=selected&&!selected.demo&&selected.report.complete;
    el('pinRun').disabled=!same;
    el('clearPlan').disabled=pinned?.id!==key(source);
    const context=selected.demo?'Open run checks files against '+source.name+'. ':'';
    el('runNote').textContent=context+(el('clearPlan').disabled?'Next walk uses the shortest route.':
      'Next walk uses your '+pinned.route.length+'-step plan.')+' Runs stay in this tab until you save a file.';
  }
  function present(map,run,report,demo){
    const g=Level.world(map);
    selected={map,g,run,report,demo,points:Level.trace(g,run.route)};
    el('runHeading').textContent=(demo?'Example · ':'')+map.name;
    el('runContext').textContent=run.origin+' / '+(report.complete?'Complete':'Partial');
    el('runStats').replaceChildren();
    for(const [title,value] of [['Walked',report.steps],['Planned',report.planned],['Shortest',report.shortest],
      ['Difference',report.complete?(report.delta>0?'+':'')+report.delta:'—'],['Backtracks',report.reversals],['Shortcuts',report.shortcuts]]){
      const stat=document.createElement('div'),b=document.createElement('b');
      b.textContent=value;stat.append(b,title);el('runStats').append(stat);
    }
    el('runPanel').hidden=false;
    el('runStep').max=report.steps;
    page=0;showEvents();jump(report.steps);planStatus();
  }
  async function read(kind,file){
    const id=++ticket;
    message('');
    try{
      const demo=kind==='example',map=demo?Level.compile(samples[2]):source;
      let run;
      if(demo)run=exampleRun;
      else if(file){
        if(file.size>100000)throw Error('Run exceeds 100,000 bytes.');
        run=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      }else{
        const {origin,route,plan}=latest;
        run={format:'le-run/1',base:await Architect.revision(map),origin,route,plan};
      }
      const report=await Playtester.review(map,run);
      if(id===ticket&&modal.open){
        if(file){
          latest={id:key(map),origin:run.origin,route:run.route,plan:run.plan};
          el('lastRun').disabled=false;
        }
        present(map,run,report,demo);
      }
    }catch(err){if(id===ticket&&modal.open)message(err.message);}
  }
  function open(map,download,inGame=false){
    source=map;save=download;selected=null;
    el('runPanel').hidden=true;
    el('runHeading').textContent=map.name;
    el('runContext').textContent=el('runNote').textContent='';
    el('lastRun').disabled=latest?.id!==key(map);
    el('runTools').hidden=inGame;
    el('loadRun').title='Open a run for '+map.name;
    modal.showModal();modal.scrollTop=0;
    read(el('lastRun').disabled?'example':'latest');
  }
  modal.onclose=()=>{if(!modal.open){ticket++;selected=null;}};
  el('runStep').oninput=draw;
  el('prevMove').onclick=()=>jump(+el('runStep').value-1);
  el('nextMove').onclick=()=>jump(+el('runStep').value+1);
  el('prevPage').onclick=()=>{page--;showEvents();draw();};
  el('nextPage').onclick=()=>{page++;showEvents();draw();};
  el('pinRun').onclick=()=>{pinned={id:key(source),route:selected.run.route};planStatus();};
  el('clearPlan').onclick=()=>{pinned=null;planStatus();};
  el('lastRun').onclick=()=>read('latest');
  el('tryRun').onclick=()=>read('example');
  el('loadRun').onclick=()=>el('runFile').click();
  el('runFile').onchange=()=>{
    const file=el('runFile').files[0];el('runFile').value='';
    if(file)read('file',file);
  };
  function filename(){return selected.map.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'map';}
  el('saveRun').onclick=()=>save(filename()+'.run.json',selected.run);
  el('saveAnalysis').onclick=()=>save(filename()+'.review.json',selected.report);
  function restore(map,run){
    ticket++;active=pinned=selected=null;
    latest=run?{id:key(map),origin:run.origin,route:run.route,plan:run.plan}:null;
  }
  return {begin,record,open,restore,recording:()=>latest,last:map=>latest?.id===key(map)?latest.route:null};
})();
