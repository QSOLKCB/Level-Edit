// QSOL-IMC · Apache-2.0. All changes remain provisional until explicitly staged.
const EvolutionUI=(()=>{
  const panel=document.getElementById('evolution'),el=id=>document.getElementById('ev'+id);
  const pct=n=>(n/100).toFixed(1)+'%';
  let token=0;
  function draw(g,route,item){
    const canvas=el('Map'),c=canvas.getContext('2d');
    const s=Math.min((canvas.width-60)/g.w,(canvas.height-60)/g.h);
    const x=(canvas.width-s*g.w)/2,y=(canvas.height-s*g.h)/2;
    c.clearRect(0,0,canvas.width,canvas.height);
    Art.board(c,g,{x,y,s},Level.trace(g,route).map(([u,v])=>u+v*g.w));
    c.save();c.translate(x+s/2,y+s/2);c.scale(s,s);
    item.layout.units.forEach(({path},i)=>{
      const [u,v]=path[0];
      c.fillStyle=c.strokeStyle=item.edits.some(e=>e.unit===i+1)?'#ffb15a':'#c9eaff';
      c.beginPath();c.lineWidth=.14;
      for(const point of path)c.lineTo(...point);
      c.stroke();c.beginPath();c.arc(u,v,.49,0,Math.PI*2);c.fill();
      c.strokeStyle='#10222b';c.lineWidth=.08;c.stroke();
      c.fillStyle='#10222b';c.font='bold .58px monospace';c.textAlign='center';c.textBaseline='middle';
      c.fillText(i+1,u,v+.025);
    });
    c.restore();
  }
  function show(kit,report,download,name,stage){
    const {finalists,paths,validation,simulations,evaluated}=report;
    const before=finalists[0].validation.rows;
    const list=el('List'),routes=el('Routes');
    list.replaceChildren();routes.replaceChildren();
    let item,route=0;
    function choose(i){
      route=i;
      [...routes.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
      el('Route').textContent=paths[i].label+' · '+paths[i].route.length+' steps';
      draw(kit.g,paths[i].route,item);
      const a=before[i].outcomes,b=item.validation.rows[i].outcomes;
      const agent=el('Agent');
      agent.replaceChildren(...a.map((outcome,j)=>{
        const seed=(validation.first+j)>>>0;
        return new Option(seed+' · '+outcome+' → '+b[j],String(seed));
      }));
      agent.selectedIndex=Math.max(0,a.findIndex((outcome,j)=>outcome!==b[j]));
      el('After').disabled=!item.id;
    }
    function select(row,button){
      item=row;
      for(const b of list.children)b.setAttribute('aria-pressed',b===button);
      const v=row.validation;
      el('Metrics').textContent=v.wins+' / '+paths.length*validation.count+' clears · '+pct(v.stationary)+
        ' stationary turns · '+v.timeouts+' timeouts. '+(row.frontier?'On the frontier.':
        v.timeouts?'Time limit reached.':'Outperformed by '+row.dominatedBy.map(n=>n?'#'+n:'the draft').join(', ')+'.');
      el('Changes').textContent=row.id?'#'+row.id+' · Generation '+row.generation+' · '+
        row.edits.map(e=>'Drone '+e.unit+' · '+e.description).join('   /   '):
        'Original Director draft · Map geometry and survey rules stay fixed.';
      el('Stage').disabled=!row.id||!!v.timeouts;
      [...routes.children].forEach((b,i)=>{
        b.lastChild.textContent=before[i].wins+' → '+v.rows[i].wins+' / '+validation.count;
      });
      choose(route);
    }
    paths.forEach((path,i)=>{
      const b=document.createElement('button');
      b.append(path.label,document.createElement('span'));b.onclick=()=>choose(i);routes.append(b);
    });
    for(const row of finalists){
      const b=document.createElement('button'),label=document.createElement('span');
      b.className='evRow';b.dataset.id=row.id;
      label.textContent=(row.frontier?'◆ ':'')+(row.id?'#'+row.id:'Draft');
      label.dataset.front=row.frontier;b.append(label);
      for(const k of ['difficultyGap','paceGap','diversity']){
        const cell=document.createElement('span');
        cell.textContent=k==='diversity'?pct(row.validation[k]):(row.validation[k]/100).toFixed(1)+' pp';
        cell.style.setProperty('--score',row.validation[k]/100+'%');
        b.append(cell);
      }
      b.onclick=()=>select(row,b);list.append(b);
    }
    el('Status').textContent=evaluated+' layouts · '+simulations+' simulations · '+validation.count+
      ' held-out seeds per route · Clears show draft → selection';
    el('Output').hidden=false;
    function recording(row){
      const context={...kit,route:paths[route].route},seed=+el('Agent').value;
      const fight=Combat.simulate(context,row.layout,report.settings,seed);
      download(name+'-'+row.id+'-route'+route+'-'+seed+'.combat.json',fight.save());
    }
    el('Before').onclick=()=>recording(finalists[0]);
    el('After').onclick=()=>recording(item);
    el('Report').onclick=()=>download(name+'.evolution.json',report,true);
    el('Save').onclick=()=>download(name+'-'+item.id+'.director.json',item.layout);
    el('Stage').onclick=()=>{
      if(!item.id||item.validation.timeouts)return;
      stage(item.layout,-1);panel.close();
    };
    const first=finalists.findIndex(r=>r.id&&r.frontier);
    list.children[first<0?0:first].click();
  }
  function open(kit,layout,download,name,stage){
    const form=el('Controls');
    el('Title').textContent=kit.map.name+' · Layout trade-offs';
    function reset(message){
      token++;el('Output').hidden=true;el('Stop').disabled=true;
      el('Status').textContent=message;
    }
    form.oninput=()=>reset('Choose Evolve to test the new settings.');
    el('Stop').onclick=()=>reset('Cancelled · The Director draft is unchanged.');
    panel.onclose=()=>{if(!panel.open)token++;};
    function start(){
      reset('Searching for encounter layouts…');
      const id=token;
      el('Stop').disabled=false;
      const work=Evolution.search(kit,layout,{pace:+el('Pace').value,target:+el('Target').value,
        seed:+el('Seed').value,generations:+el('Generations').value});
      let runs=0;
      function advance(){
        if(id!==token||!panel.open)return;
        try{
          const end=performance.now()+12;
          do{
            const step=work.next();
            if(step.done){
              el('Stop').disabled=true;
              show(kit,step.value,download,name,stage);
              return;
            }
            runs+=step.value;
          }while(performance.now()<end);
          el('Status').textContent='Testing layouts · '+runs+' simulations complete';
          requestAnimationFrame(advance);
        }catch(e){reset(e.issue?.message||e.message);}
      }
      requestAnimationFrame(advance);
    }
    form.onsubmit=e=>{e.preventDefault();start();};
    panel.showModal();panel.scrollTop=0;
    if(form.checkValidity())start();
    else reset('Check the highlighted settings before starting.');
  }
  return {open};
})();
