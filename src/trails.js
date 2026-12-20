// QSOL-IMC · Apache-2.0. Compare without editing the map or the paused fight.
const Trails=(()=>{
  const el=id=>document.getElementById('pf'+id),dialog=document.getElementById('paths');
  const canvas=el('Map'),slider=el('Step'),seed=el('Seed');
  let session=0;
  function open(kit,layout,settings,download,name,follow){
    const {g}=kit,s=32,x=32,y=32;
    const reference=Level.trace(g,kit.route).map(([u,v])=>u+v*g.w);
    let report,row,review;
    canvas.width=g.w*s+x+12;canvas.height=g.h*s+y+12;
    canvas.style.maxWidth=(62*canvas.width/canvas.height)+"vh";
    el('Title').textContent=kit.map.name;
    el('Config').textContent='Power '+settings.power+'% · Armour '+settings.armour+'% · '+layout.units.length+' drones';
    el('Mode').value='via';
    el('X').max=g.w-1;el('Y').max=g.h-1;
    el('X').value=g.start%g.w;el('Y').value=Math.floor(g.start/g.w);
    el('Routes').replaceChildren();el('Stats').replaceChildren();seed.replaceChildren();
    el('Readout').textContent=el('Pin').textContent='';
    dialog.showModal();dialog.scrollTop=0;
    function draw(){
      const c=canvas.getContext('2d'),i=+slider.value,step=review.steps[i];
      c.clearRect(0,0,canvas.width,canvas.height);
      Art.board(c,g,{x,y,s},reference);
      c.save();c.translate(x+s/2,y+s/2);c.lineJoin=c.lineCap='round';
      c.beginPath();
      for(const {at:[u,v]} of review.steps)c.lineTo(u*s,v*s);
      c.lineWidth=9;c.strokeStyle='#33190dcc';c.stroke();
      c.lineWidth=4;c.strokeStyle='#ffc272';c.stroke();
      for(let p=0;p<g.cells.length;p++){
        const t=g.cells[p];
        if(Art.labels[t])Art.icon(c,t,(p%g.w-.5)*s,(Math.floor(p/g.w)-.5)*s,s);
      }
      if(report.mark){
        const {mode,at:[u,v]}=report.mark;
        c.lineWidth=3;c.strokeStyle=mode==='via'?'#fff099':'#ff7f8e';
        c.strokeRect(u*s-15,v*s-15,30,30);
        if(mode==='avoid'){
          c.beginPath();
          for(const t of [-1,1]){c.moveTo(u*s-10,v*s+10*t);c.lineTo(u*s+10,v*s-10*t);}
          c.stroke();
        }
      }
      layout.units.forEach((unit,j)=>{
        const at=Director.pose(unit,i,step.triggers);
        if(!at)return;
        c.save();c.translate(at[0]*s,at[1]*s);
        if(step.seen.includes(j+1)){
          c.beginPath();c.moveTo(0,0);c.lineTo((step.at[0]-at[0])*s,(step.at[1]-at[1])*s);
          c.strokeStyle='#ff806c';c.lineWidth=2;c.stroke();
        }
        c.rotate(Math.PI/4);c.fillStyle='#ff927a';c.strokeStyle='#451c18';c.lineWidth=2;
        c.fillRect(-8,-8,16,16);c.strokeRect(-8,-8,16,16);c.restore();
      });
      c.beginPath();c.arc(step.at[0]*s,step.at[1]*s,12,0,Math.PI*2);
      c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.restore();
      el('Readout').textContent='Step '+i+' / '+row.steps+' · ('+step.at.join(', ')+') · Pressure '+step.score+' / 100';
    }
    function select(next){
      row=next;review=kit.analyse(layout,row.route);
      slider.max=row.steps;slider.value=0;
      for(const [i,b] of Array.from(el('Routes').children).entries())
        b.setAttribute('aria-pressed',row===report.routes[i]);
      const {cautious,balanced,rushing}=row.clears,stats=el('Stats');
      const heading=document.createElement('strong');
      heading.textContent=row===report.routes[0]?'Shortest route baseline':
        row.gained+' gained · '+row.lost+' lost';
      stats.replaceChildren(heading);
      for(const line of [
        'Paired clears vs shortest · '+(row.steps-report.routes[0].steps)+' extra steps',
        'Cautious '+cautious+' · Balanced '+balanced+' · Rushing '+rushing+' of 8',
        row.hp+' HP · '+row.shots+' shots per run'+(row.timeouts?' · '+row.timeouts+' limits':''),
        (row.order.length?row.order.join(' → ')+' · ':'')+row.exposed+' exposed of '+(row.steps+1)+' walk samples'
      ]){
        const div=document.createElement('div');div.textContent=line;stats.append(div);
      }
      const previous=seed.value;
      seed.replaceChildren(...row.outcomes.map((outcome,j)=>{
        const n=j+report.firstSeed;
        return new Option(n+' · '+['Cautious','Balanced','Rushing'][n%3]+' · '+outcome,n);
      }));
      if(previous)seed.value=previous;
      draw();
    }
    function busy(active){
      for(const field of ['Follow','Walk','Save','Watch','Peak','Seed','Step'])el(field).disabled=active;
      for(const b of el('Routes').children)b.disabled=active;
      el('Clear').disabled=!active&&!report?.mark;
    }
    function compare(mark=null){
      const id=++session,work=Pathfinder.compare(kit,layout,settings,mark);
      busy(true);el('Note').textContent='Testing routes…';el('Note').className='';
      function batch(){
        if(session!==id||!dialog.open)return;
        const until=performance.now()+12;
        let result;
        try{
          do{result=work.next();}while(!result.done&&performance.now()<until);
        }catch(error){
          busy(!report);el('Note').className='bad';
          el('Note').textContent=error.message+(report?' Keeping previous routes.':'');return;
        }
        if(!result.done){requestAnimationFrame(batch);return;}
        report=result.value;
        el('Routes').replaceChildren(...report.routes.map(r=>{
          const b=document.createElement('button'),steps=document.createElement('span'),wins=document.createElement('b');
          steps.textContent=r.steps;wins.textContent=r.wins+' / '+report.count;
          b.append((r.marked?'◆ ':'')+r.label,steps,wins);
          b.style.setProperty('--wins',100*r.wins/report.count+'%');
          b.onclick=()=>select(r);
          return b;
        }));
        el('Pin').textContent=mark?(mark.mode==='via'?'Via ':'Avoid ')+mark.at.join(', '):'';
        el('Note').textContent=report.routes.length===1?'One distinct route found.':'Click a tile to test a route.';
        const best=report.routes.reduce((a,b)=>b.wins>a.wins||(b.wins===a.wins&&b.steps<a.steps)?b:a);
        select(report.routes.find(r=>r.marked)||best);
        busy(false);
      }
      batch();
    }
    el('Close').onclick=()=>dialog.close();
    el('Clear').onclick=()=>compare();
    el('Set').onclick=()=>compare({mode:el('Mode').value,at:[el('X').valueAsNumber,el('Y').valueAsNumber]});
    canvas.onclick=e=>{
      const r=canvas.getBoundingClientRect();
      el('X').value=Math.floor(((e.clientX-r.left)*canvas.width/r.width-x)/s);
      el('Y').value=Math.floor(((e.clientY-r.top)*canvas.height/r.height-y)/s);
      el('Set').click();
    };
    slider.oninput=draw;
    el('Peak').onclick=()=>{slider.value=review.peak;draw();};
    el('Walk').onclick=()=>download(name+'.run.json',Pathfinder.walk(kit,row));
    el('Save').onclick=()=>download(name+'.paths.json',report);
    el('Follow').onclick=()=>{dialog.close();follow(row);};
    el('Watch').onclick=()=>{dialog.close();follow(row,+seed.value);};
    compare();
  }
  return {open};
})();
