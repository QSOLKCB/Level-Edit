// QSOL-IMC · Apache-2.0. Recorded routes contain accepted cardinal moves only.
const Playtester=(()=>{
  const engine=typeof module!=='undefined'?require('./engine.js'):Level;
  const architect=typeof module!=='undefined'?require('./architect.js'):Architect;
  const limit=16384;
  function expect(ok,code,message,extra={}){
    if(!ok)throw Object.assign(new Error(message),{issue:{code,message,...extra}});
  }
  function walk(g,route,path){
    expect(typeof route==='string'&&route.length<=limit&&!/[^NESW]/.test(route),
      'DIRECTIONS','Use up to '+limit+' NESW moves in '+path+'.',{path});
    let p={pos:g.start,mask:0};
    const states=[p];
    for(let i=0;i<route.length;i++){
      const step=i+1;
      expect(p.pos!==g.exit,'AFTER_EXIT',path+' continues after the exit at step '+step+'.',{path,step});
      const d=engine.compass.indexOf(route[i]),next=engine.move(g,p.pos,p.mask,d);
      if(!next){
        const [dx,dy]=engine.directions[d],x=p.pos%g.w+dx,y=Math.floor(p.pos/g.w)+dy;
        expect(false,'BLOCKED',path+' step '+step+' is blocked at ('+x+', '+y+').',{path,step,x,y});
      }
      states.push(next);
      p=next;
    }
    return states;
  }
  // Match monotonically. A coordinate visited with a different relay mask
  // cannot be a rejoin. Repeated reference states use the earliest match.
  function segments(plan,actual,key){
    const upcoming=new Map();
    for(let i=plan.length-1;i>=0;i--){
      const k=key(plan[i]);
      if(!upcoming.has(k))upcoming.set(k,[]);
      upcoming.get(k).push(i);
    }
    let anchor=0,depart=0;
    const parts=[];
    for(let i=1;i<actual.length;i++){
      const k=key(actual[i]),indices=upcoming.get(k);
      if(!indices)continue;
      while(indices.length&&indices.at(-1)<anchor)indices.pop();
      if(!indices.length)continue;
      const match=indices.at(-1);
      const delta=(i-depart)-(match-anchor);
      if(i-depart!==1||match-anchor!==1){
        parts.push({kind:delta<0?'shortcut':delta>0?'detour':'alternative',
          from:depart,to:i,planFrom:anchor,planTo:match,delta});
      }
      anchor=match;depart=i;
    }
    if(depart<actual.length-1)parts.push({kind:'off-route',from:depart,to:actual.length-1,planFrom:anchor,planTo:null,delta:null});
    return parts;
  }
  async function review(source,run){
    const map=engine.compile(source),g=engine.world(map),report=engine.check(map);
    expect(report.route,'NO_ROUTE','This map has no playable route.');
    expect(run?.format==='le-run/1'&&Object.keys(run).sort().join(' ')==='base format origin plan route'&&
      ['manual','auto','mixed','example'].includes(run.origin),'RUN','Expected an le-run/1 recording.');
    expect(run.base===await architect.revision(map),'STALE_RUN','This run belongs to a different map revision.');
    const plan=walk(g,run.plan,'plan'),actual=walk(g,run.route,'route');
    expect(plan.at(-1).pos===g.exit,'PLAN','The intended route must finish at the exit.');
    const complete=actual.at(-1).pos===g.exit,steps=actual.length-1;
    const key=p=>p.pos+p.mask*g.cells.length;
    const point=pos=>[pos%g.w,Math.floor(pos/g.w)];
    const changes=segments(plan,actual,key);
    const visits=new Set(),events=[];
    function event(kind,step,detail={}){
      events.push({kind,step,at:point(actual[step].pos),...detail});
    }
    let reversals=0;
    for(let i=0;i<actual.length;i++){
      const {pos,mask}=actual[i];
      visits.add(pos);
      if(i>=2&&actual[i-2].pos===pos){
        reversals++;
        event('backtrack',i,{turn:point(actual[i-1].pos),gainedRelay:actual[i-2].mask!==mask});
      }
      if(i&&mask!==actual[i-1].mask)event('relay',i,{tile:g.cells[pos]});
      if('AB'.includes(g.cells[pos]))event('gate',i,{tile:g.cells[pos]});
    }
    for(const c of changes)event(c.kind,c.from+1,{...c,start:point(actual[c.from].pos),end:point(actual[c.to].pos)});
    const skipped=complete?(map.survey?.checkpoints||[]).filter(([x,y])=>!visits.has(x+y*g.w)):[];
    for(const tile of skipped)event('bypass',steps,{tile});
    const minimum=map.survey?.minSteps||0;
    if(complete&&steps<minimum)event('too-short',steps,{minimum});
    event(complete?'exit':'pause',steps);
    events.sort((a,b)=>a.step-b.step);
    return {format:'le-review/1',name:map.name,base:run.base,origin:run.origin,complete,
      steps,planned:plan.length-1,shortest:report.steps,delta:complete?steps-run.plan.length:null,
      firstDivergence:changes.length?changes[0].from+1:null,reversals,uniqueTiles:visits.size,
      shortcuts:changes.filter(c=>c.kind==='shortcut').length,skipped,events};
  }
  return {review,limit};
})();
if(typeof module!=='undefined')module.exports=Playtester;
