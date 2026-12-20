// QSOL-IMC · Apache-2.0. Plan with static costs, then measure with live encounters.
const Pathfinder=(()=>{
  const L=typeof module!=='undefined'?require('./engine.js'):Level;
  const C=typeof module!=='undefined'?require('./combat.js'):Combat;
  const firstSeed=101,count=24;

  // Stable Dijkstra. Even a tied cost has a reproducible NESW discovery order.
  function frontier(){
    const heap=[];
    let order=0;
    const earlier=(a,b)=>a.cost<b.cost||(a.cost===b.cost&&a.order<b.order);
    function push(id,cost){
      const v={id,cost,order:order++};
      let i=heap.length;
      while(i){
        const parent=(i-1)>>1;
        if(!earlier(v,heap[parent]))break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=v;
    }
    function pop(){
      const v=heap[0],tail=heap.pop();
      if(heap.length){
        let i=0;
        while(2*i+1<heap.length){
          let j=2*i+1;
          if(j+1<heap.length&&earlier(heap[j+1],heap[j]))j++;
          if(!earlier(heap[j],tail))break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=tail;
      }
      return v;
    }
    return {push,pop};
  }

  // State = position, two relay bits, and optionally a visit bit. Entering
  // the exit always ends play, even if the chosen waypoint is still ahead.
  function solve(g,{via=-1,avoid=-1,first=0,weight=()=>1}={}){
    const n=g.cells.length,size=n*(via<0?4:8);
    if(avoid===g.start)return null;
    const best=new Int32Array(size).fill(0x7fffffff),prev=new Int32Array(size),dirs=new Uint8Array(size);
    const q=frontier(),start=g.start+(via===g.start?4*n:0);
    best[start]=0;q.push(start,0);
    for(let item;(item=q.pop());){
      const {id,cost}=item;
      if(cost!==best[id])continue;
      const pos=id%n,flags=Math.floor(id/n);
      if(pos===g.exit){
        if(via>=0&&!(flags&4))continue;
        const route=[];
        for(let k=id;k!==start;k=prev[k])route.push(L.compass[dirs[k]]);
        return route.reverse().join('');
      }
      for(let d=0;d<4;d++){
        const next=L.move(g,pos,flags&3,d);
        if(!next||next.pos===avoid||(first&&next.mask&&!(next.mask&first)))continue;
        const state=next.mask|((flags&4)||next.pos===via?4:0);
        const k=next.pos+n*state,total=cost+weight(next.pos,next.mask);
        if(total>=best[k])continue;
        best[k]=total;prev[k]=id;dirs[k]=d;q.push(k,total);
      }
    }
    return null;
  }
  function fail(code,message){throw Object.assign(Error(message),{issue:{code,message}});}
  function pin(g,mode,at){
    if(!['via','avoid'].includes(mode)||!Array.isArray(at)||at.length!==2||
      !Number.isInteger(at[0])||!Number.isInteger(at[1])||at[0]<0||at[0]>=g.w||at[1]<0||at[1]>=g.h)
      fail('TILE','Choose Via or Avoid and a tile inside the map.');
    const pos=at[0]+g.w*at[1];
    if('#~'.includes(g.cells[pos]))fail('TILE','Choose a walkable tile.');
    const route=solve(g,{[mode]:pos});
    if(!route)fail('NO_ROUTE','No complete route '+(mode==='via'?'through ':'avoiding ')+at.join(', ')+'.');
    return route;
  }
  function candidates(kit,layout,mark=null){
    kit.validate(layout);
    const {g,route}=kit,index=([x,y])=>x+y*g.w;
    const paths=[];
    function add(label,plan){
      if(!plan||paths.some(r=>r.route===plan))return;
      paths.push({label,route:plan});
    }
    add('Shortest',route);
    const trace=L.trace(g,route).map(index);
    if(g.need===3){
      const first=L.bit(g.cells[trace.find(p=>L.bit(g.cells[p]))]);
      add('Reverse relays',solve(g,{first:3^first}));
    }
    const awake=layout.zones.map(()=>0),scores=new Map();
    add('Low exposure',solve(g,{weight:(pos,mask)=>{
      const id=pos+mask*g.cells.length;
      if(!scores.has(id))scores.set(id,kit.sample(layout,[pos%g.w,Math.floor(pos/g.w)],0,mask,awake).score);
      return 10+scores.get(id);
    }}));
    const used=new Set(trace);
    add('Outer route',solve(g,{weight:p=>used.has(p)?6:1}));
    if(mark){
      const plan=pin(g,mark.mode,mark.at);
      add(mark.mode==='via'?'Via tile':'Avoid tile',plan);
      paths.find(r=>r.route===plan).marked=true;
    }
    return paths;
  }
  function* compare(kit,layout,settings=C.defaults,mark=null){
    const routes=candidates(kit,layout,mark);
    const baseline=[];
    for(const row of routes){
      const trial={...kit,route:row.route},review=kit.analyse(layout,row.route);
      const styles=[0,0,0],outcomes=[];
      let wins=0,hp=0,shots=0,timeouts=0,gained=0,lost=0;
      for(let i=0;i<count;i++){
        if(i%4===0)yield;
        const seed=firstSeed+i,{p}=C.simulate(trial,layout,settings,seed);
        outcomes.push(p.status);
        const clear=p.status==='won';
        if(row===routes[0])baseline.push(clear);
        if(clear){wins++;styles[seed%3]++;}
        if(clear&&!baseline[i])gained++;
        if(!clear&&baseline[i])lost++;
        if(p.status==='limit')timeouts++;
        hp+=p.hp;shots+=p.spent;
      }
      const order=[];
      for(const step of review.steps){
        const t=kit.g.cells[step.at[0]+step.at[1]*kit.g.w];
        if(L.bit(t)&&!order.includes(t))order.push(t);
      }
      Object.assign(row,{steps:row.route.length,order,exposed:review.exposed,mean:review.mean,
        wins,gained,lost,timeouts,outcomes,hp:Math.round(hp/count),shots:Math.round(shots/count),
        clears:{cautious:styles[0],balanced:styles[1],rushing:styles[2]}});
    }
    return {format:'le-paths/1',base:kit.base,layout,settings,firstSeed,count,mark,routes};
  }
  function analyse(...args){
    const job=compare(...args);
    let part;
    do{part=job.next();}while(!part.done);
    return part.value;
  }
  function walk(kit,row){
    return {format:'le-run/1',base:kit.base,origin:'auto',plan:kit.route,route:row.route};
  }
  return {pin,candidates,compare,analyse,walk};
})();
if(typeof module!=='undefined')module.exports=Pathfinder;
