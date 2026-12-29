// QSOL-IMC · Apache-2.0. Evolve encounter layouts on a frozen set of legal walks.
const Evolution=(()=>{
  const cjs=typeof module!=='undefined';
  const L=cjs?require('./engine.js'):Level;
  const C=cjs?require('./combat.js'):Combat;
  const P=cjs?require('./pathfinder.js'):Pathfinder;
  const G=cjs?require('./proving.js'):Proving;
  const A=cjs?require('./architect.js'):Architect;
  const width=8,keep=5;
  const keys=['difficultyGap','paceGap','diversity'];
  const percent=(a,b)=>b?Math.round(10000*a/b):0;
  function dominates(a,b){
    return a.difficultyGap<=b.difficultyGap&&a.paceGap<=b.paceGap&&a.diversity>=b.diversity&&
      keys.some(k=>a[k]!==b[k]);
  }
  // Tile sets ignore wait time and revisits. Compute distance once for all candidates.
  function pairs(g,paths){
    const tiles=paths.map(p=>new Set(L.trace(g,p.route).map(([x,y])=>y*g.w+x)));
    const list=[];
    for(let i=0;i<tiles.length;i++)for(let j=0;j<i;j++){
      const union=new Set([...tiles[i],...tiles[j]]).size;
      const common=tiles[i].size+tiles[j].size-union;
      list.push({i,j,distance:percent(union-common,union)});
    }
    return list;
  }
  function* measure(ctx,layout,cohort){
    const {kit,paths,distances,target,pace}=ctx,{first,count}=cohort;
    let wins=0,timeouts=0,difficultyGap=0,turns=0,holds=0;
    const rows=[];
    for(const path of paths){
      const trial={...kit,route:path.route},outcomes=[];
      let clears=0,ticks=0,stationary=0;
      for(let i=0;i<count;i++){
        const {p}=C.simulate(trial,layout,C.defaults,(first+i)>>>0);
        outcomes.push(p.status);
        if(p.status==='won')clears++;
        if(p.status==='limit')timeouts++;
        ticks+=p.turn;
        stationary+=p.turn-p.log.replace(/[^NESW]/g,'').length;
        if(i%3===2)yield 3;
      }
      difficultyGap=Math.max(difficultyGap,percent(Math.abs(100*clears-target*count),100*count));
      rows.push({wins:clears,turns:ticks,holds:stationary,outcomes});
      wins+=clears;turns+=ticks;holds+=stationary;
    }
    let shared=0;
    for(const {i,j,distance} of distances)for(let s=0;s<count;s++){
      if(rows[i].outcomes[s]==='won'&&rows[j].outcomes[s]==='won')shared+=distance;
    }
    const diversity=distances.length?Math.round(shared/(count*distances.length)):0;
    const stationary=percent(holds,turns);
    return {rows,wins,timeouts,stationary,difficultyGap,paceGap:Math.abs(stationary-pace*100),diversity};
  }
  // Select distinct non-dominated scores. Preserve each objective's best
  // solution, then fill the remaining slots by distance to the closest elite.
  function select(pool){
    const front=[];
    for(const item of pool){
      const a=item.training;
      if(a.timeouts||pool.some(b=>!b.training.timeouts&&dominates(b.training,a)))continue;
      if(!front.some(b=>keys.every(k=>b.training[k]===a[k])))front.push(item);
    }
    if(front.length<=keep)return front;
    const picks=new Set();
    for(const k of keys){
      const sign=k==='diversity'?-1:1;
      picks.add(front.reduce((a,b)=>sign*a.training[k]<=sign*b.training[k]?a:b));
    }
    while(picks.size<keep){
      let best,largest=-1;
      for(const a of front)if(!picks.has(a)){
        const nearest=Math.min(...[...picks].map(b=>
          keys.reduce((sum,k)=>sum+Math.abs(a.training[k]-b.training[k]),0)));
        if(nearest>largest){best=a;largest=nearest;}
      }
      picks.add(best);
    }
    return [...picks].sort((a,b)=>a.id-b.id);
  }
  function* search(kit,layout,{target=65,pace=25,generations=3,seed=42}={}){
    const survey=L.check(kit.map);
    if(!survey.ok)throw Object.assign(Error('Resolve the survey before evolving.'),{report:survey,issue:survey.issues[0]});
    kit.validate(layout);
    const paths=P.candidates(kit,layout),distances=pairs(kit.g,paths);
    const ctx={kit,paths,distances,target,pace};
    const training={first:seed,count:6},validation={first:(seed+10000)>>>0,count:24};
    let state=seed;
    const pick=n=>Math.floor((state=(Math.imul(state,1664525)+1013904223)>>>0)*n/4294967296);
    const seen=new Set([A.canonical(layout)]),history=[];
    const original={id:0,generation:0,layout,edits:[],training:yield* measure(ctx,layout,training)};
    let parents=[original];
    const pool=[original];
    for(let generation=1;generation<=generations;generation++){
      // Sample without replacement, cycling parents so one large neighbourhood
      // cannot exhaust a generation. Only training data influences this loop.
      const sources=parents.map(parent=>({parent,options:G.candidates(kit,parent.layout)}));
      const children=[];
      while(sources.length&&children.length<width){
        const source=sources.shift(),{parent,options}=source;
        while(options.length){
          const [child]=options.splice(pick(options.length),1);
          const key=A.canonical(child.layout);
          if(seen.has(key))continue;
          seen.add(key);
          const item={id:pool.length,generation,layout:child.layout,edits:[...parent.edits,child.edit],
            training:yield* measure(ctx,child.layout,training)};
          children.push(item);pool.push(item);break;
        }
        if(options.length)sources.push(source);
      }
      if(!children.length)break;
      const elite=select(pool);
      history.push({generation,children:children.map(c=>c.id),elite:elite.map(c=>c.id)});
      parents=elite.length?elite:children;
    }
    // Freeze the shortlist before looking at any held-out outcome. Always
    // measure the initial draft, even when dominated during training.
    const finalists=[original,...select(pool).filter(p=>p!==original)];
    for(const item of finalists)item.validation=yield* measure(ctx,item.layout,validation);
    for(const item of finalists){
      item.dominatedBy=finalists.filter(other=>!other.validation.timeouts&&
        dominates(other.validation,item.validation)).map(other=>other.id);
      item.frontier=!item.validation.timeouts&&!item.dominatedBy.length;
    }
    return {format:'le-evolution/1',base:kit.base,settings:{...C.defaults},target,pace,seed,generations,
      training,validation,paths,distances,history,evaluated:pool.length,
      simulations:paths.length*(pool.length*training.count+finalists.length*validation.count),finalists};
  }
  function finish(work){
    let step;
    do{step=work.next();}while(!step.done);
    return step.value;
  }
  // Score one fixed layout from fresh starts, without creating any mutations.
  function benchmark(kit,layout,cohort,target,pace=25){
    const paths=P.candidates(kit,layout),distances=pairs(kit.g,paths);
    const metrics=finish(measure({kit,paths,distances,target,pace},layout,cohort));
    return {paths,pace,...metrics};
  }
  function analyse(...args){return finish(search(...args));}
  return {search,analyse,benchmark};
})();
if(typeof module!=='undefined')module.exports=Evolution;
