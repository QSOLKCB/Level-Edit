// QSOL-IMC · Apache-2.0. Only the Stage button may change the Director draft.
const Arena=(()=>{
  const dialog=document.getElementById('proving'),el=id=>document.getElementById('pg'+id);
  let generation=0,timer;
  function pause(){
    clearInterval(timer);timer=null;el('Play').textContent='Play';
  }
  const sides=['Left','Right'],box={s:30,x:28,y:28};
  const point=at=>'('+at.join(', ')+')';
  function action(cmd){
    if(cmd==null)return 'Ended';
    if(cmd.length===2)return ({s:'Swift',t:'Tern',x:'Pulse'})[cmd[0]]+' → #'+(parseInt(cmd[1],12)+1);
    return ({'':'Spawn','.':'Wait',r:'Reload Swift',q:'Reload Tern'})[cmd]||'Move '+cmd;
  }
  function sight(ray){
    if(!ray)return 'No active drone';
    const {unit,kind,range,distance2,block,seen,damage,charge}=ray;
    const reason=damage?'−'+damage+' HP':block?'Blocked '+point(block):!seen?'Out of range':
      charge?'Charging · '+charge:'In sight';
    return '#'+unit+' '+kind+' · '+Math.sqrt(distance2).toFixed(2)+' tiles · range '+range+' · '+reason;
  }
  function draw(side,g,route,frames,scene,focus,tile){
    const {frame:f,rays,cover,held}=scene,c=el(side).getContext('2d');
    const {s,x,y}=box;
    c.canvas.width=s*g.w+40;c.canvas.height=s*g.h+40;
    // Render the barriers that actually apply on this turn.
    const cells=g.cells.replace(/[aA]/g,t=>f.mask&1?'.':t).replace(/[bB]/g,t=>f.mask&2?'.':t);
    Art.board(c,{...g,cells},box,route);
    c.save();c.translate(x+s/2,y+s/2);c.scale(s,s);
    const [px,py]=f.at;
    c.beginPath();
    for(let i=0;i<=f.turn;i++)c.lineTo(...frames[i].at);
    c.lineWidth=.14;c.lineJoin='round';c.strokeStyle='#fabb74';c.stroke();
    function mark([u,v],colour,size){
      c.fillStyle=colour+'44';c.fillRect(u-.5,v-.5,1,1);
      c.strokeStyle=colour;c.lineWidth=.11;c.strokeRect(u-size,v-size,2*size,2*size);
    }
    for(const cell of cover)mark(cell,'#70baff',.44);
    if(tile)mark(tile,'#ffcc57',.61);
    const lead=rays.find(r=>r.damage)||rays.find(r=>r.unit===focus)||rays.find(r=>r.seen)||rays[0];
    for(const ray of rays){
      if(!ray.seen&&ray!==lead)continue;
      if(ray.block)mark(ray.block,'#70baff',.44);
      c.beginPath();c.moveTo(...ray.from);c.lineTo(...(ray.block||f.at));
      c.setLineDash(ray.seen?[]:[.30,.18]);
      c.strokeStyle=ray.damage?'#ff635a':ray.seen?'#68ffda':ray.block?'#70baff':'#d8d6fa';
      c.lineWidth=ray.damage ? .22 : .13;c.stroke();
    }
    c.setLineDash([]);
    for(const drone of f.drones){
      const [u,v]=drone.at;
      c.save();c.translate(u,v);c.rotate(Math.PI/4);
      c.fillStyle=drone.charge?'#ff795a':drone.unit===focus?'#ffd175':'#a4e6ff';
      c.fillRect(-.4,-.4,.8,.8);c.lineWidth=.075;c.strokeStyle='#102233';
      c.strokeRect(-.4,-.4,.8,.8);c.restore();
      c.font='bold .6px monospace';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#14202a';c.fillText(drone.unit,u,v+.02);
    }
    c.beginPath();c.arc(px,py,.41,0,2*Math.PI);
    c.fillStyle=f.loss?'#fc6145':'#172436';c.fill();
    c.lineWidth=.12;c.strokeStyle='#fff';c.stroke();c.restore();
    el(side+'Hp').textContent=f.hp+' HP · '+f.status;
    el(side+'Event').textContent='T'+f.turn+' · '+(held?'Final frame':action(f.action))+' · '+point(f.at);
    el(side+'Sight').textContent=sight(lead)+' · Cover '+cover.length+'/4';
    el(side+'Branch').disabled=held||f.status!=='live';
  }
  function timeline(diff,t){
    const canvas=el('Timeline'),c=canvas.getContext('2d'),{width:w,height:h}=canvas;
    const x=i=>14+(w-28)*i/Math.max(diff.end,1),y=hp=>h-12-(h-24)*hp/100;
    c.clearRect(0,0,w,h);
    c.fillStyle='#304053';
    for(const hp of [0,50,100])c.fillRect(0,y(hp),w,2);
    for(const [i,{frames}] of diff.pair.entries()){
      const colour=i?'#67edc9':'#ffb664';
      c.beginPath();c.strokeStyle=colour;c.lineWidth=4;
      for(const f of frames){
        if(f.turn)c.lineTo(x(f.turn),y(frames[f.turn-1].hp));
        c.lineTo(x(f.turn),y(f.hp));
      }
      c.setLineDash(i?[13,9]:[]);c.stroke();c.setLineDash([]);
      for(const f of frames){
        if(!f.loss&&f.turn!==t&&f!==frames.at(-1))continue;
        c.beginPath();c.arc(x(f.turn),y(f.hp),f.turn===t?8:5,0,2*Math.PI);
        c.fillStyle=colour;c.fill();
      }
    }
    c.fillStyle='#fff';c.fillRect(x(t)-1,0,3,h);
  }
  function describe(diff){
    if(!diff)return 'No difference';
    const field={at:'Tile',hp:'HP',mask:'Relays',ammo:'Ammo',triggers:'Zones',lock:'Target'};
    const value=x=>x==null?'—':Array.isArray(x)?x.join(','):x;
    return (diff.unit?'#'+diff.unit+' · ':'')+(field[diff.key]||diff.key)+' '+value(diff.left)+' / '+value(diff.right);
  }
  function insight(scenes,{pair,command}){
    const [a,b]=scenes.map(s=>s.frame);
    if(scenes.some(s=>s.held)){
      const side=scenes[0].held?'Original':'Trial';
      const shorter=Math.min(a.turn,b.turn);
      const shared=command.turn===shorter+1?'Same commands through T'+shorter+'. ':'';
      return shared+side+' holds its final frame at T'+shorter+'.';
    }
    if(!a.turn)return 'Spawn · Compare starting positions and drone HP before either agent acts.';
    const parts=[a.action===b.action?'Both agents · '+action(a.action):action(a.action)+' vs '+action(b.action)];
    for(const [i,f] of [a,b].entries()){
      const prev=pair[i].frames[f.turn-1];
      const changes=f.events.filter(event=>event.startsWith('Ambush')||event==='Heavy dodged');
      if(f.action.length===2)changes.unshift(f.events[0]);
      if(f.mask!==prev.mask)changes.unshift('Relay online · +'+f.healed+' HP');
      for(const h of f.hits){
        let start=f.turn;
        while(start&&pair[i].frames[start-1].drones.some(d=>d.unit===h.unit&&d.charge))start--;
        changes.push('#'+h.unit+' charged at T'+start+' and hit for '+h.damage);
      }
      if(changes.length)parts.push((i?'Trial':'Original')+' · '+changes.join(', ')+
        (f.loss?' ('+prev.hp+' → '+f.hp+' HP)':''));
    }
    return parts.join('   |   ');
  }

  function open(kit,layout,save,name,stage){
    const slider=el('Turn'),picker=el('Seed');
    let report,routeIndex,diff,trace,focus,tiles,challenger=null;
    el('Title').textContent=kit.map.name;
    el('Goal').value='65';
    function show(turn){
      slider.value=turn;
      const t=+slider.value;
      el('Time').textContent='Turn '+t+' / '+slider.max;
      el('Prev').disabled=t===0;el('Next').disabled=t===+slider.max;
      const scenes=diff.seek(t);
      sides.forEach((side,i)=>draw(side,kit.g,trace,diff.pair[i].frames,scenes[i],focus,tiles[i]));
      timeline(diff,t);
      el('Insight').textContent=insight(scenes,diff);
      for(const b of el('Moments').children)b.setAttribute('aria-pressed',b.value===slider.value);
    }
    function jump(t){
      pause();show(t);
    }
    function moment(id,title,t,info){
      const b=el(id),time=document.createElement('b'),detail=document.createElement('span');
      time.textContent=t==null?'—':'T'+t;
      detail.textContent=info;
      b.replaceChildren(title,time,detail);
      b.disabled=t==null;b.value=t??'';
      b.onclick=()=>jump(t);
    }
    function replay(){
      pause();
      diff=Decision.compare(kit,Proving.pair(kit,report,routeIndex,+picker.value));
      const {pair,state,response,command,impact,end}=diff;
      slider.max=end;
      focus=report.edit?.unit||response?.unit||state?.unit;
      tiles=pair.map(r=>response&&r.frames[response.turn].at);
      el('Tile').textContent=response?'First affected · '+[...new Set(tiles.map(point))].join(' / '):'No changed response';
      moment('State','First game state difference',state?.turn,describe(state));
      moment('Response','First response change',response?.turn,describe(response));
      moment('Diff','First player change',impact?.turn,describe(impact));
      const commands=!command?'Same commands':!command.left?'Trial only · '+action(command.right):
        !command.right?'Original only · '+action(command.left):action(command.left)+' / '+action(command.right);
      moment('Command','First command difference',command?.turn,commands);
      moment('Outcome','Final outcome',end,pair.map(({summary:s})=>s.status+' T'+s.turns+' · '+s.hp+' HP').join(' / '));
      show(impact?.turn??response?.turn??command?.turn??0);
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
    sides.forEach((side,i)=>{
      const label=i?'Trial':'Original';
      const slug=()=>name+'-'+label.toLowerCase()+'-'+picker.value;
      el(i?'After':'Before').onclick=()=>save(slug()+'.combat.json',diff.pair[i].file);
      el(side+'Branch').onclick=()=>{
        pause();
        const t=+slider.value;
        Lab.branch(kit,diff.branch(i,t),save,slug()+'-branch-t'+t,label+' branch · T'+t+' · Save run before closing');
      };
      el(side).onclick=e=>{
        pause();
        const canvas=el(side),r=canvas.getBoundingClientRect();
        const x=Math.floor(((e.clientX-r.left)*canvas.width/r.width-box.x)/box.s);
        const y=Math.floor(((e.clientY-r.top)*canvas.height/r.height-box.y)/box.s);
        const visits=diff.pair[i].frames.filter(f=>f.at[0]===x&&f.at[1]===y);
        if(visits.length)show((visits.find(f=>f.turn>+slider.value)||visits[0]).turn);
      };
    });
    el('Timeline').onclick=e=>{
      const c=el('Timeline'),r=c.getBoundingClientRect();
      const fraction=((e.clientX-r.left)*c.width/r.width-14)/(c.width-28);
      jump(Math.round(diff.end*Math.max(0,Math.min(1,fraction))));
    };
    picker.onchange=replay;
    slider.oninput=()=>{pause();show(slider.value);};
    el('Prev').onclick=()=>{pause();show(+slider.value-1);};
    el('Next').onclick=()=>{pause();show(+slider.value+1);};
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
