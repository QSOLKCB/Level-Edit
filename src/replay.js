// Offline combat replay. The active fight stays in Lab until the user branches.
const Replay=(()=>{
  const el=id=>document.getElementById('db'+id),dialog=document.getElementById('debrief');
  const map=el('Map'),graph=el('Graph'),range=el('Range'),picker=el('Run');
  const status={won:'Clear',lost:'Lost',live:'Partial',limit:'Limit'};
  let kit,batch,review,turn,heat,box,timer,epoch=0;
  function stop(){
    clearInterval(timer);timer=null;el('Play').textContent='▶ Replay';
  }
  dialog.onclose=()=>{stop();epoch++;};
  el('Close').onclick=()=>dialog.close();
  function tiles(){return heat?batch.stats.tiles:review.summary.tiles;}
  function jump(tile){
    stop();
    if(heat)select(tile.seed,tile.first);
    else seek(tile.first);
  }
  function showTiles(){
    const list=el('Tiles');
    list.replaceChildren();
    el('Heat').setAttribute('aria-pressed',heat);
    el('Scope').textContent='DAMAGE BY TILE   /   '+(heat?'24 AI RUNS':'FULL RUN');
    el('Legend').textContent=(heat?'Total damage in 24 AI runs':'Damage over the full run')+' · Select a red tile to inspect its first hit.';
    if(!tiles().length)list.textContent='No damage taken.';
    for(const cell of tiles()){
      const button=document.createElement('button'),amount=document.createElement('b'),info=document.createElement('span');
      amount.textContent=cell.damage+' HP';
      info.textContent=heat?cell.runs+(cell.runs===1?' run':' runs')+' · '+cell.deaths+' lost':'T'+cell.first;
      button.append('('+cell.at.join(', ')+')',info,amount);
      button.onclick=()=>jump(cell);
      list.append(button);
    }
  }
  el('Heat').onclick=()=>{heat=!heat;showTiles();drawMap();};
  function drawMap(){
    const {g}=kit,{w,h}=g,c=map.getContext('2d'),frame=review.frames[turn];
    const s=Math.min((map.width-60)/w,(map.height-56)/h);
    const x=(map.width-s*w)/2+6,y=(map.height-s*h)/2+6;
    box={x,y,s};
    c.clearRect(0,0,map.width,map.height);
    Art.board(c,g,box,[]);
    c.save();c.translate(x,y);c.scale(s,s);
    const path=(points,col,width)=>{
      c.beginPath();c.strokeStyle=col;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';
      for(const [a,b] of points)c.lineTo(a+.5,b+.5);
      c.stroke();
    };
    const peak=tiles()[0]?.damage||1;
    for(const tile of tiles()){
      const [a,b]=tile.at;
      c.fillStyle='rgba(255,69,45,'+(.34+.6*tile.damage/peak)+')';
      c.fillRect(a+.02,b+.02,.96,.96);
      c.lineWidth=.04;c.strokeStyle='#ffae88';c.strokeRect(a+.04,b+.04,.92,.92);
    }
    const walk=review.frames.slice(0,turn+1).map(f=>f.at);
    path(walk,'#052e36',.21);path(walk,'#61eaca',.095);
    for(const bot of frame.drones){
      const hit=frame.hits.some(h=>h.unit===bot.unit);
      if(hit)path([bot.at,frame.at],'#ffc18e',.13);
      const [a,b]=bot.at;
      c.save();c.translate(a+.5,b+.5);c.rotate(Math.PI/4);
      c.fillStyle=hit?'#ff604f':bot.charge?'#ffc471':'#ccddfc';
      c.strokeStyle='#0b1624';c.lineWidth=.055;
      c.fillRect(-.34,-.34,.68,.68);c.strokeRect(-.34,-.34,.68,.68);
      c.rotate(-Math.PI/4);c.fillStyle='#101821';c.textAlign='center';c.textBaseline='middle';
      c.font='bold 0.47px monospace';c.fillText(bot.unit,0,.025);c.restore();
    }
    c.translate(frame.at[0]+.5,frame.at[1]+.5);
    c.beginPath();c.arc(0,0,.45,0,Math.PI*2);
    c.fillStyle='#09202e';c.fill();c.strokeStyle='#fff';c.lineWidth=.07;c.stroke();
    c.beginPath();c.arc(0,0,.27,0,Math.PI*2);
    c.fillStyle=frame.status==='lost'?'#ff7965':'#68ffda';c.fill();c.restore();
  }
  const fraction=(e,canvas)=>(e.clientX-canvas.getBoundingClientRect().left)/canvas.getBoundingClientRect().width;
  map.onclick=e=>{
    const a=Math.floor((fraction(e,map)*map.width-box.x)/box.s),rect=map.getBoundingClientRect();
    const b=Math.floor(((e.clientY-rect.top)*map.height/rect.height-box.y)/box.s);
    const cell=tiles().find(t=>t.at[0]===a&&t.at[1]===b);
    if(cell)jump(cell);
  };
  function drawGraph(){
    const c=graph.getContext('2d'),{width:w,height:h}=graph;
    const x=t=>8+(w-16)*t/Math.max(1,review.summary.turns),y=hp=>h-14-(h-26)*hp/100;
    c.clearRect(0,0,w,h);
    c.fillStyle='#304053';
    for(const hp of [0,50,100])c.fillRect(0,y(hp),w,1);
    c.beginPath();
    for(const f of review.frames){
      if(f.loss){c.fillStyle='#ff805e';c.fillRect(x(f.turn)-3,h-10,6,10);}
      if(f.healed){c.fillStyle='#71ffc8';c.fillRect(x(f.turn)-3,0,6,10);}
      c.lineTo(x(f.turn),y(f.hp));
    }
    c.strokeStyle='#5eedd3';c.lineWidth=4;c.stroke();
    c.fillStyle='#fff';c.fillRect(x(turn)-1,0,2,h);
    c.beginPath();c.arc(x(turn),y(review.frames[turn].hp),7,0,Math.PI*2);c.fill();
  }
  function actionLabel(f){
    if(f.action.length!==2)return f.events[0]||'Spawn';
    const unit=parseInt(f.action[1],12),kind=review.file.layout.units[unit].kind;
    const weapon={s:'Swift',t:'Tern',x:'Pulse'}[f.action[0]];
    // Use the change in drone health, including any final partial hit.
    const health=frame=>frame.drones.find(d=>d.unit===unit+1)?.hp??0;
    const remaining=health(f),dealt=health(review.frames[f.turn-1])-remaining;
    return weapon+' → '+kind+' #'+(unit+1)+' · '+dealt+' damage'+(remaining?'':' · down');
  }
  function seek(t){
    const {frames,summary}=review;
    turn=Math.max(0,Math.min(t,summary.turns));range.value=turn;
    const f=frames[turn],items=[];
    el('Turn').textContent='T '+turn+' / '+summary.turns;
    el('Prev').disabled=!turn;el('Next').disabled=turn===summary.turns;
    el('Pos').textContent='TILE '+f.at.join(', ')+'  /  '+(f.status==='live'?'IN PLAY':status[f.status].toUpperCase());
    el('HP').textContent=f.hp+' HP';el('HP').className=f.hp<=30?'bad':'good';
    el('Ammo').textContent='Swift '+f.ammo[0].join('/')+' · Tern '+f.ammo[1].join('/');

    for(const hit of f.hits)items.push(review.file.layout.units[hit.unit-1].kind+' #'+hit.unit+' −'+hit.damage+' HP');
    for(const text of f.events.slice(1))if(!text.endsWith(' HP'))items.push(text);
    const event=el('Event');
    event.replaceChildren(actionLabel(f)+(f.healed?' · +'+f.healed+' HP':''));
    if(items.length){
      const outcome=document.createElement('div');
      outcome.textContent=(f.hits.length?'Incoming · ':'')+items.join(' · ');
      outcome.className=f.hits.length?'bad':'good';
      event.append(outcome);
    }
    el('Resume').disabled=f.status!=='live';
    el('Note').textContent=f.status==='live'?'Continue after this turn. Use Restore original in the lab to go back.':'Step back to a live turn to try a different action.';
    drawMap();drawGraph();
  }
  function select(seed,at){
    stop();
    const record=seed?batch.runs.find(r=>r.seed===seed).file:batch.original;
    picker.value=String(seed);review=Debrief.inspect(kit,record);
    const {turns,kills,shots,damage,healing}=review.summary;
    range.max=turns;
    range.disabled=el('Play').disabled=!turns;el('Hit').disabled=!damage;
    el('Totals').textContent='Full run · '+damage+' lost / '+healing+' healed · '+shots+' shots · '+kills+' down';
    showTiles();seek(at??(seed?(review.frames.find(f=>f.loss)?.turn??turns):turns));
  }
  picker.onchange=()=>select(+picker.value);
  range.oninput=()=>{stop();seek(+range.value);};
  graph.onclick=e=>{stop();seek(Math.round((fraction(e,graph)*graph.width-8)/(graph.width-16)*review.summary.turns));};
  el('Prev').onclick=()=>{stop();seek(turn-1);};
  el('Next').onclick=()=>{stop();seek(turn+1);};
  el('Hit').onclick=()=>{
    stop();const hits=review.frames.filter(f=>f.loss);
    seek((hits.find(f=>f.turn>turn)||hits[0]).turn);
  };
  el('Play').onclick=()=>{
    if(timer)return stop();
    if(turn===review.summary.turns)seek(0);
    el('Play').textContent='Ⅱ Pause';
    timer=setInterval(()=>{
      if(!dialog.open)return stop();
      seek(turn+1);if(turn===review.summary.turns)stop();
    },300);
  };
  function open(prepared,file,download,name,resume){
    kit=prepared;const id=++epoch;
    batch={original:file};heat=false;
    const {power,armour}=file.settings;
    el('Title').textContent=kit.map.name;
    el('Tune').textContent='Power '+power+'% · Armour '+armour+'%';
    el('Rate').textContent='Simulating 24 runs…';el('Styles').replaceChildren();
    el('Report').disabled=el('Heat').disabled=true;
    picker.replaceChildren(new Option('Lab recording','0'));
    select(0);
    el('Save').onclick=()=>download(name+'.combat.json',review.file);
    el('Report').onclick=()=>download(name+'.debrief.json',Debrief.report(review,batch.stats));
    el('Resume').onclick=()=>{
      const next=review.prefix(turn);stop();dialog.close();resume(next);
    };
    dialog.showModal();dialog.scrollTop=0;
    const work=Debrief.compare(kit,file.layout,file.settings);
    function advance(){
      if(id!==epoch||!dialog.open)return;
      const until=performance.now()+10;
      let step;
      do{step=work.next();}while(!step.done&&performance.now()<until);
      if(!step.done)return requestAnimationFrame(advance);
      Object.assign(batch,step.value);
      const {stats,runs}=batch;
      for(const r of runs)picker.add(new Option(r.policy+' #'+r.seed+' · '+status[r.summary.status]+' · '+r.summary.turns+' turns',r.seed));
      el('Rate').textContent=stats.wins+' / 24 cleared'+(stats.timeouts?' · '+stats.timeouts+' timed out':'');
      for(const g of stats.groups){
        const row=document.createElement('div'),bar=document.createElement('progress');
        bar.max=g.runs;bar.value=g.wins;bar.setAttribute('aria-label',g.policy+' clears');
        row.append(g.policy,bar,g.wins+'/'+g.runs);el('Styles').append(row);
      }
      el('Report').disabled=el('Heat').disabled=false;
      if(!file.actions){
        heat=true;
        const first=stats.tiles[0];
        select(first?.seed??runs[0].seed,first?.first??0);
      }
    }
    requestAnimationFrame(advance);
  }
  return {open};
})();
