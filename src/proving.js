// QSOL-IMC · Apache-2.0. Compare layouts on the same walks and agent seeds.
const Proving=(()=>{
  const C=typeof module!=='undefined'?require('./combat.js'):Combat;
  const P=typeof module!=='undefined'?require('./pathfinder.js'):Pathfinder;
  const L=typeof module!=='undefined'?require('./engine.js'):Level;
  const training={first:1,count:12},validation={first:201,count:24};
  function check(ok,code,message){
    if(!ok)throw Object.assign(Error(message),{issue:{code,message}});
  }
  function exposed(kit,layout){
    const {start,w}=kit.g;
    return kit.sample(layout,[start%w,Math.floor(start/w)],0,0).seen;
  }
  // Preserve unit identity, zone references, track length and the map. Don't
  // introduce a new watcher at spawn, even if another unit already sees it.
  function candidates(kit,layout){
    kit.validate(layout);
    const watching=exposed(kit,layout);
    const list=[];
    layout.units.forEach((unit,i)=>{
      function offer(changes,description){
        const units=layout.units.slice();
        units[i]={...unit,...changes};
        const next={...layout,units};
        try{kit.validate(next);}catch(e){if(e.issue)return;throw e;}
        if(exposed(kit,next).some(id=>!watching.includes(id)))return;
        list.push({layout:next,edit:{unit:i+1,description}});
      }
      L.directions.forEach(([dx,dy],d)=>{
        offer({path:unit.path.map(([x,y])=>[x+dx,y+dy])},'Shift one tile '+['north','east','south','west'][d]);
      });
      if(unit.path.length>1)offer({path:unit.path.slice().reverse()},'Reverse patrol');
      for(const kind of Object.keys(C.types))if(kind!==unit.kind)
        offer({kind},unit.kind+' → '+kind);
    });
    return list;
  }
  // Use integral errors in percentage points times cohort size. Never rank
  // rounded percentages. The worst route has priority, then the sum of errors.
  function score(wins,goal,count){
    const errors=wins.map(n=>Math.abs(n*100-count*goal));
    return {worst:Math.max(...errors),total:errors.reduce((a,b)=>a+b,0)};
  }
  function better(a,b){
    return a.worst<b.worst||a.worst===b.worst&&a.total<b.total;
  }
  function* trial(kit,layout,paths,cohort,goal){
    let timeouts=0;
    const rows=[];
    for(const path of paths){
      const context={...kit,route:path.route},outcomes=[];
      let wins=0;
      for(let j=0;j<cohort.count;j++){
        const {p}=C.simulate(context,layout,C.defaults,cohort.first+j);
        if(p.status==='limit')timeouts++;
        if(p.status==='won')wins++;
        outcomes.push(p.status);
        if(j%4===3)yield 4;
      }
      rows.push({wins,outcomes});
    }
    return {rows,timeouts,...score(rows.map(r=>r.wins),goal,cohort.count)};
  }
  function* compare(kit,layout,goal=65,challenger=null){
    check([35,65,90].includes(goal),'GOAL','Choose 35, 65 or 90 percent.');
    kit.validate(layout);
    const paths=P.candidates(kit,layout);
    const originalCount=paths.length;
    let proposed=layout,edit=null,search=null;
    if(challenger!==null){
      proposed=kit.validate(challenger);
    }else{
      const choices=candidates(kit,layout);
      const baseline=yield* trial(kit,layout,paths,training,goal);
      let best=baseline;
      for(const item of choices){
        const outcome=yield* trial(kit,item.layout,paths,training,goal);
        if(!outcome.timeouts&&better(outcome,best)){
          best=outcome;proposed=item.layout;edit=item.edit;
        }
      }
      search={...training,candidates:choices.length,routes:originalCount,
        before:baseline.rows.map(r=>r.wins),after:best.rows.map(r=>r.wins)};
    }
    // A moved patrol can change the low-exposure walk. Test it on both
    // layouts too, without feeding the validation results back into search.
    for(const row of P.candidates(kit,proposed)){
      if(!paths.some(p=>row.route===p.route))paths.push({...row,label:'New '+row.label.toLowerCase()});
    }
    const before=yield* trial(kit,layout,paths,validation,goal);
    const after=yield* trial(kit,proposed,paths,validation,goal);
    const routes=paths.map(({label,route},i)=>{
      const a=before.rows[i],b=after.rows[i];
      let gained=0,lost=0;
      a.outcomes.forEach((result,j)=>{
        if(result==='won'&&b.outcomes[j]!=='won')lost++;
        if(result!=='won'&&b.outcomes[j]==='won')gained++;
      });
      return {label,route,before:a,after:b,gained,lost};
    });
    const initial=exposed(kit,layout),newWatchers=exposed(kit,proposed).filter(id=>!initial.includes(id));
    const summary=({worst,total,timeouts})=>({worst,total,timeouts});
    let reason='';
    if(search&&!edit)reason='No single edit improved the search score.';
    else if(newWatchers.length)reason='New spawn exposure from drone '+newWatchers.join(', ')+'.';
    else if(before.timeouts||after.timeouts)reason='A validation run reached the turn limit.';
    else if(!better(after,before)||after.total>before.total)
      reason='The validation runs did not confirm a closer fit across routes.';
    const simulations=(search?(search.candidates+1)*search.routes*search.count:0)+2*paths.length*validation.count;
    return {format:'le-proving/1',base:kit.base,goal,settings:{...C.defaults},layout,proposed,edit,search,
      validation:{...validation,before:summary(before),after:summary(after),routes},
      simulations,newWatchers,improved:!reason,reason};
  }
  function analyse(...args){
    const work=compare(...args);
    let part;
    do{part=work.next();}while(!part.done);
    return part.value;
  }
  // Called only with a freshly computed report. Reports are never imported.
  function pair(kit,report,index,seed){
    const {routes,first,count}=report.validation;
    check(Number.isInteger(index)&&index>=0&&index<routes.length,'ROUTE','Select a comparison route.');
    check(Number.isInteger(seed)&&seed>=first&&seed<first+count,'SEED','Select a validation seed.');
    const context={...kit,route:routes[index].route};
    return [report.layout,report.proposed].map(layout=>C.simulate(context,layout,report.settings,seed).save());
  }
  return {candidates,compare,analyse,pair};
})();
if(typeof module!=='undefined')module.exports=Proving;
