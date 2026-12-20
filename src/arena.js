// QSOL-IMC · Apache-2.0. Only the Stage button may change the Director draft.
const Arena=(()=>{
  const dialog=document.getElementById('proving'),el=id=>document.getElementById('pg'+id);
  let generation=0,timer;
  function pause(){
    clearInterval(timer);timer=null;el('Play').textContent='Play';
  }
  function draw(side,g,route,frames,turn,focus){
    const f=frames[Math.min(turn,frames.length-1)],c=el(side).getContext('2d');
    const s=30,x=28,y=28;
    c.canvas.width=s*g.w+40;c.canvas.height=s*g.h+40;
    Art.board(c,g,{s,x,y},route);
    c.save();c.translate(x+s/2,y+s/2);c.scale(s,s);
    const [px,py]=f.at;
    c.beginPath();
    for(let i=0;i<=f.turn;i++)c.lineTo(...frames[i].at);
    c.lineWidth=.14;c.lineJoin='round';c.strokeStyle='#fabb74';c.stroke();
    for(const drone of f.drones){
      const [u,v]=drone.at;
      if(f.hits.some(h=>h.unit===drone.unit)){
        c.beginPath();c.moveTo(u,v);c.lineTo(px,py);
        c.strokeStyle='#ff635a';c.lineWidth=.15;c.stroke();
      }
      c.save();c.translate(u,v);c.rotate(Math.PI/4);
      c.fillStyle=drone.charge?'#ff795a':drone.unit===focus?'#ffd175':'#a4e6ff';
      c.fillRect(-.34,-.34,.68,.68);c.lineWidth=.075;c.strokeStyle='#102233';
      c.strokeRect(-.34,-.34,.68,.68);c.restore();
      c.font='bold .5px monospace';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#14202a';c.fillText(drone.unit,u,v+.02);
    }
    c.beginPath();c.arc(px,py,.41,0,2*Math.PI);
    c.fillStyle=f.loss?'#fc6145':'#172436';c.fill();
    c.lineWidth=.12;c.strokeStyle='#fff';c.stroke();c.restore();
    el(side+'Hp').textContent=f.hp+' HP · '+f.status;
    el(side+'Event').textContent='T'+f.turn+' · '+(f.events.join(' / ')||'Spawn');
  }

  function open(kit,layout,save,name,stage){
    const slider=el('Turn'),picker=el('Seed');
    let report,routeIndex,pair,trace,difference,challenger=null;
    el('Title').textContent=kit.map.name;
    el('Goal').value='65';
    function show(turn){
      slider.value=turn;
      const t=+slider.value;
      el('Time').textContent='Turn '+t+' / '+slider.max;
      el('Prev').disabled=t===0;el('Next').disabled=t===+slider.max;
      for(const [i,side] of ['Left','Right'].entries())
        draw(side,kit.g,trace,pair[i].frames,t,report.edit?.unit);
    }
    function replay(){
      pause();
      pair=Proving.pair(kit,report,routeIndex,+picker.value).map(file=>Debrief.inspect(kit,file));
      const [a,b]=pair.map(r=>r.frames);
      slider.max=Math.max(a.length,b.length)-1;
      difference=a.findIndex((f,i)=>!b[i]||f.hp!==b[i].hp||f.action!==b[i].action||f.status!==b[i].status);
      el('Diff').disabled=difference<0;
      show(Math.max(0,difference));
    }
    function select(index){
      const {first,routes}=report.validation,row=routes[index];
      routeIndex=index;
      trace=Level.trace(kit.g,row.route).map(([x,y])=>x+y*kit.g.w);
      Array.from(el('Routes').children).forEach((b,i)=>b.setAttribute('aria-pressed',index===i));
      el('Detail').textContent=row.label+' · '+row.route.length+' steps · '+row.gained+' gained · '+row.lost+' lost';
      picker.replaceChildren(...row.before.outcomes.map((left,i)=>{
        const seed=first+i,right=row.after.outcomes[i];
        return new Option(seed+' · '+['Cautious','Balanced','Rushing'][seed%3]+' · '+left+' → '+right,seed);
      }));
      picker.selectedIndex=Math.max(0,row.before.outcomes.findIndex((s,i)=>s!==row.after.outcomes[i]));
      replay();
    }
    function display(){
      const {validation:v,edit,search,improved}=report;
      const gap=(key,divisor)=>[v.before,v.after].map(s=>(s[key]/divisor).toFixed(1)).join(' → ')+' pp';
      el('Kind').textContent=search?'Single edit':'Imported comparison';
      el('Change').textContent=edit?'Drone '+edit.unit+' · '+edit.description:
        search?'Keep the draft':layout.units.length+' → '+report.proposed.units.length+' drones';
      el('Worst').textContent=gap('worst',v.count);
      el('Mean').textContent=gap('total',v.routes.length*v.count);
      el('Count').textContent=report.simulations.toLocaleString('en-AU');
      el('Status').className=improved?'good':'';
      el('Status').textContent=improved?'Closer to target on validation. Stage as one undoable edit, then apply or fight.':report.reason+' Draft unchanged.';
      el('Routes').replaceChildren(...v.routes.map((row,i)=>{
        const b=document.createElement('button');
        const title=document.createElement('strong');title.textContent=row.label;b.append(title);
        for(const run of [row.before,row.after]){
          const n=document.createElement('span');n.textContent=run.wins;b.append(n);
        }
        for(const run of [row.before,row.after]){
          const bar=document.createElement('i');
          bar.style.width=100*run.wins/v.count+'%';b.append(bar);
        }
        b.style.setProperty('--target',report.goal/100);
        b.onclick=()=>select(i);
        return b;
      }));
      el('Method').textContent=(search?'Tested '+search.candidates+' edits on seeds 1–12. ':'Compared two layouts. ')+
        'Validation uses seeds 201–224 per route at stock power and armour. The white tick marks the target. Gaps are in percentage points (pp).';
      el('Save').disabled=false;el('Stage').disabled=!improved;
      el('Results').hidden=false;
      select(0);
    }
    function busy(message){
      pause();el('Status').textContent=message;el('Status').className='';
      el('Stage').disabled=el('Save').disabled=el('Results').hidden=true;
      return ++generation;
    }
    function fail(error){
      el('Status').textContent=error.message+' Draft unchanged.';el('Status').className='bad';
    }
    function test(input){
      challenger=input;
      const id=busy('Preparing routes…'),job=Proving.compare(kit,layout,+el('Goal').value,input);
      let count=0;
      function advance(){
        if(!dialog.open||id!==generation)return;
        const until=performance.now()+12;
        try{
          do{
            const step=job.next();
            if(step.done){report=step.value;display();return;}
            count+=step.value;
          }while(performance.now()<until);
          el('Status').textContent='Testing encounters · '+count+' fights complete';
          requestAnimationFrame(advance);
        }catch(e){fail(e);}
      }
      requestAnimationFrame(advance);
    }
    el('Close').onclick=()=>dialog.close();
    dialog.onclose=()=>{if(!dialog.open){generation++;pause();}};
    el('Goal').onchange=()=>test(challenger);
    el('Search').onclick=()=>test(null);
    el('Import').onclick=()=>{pause();el('File').click();};
    el('File').onchange=async()=>{
      const file=el('File').files[0];el('File').value='';
      if(!file)return;
      const id=busy('Checking Director layout…');
      try{
        if(file.size>100000)throw Error('File exceeds 100,000 bytes.');
        const bytes=await file.arrayBuffer();
        if(id!==generation||!dialog.open)return;
        const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
        test(kit.validate(data));
      }catch(e){if(id===generation){challenger=null;fail(e);}}
    };
    el('Save').onclick=()=>save(name+'.proving.json',report);
    el('Stage').onclick=()=>{
      if(!report?.improved||el('Stage').disabled)return;
      dialog.close();stage(report.proposed,(report.edit?.unit||0)-1);
    };
    el('Before').onclick=()=>save(name+'-original-'+picker.value+'.combat.json',pair[0].file);
    el('After').onclick=()=>save(name+'-trial-'+picker.value+'.combat.json',pair[1].file);
    picker.onchange=replay;
    slider.oninput=()=>{pause();show(slider.value);};
    el('Prev').onclick=()=>{pause();show(+slider.value-1);};
    el('Next').onclick=()=>{pause();show(+slider.value+1);};
    el('Diff').onclick=()=>{pause();show(difference);};
    el('Play').onclick=()=>{
      if(timer){pause();return;}
      if(slider.value===slider.max)show(0);
      el('Play').textContent='Pause';
      timer=setInterval(()=>{
        if(!dialog.open){pause();return;}
        show(+slider.value+1);
        if(slider.value===slider.max)pause();
      },240);
    };
    dialog.showModal();dialog.scrollTop=0;test(null);
  }
  return {open};
})();
