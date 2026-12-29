// Apache-2.0 · Inspect verified journey prefixes without moving the live player.
const CampaignGraph=(()=>{
  const el=id=>$('wc'+id);
  const network=el('Network'),nodes=el('Nodes'),list=el('JourneyList'),selector=el('Itinerary');
  let world,kit,live,solution,witness,journey,index,site,visit;
  const level=id=>world.levels.find(l=>l.id===id);
  const walk=leg=>leg.walk??leg.actions.replace(/[^NESW]/g,'');
  const moves=n=>n+(n===1?' move':' moves');
  const returning=()=>visit&&journey.legs.slice(0,index).some(l=>l.level===site);
  function tag(name,text){
    const item=document.createElement(name);
    item.textContent=text;
    return item;
  }

  // Arrow endpoints meet the edges of the actual buttons at every viewport size.
  function edges(){
    if(!network.clientWidth)return;
    const svg=el('Edges'),root=svg.getBoundingClientRect(),boxes=new Map();
    svg.replaceChildren();
    for(const button of nodes.children){
      const r=button.getBoundingClientRect();
      boxes.set(button.dataset.level,{x:r.left-root.left+r.width/2,y:r.top-root.top+r.height/2,
        w:r.width/2+3,h:r.height/2+3});
    }
    function shape(type,attributes){
      const element=document.createElementNS('http://www.w3.org/2000/svg',type);
      for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);
      svg.append(element);
    }
    function end(a,b){
      const x=b.x-a.x,y=b.y-a.y,k=Math.min(a.w/Math.abs(x),a.h/Math.abs(y));
      return {x:a.x+x*k,y:a.y+y*k};
    }
    for(const {from,to} of world.links){
      const a=boxes.get(from),b=boxes.get(to);
      const paired=world.links.some(l=>l.from===to&&l.to===from);
      const length=Math.hypot(a.x-b.x,a.y-b.y);
      const bend=paired?Math.min(30,length*.16):0;
      const mid={x:(a.x+b.x)/2+(a.y-b.y)/length*bend,y:(a.y+b.y)/2+(b.x-a.x)/length*bend};
      const start=end(a,mid),stop=end(b,mid),angle=Math.atan2(stop.y-mid.y,stop.x-mid.x);
      const exit=from===site&&visit?.exits.find(e=>e.to===to);
      const fault=witness&&index>=witness.legs.length-2&&from===witness.legs.at(-2)?.level&&to===witness.legs.at(-1).level;
      const colour=fault?'#ff907f':exit?.open?'#67edc9':exit?'#ffbf7e':'#617687';
      shape('path',{d:`M${start.x},${start.y} Q${mid.x},${mid.y} ${stop.x},${stop.y}`,
        fill:'none',stroke:colour,'stroke-width':exit||fault?2.5:1.5,'stroke-dasharray':exit&&!exit.open?'5 4':'none'});
      shape('path',{d:'M0 0 L-10 -5 L-8 0 L-10 5 Z',fill:colour,
        transform:`translate(${stop.x} ${stop.y}) rotate(${angle*180/Math.PI})`});
    }
  }
  new ResizeObserver(edges).observe(network);

  function drawNodes(){
    nodes.replaceChildren();
    const count=world.levels.length;
    const hub=count<=5&&world.links.every(l=>l.from===world.start||l.to===world.start);
    nodes.classList.toggle('dense',!hub&&count>4);
    let branch=0;
    for(const [i,l] of world.levels.entries()){
      const button=tag('button','');
      button.dataset.level=l.id;
      button.append(tag('b',l.map.name),tag('small',l.pass));
      button.title=l.map.name+' · '+l.id+' · '+l.pass;
      const a=2*Math.PI*i/count-Math.PI/2;
      const x=hub?(l.id===world.start?22:78):50+34*Math.cos(a);
      const y=hub?(l.id===world.start?50:100*(branch++ + .5)/(count-1)):50+38*Math.sin(a);
      button.style.left=x+'%';button.style.top=y+'%';
      button.onclick=()=>{
        // Prefer the last visit at or before this point, never borrow future passes.
        let j=journey.legs.findLastIndex((leg,j)=>j<=index&&leg.level===l.id);
        if(j<0)j=journey.legs.findIndex(leg=>leg.level===l.id);
        if(j<0)select(index,l.id);
        else select(j);
        view(true);el('MapTab').focus({preventScroll:true});
      };
      nodes.append(button);
    }
  }
  function drawMap(){
    const canvas=el('VisitMap'),ctx=canvas.getContext('2d'),map=Level.compile(level(site).map);
    const g=Level.world(map),s=Math.min((canvas.width-44)/g.w,(canvas.height-44)/g.h);
    const box={s,x:(canvas.width-g.w*s)/2+6,y:(canvas.height-g.h*s)/2+6};
    const path=visit?walk(journey.legs[index]):'';
    const points=Level.trace(g,path);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // All relays had to be active at the previous exit. Show the entry state.
    if(returning())g.cells=g.cells.replace(/[abAB]/g,'.');
    Art.board(ctx,g,box,points.map(([x,y])=>x+y*g.w));
    Art.overlay(ctx,box,map.survey,null,visit?points.at(-1):null);
    el('DetailName').textContent=map.name;
    el('DetailWalk').textContent=visit?'Visit '+(index+1)+' · '+moves(path.length):'Unvisited map';
  }
  function view(map){
    el('Detail').hidden=!map;network.hidden=map;
    el('NetworkTab').setAttribute('aria-pressed',!map);
    el('MapTab').setAttribute('aria-pressed',map);
    el('Key').textContent=map?(!visit?'This level is outside the selected journey.':
      (returning()?'Return visit · Relays retained · ':'')+'Trail from spawn to the end of this visit'):
      'Select a level to inspect its map. Mint arrows are open. Dashed arrows are locked.';
    if(map)drawMap();else edges();
  }
  function select(i,unvisited){
    index=i;site=unvisited||journey.legs[i].level;
    const legs=journey.legs.slice(0,i+1);
    visit=unvisited?null:witness?witness.visits[i]:kit.review({...journey,legs});
    const count=legs.filter(l=>l.level===site).length;
    el('VisitNo').textContent=visit?'Visit '+(i+1)+' / '+journey.legs.length+' · Level visit '+count:'Not visited';
    el('VisitName').textContent=level(site).map.name;
    const stats=visit?[moves(walk(legs.at(-1)).length),moves(legs.reduce((n,l)=>n+walk(l).length,0))+' total']:[];
    if(visit?.combat)stats.push(visit.combat.hp+' HP','Turn '+visit.combat.turns);
    el('VisitStats').textContent=visit?stats.join(' · '):'Select a journey visit for its inventory.';
    const badges=el('Badges'),doors=el('Departures');
    badges.replaceChildren();doors.replaceChildren();
    for(const pass of visit?.passes||[])badges.append(tag('span',pass));
    if(!badges.childElementCount)badges.textContent=visit?'None earned':'—';
    for(const link of world.links.filter(l=>l.from===site)){
      const exit=visit?.exits.find(e=>e.to===link.to);
      const row=tag('div',''),label=tag('b',level(link.to).map.name);
      const required=link.requires.map(id=>level(id).pass);
      const state=!exit?'Unvisited':exit.open?'Open':exit.missing.length?'Missing '+exit.missing.join(' + '):
        ['lost','limit'].includes(visit.combat?.status)?'Run ended':'Reach E first';
      row.dataset.to=link.to;
      row.append(label,tag('small',required.length?'Requires '+required.join(' + '):'No pass required'));
      const mark=tag('span',state);
      if(exit)mark.className=exit.open?'good':'locked';
      row.append(mark);doors.append(row);
    }
    if(!doors.childElementCount)doors.textContent=site===world.finish?'Final exit':'No departures';
    for(const node of nodes.children){
      const id=node.dataset.level;
      node.setAttribute('aria-pressed',id===site);
      node.classList.toggle('earned',!!visit?.passes.includes(level(id).pass));
    }
    for(const [j,button] of Array.from(list.children).entries())
      button.setAttribute('aria-current',j===index&&visit?'step':'false');
    const selected=list.children[i];
    if(selected.offsetTop<list.scrollTop||selected.offsetTop+selected.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=selected.offsetTop;
    view(network.hidden);
  }
  function itinerary(){
    journey=witness|| (selector.value==='solution'?solution:live);
    list.replaceChildren();
    let total=0;
    journey.legs.forEach((leg,i)=>{
      const length=walk(leg).length;
      total+=length;
      const button=tag('button','');
      button.append(tag('small',String(i+1).padStart(2,'0')+' · '+moves(length)),tag('b',level(leg.level).map.name));
      button.onclick=()=>select(i);
      list.append(button);
    });
    el('JourneyTitle').textContent=selector.selectedOptions[0].textContent;
    el('Distance').textContent=journey.legs.length+(journey.legs.length===1?' visit':' visits')+' · '+moves(total);
    select(selector.value==='solution'?0:journey.legs.length-1);
  }
  function show(source,prepared,recording,problem){
    world=source;kit=prepared;live=recording;witness=problem;
    solution=kit?.review().solution;
    selector.replaceChildren();
    if(live)selector.add(new Option('Current journey','live'));
    if(solution)selector.add(new Option('Shortest journey','solution'));
    const notice=el('Stranded');
    notice.hidden=!witness;notice.replaceChildren();
    if(witness){
      selector.add(new Option('Blocked route','blocked'));
      const {legs,visits,locked,cycle,alternatives}=witness,n=legs.length;
      const name=i=>level(legs[i].level).map.name;
      const location=n>1?name(n-2)+' → '+name(n-1):name(0);
      const reason=locked?(cycle.length?'Closed loop · '+cycle.map(id=>level(id).map.name).join(', '):'Dead end'):
        'First unsafe departure';
      notice.append(tag('b',reason+' · '+location),tag('div','Visit '+n+' · '+visits.at(-1).passes.join(' + ')+
        (locked?' · No route from the start.':' · No route back to a winning path.')));
      if(alternatives.length)notice.append(tag('div','Still winnable via '+alternatives.map(id=>level(id).map.name).join(', ')));
      if(n>1){
        const jump=tag('button','Inspect departure · Visit '+(n-1));
        jump.onclick=()=>{select(n-2);view(false);};
        notice.append(jump);
      }
    }
    selector.disabled=selector.options.length<2;
    network.hidden=false;drawNodes();itinerary();
  }
  selector.onchange=itinerary;
  el('NetworkTab').onclick=()=>view(false);
  el('MapTab').onclick=()=>view(true);
  return {show};
})();
