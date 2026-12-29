// Apache-2.0 · Campaigns connect ordinary checked maps at their exits.
const WorldBuilder=(()=>{
  const node=typeof module!=='undefined';
  const L=node?require('./engine.js'):Level;
  const A=node?require('./architect.js'):Architect;
  const D=node?require('./director.js'):Director;
  const C=node?require('./combat.js'):Combat;
  const bytes=value=>new TextEncoder().encode(value);
  function check(ok,code,message,path){
    if(!ok)throw Object.assign(Error(message),{issue:{code,message,...(path?{path}:{})}});
  }
  function shape(value,keys,path){
    check(value&&typeof value==='object'&&!Array.isArray(value)&&
      Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)),
      'WORLD_FIELDS','Expected '+keys.join(', ')+'.',path);
  }
  function list(value,min,max,path){
    check(Array.isArray(value)&&value.length>=min&&value.length<=max,'WORLD_LIST',
      'Expected '+min+'–'+max+' entries.',path);
  }
  const title=(s,n)=>typeof s==='string'&&s.length<=n&&s.trim()&&!/[\x00-\x1f]/.test(s);
  const has=(mask,i)=>Boolean(mask&(1<<i));

  function inventory(levels,links,at,earned,atExit){
    const passes=levels.filter((_,i)=>earned(i)).map(l=>l.pass);
    const exits=links.filter(l=>l.from===at).map(l=>{
      const missing=l.requires.filter(i=>!earned(i)).map(i=>levels[i].pass);
      return {to:levels[l.to].id,missing,open:atExit&&!missing.length};
    });
    return {passes,exits};
  }

  // A closed cycle can strand a player even when every exit has a legal link.
  // A terminal component cannot gain a pass, since passes are never lost.
  function closedCycle(start){
    const forward=new Set([start]),back=new Set([start]);
    for(const s of forward)for(const {next} of s.edges){
      if(next.mask!==start.mask)return null;
      forward.add(next);
    }
    for(const s of back)for(const {state} of s.parents)if(forward.has(state))back.add(state);
    return back.size===forward.size?[...forward]:null;
  }

  function stranded(levels,links,queue,pending){
    const first=queue[0],locked=pending.has(first);
    // The queue is breadth first. In a winnable world the first losing
    // state has a winning parent. When even spawn loses, show a concrete
    // dead end or entry to a closed cycle, without blaming a player choice.
    let target=pending.values().next().value,cycle;
    if(locked){
      target=queue.find(s=>!s.edges.length);
      if(!target)for(const s of queue){
        cycle=closedCycle(s);
        if(cycle){target=s;break;}
      }
    }
    const path=[];
    for(let s=target;;s=s.parents[0].state){
      path.push(s);
      if(s===first)break;
    }
    path.reverse();
    const legs=path.map(({i},j)=>({level:levels[i].id,
      walk:j&&has(path[j-1].mask,i)?levels[i].again:levels[i].first}));
    const visits=path.map(s=>inventory(levels,links,s.i,i=>has(s.mask,i),true));
    const code=locked?'WORLD_LOCKED':'WORLD_TRAP';
    const badges=levels.filter((_,i)=>has(target.mask,i)).map(l=>l.id);
    const message=locked?'No route to the final exit. Check pass requirements.':
      'No way to finish from '+levels[target.i].id+' after clearing '+badges.join(', ')+'.';
    // Keep the versioned issue unchanged. The editor consumes the trace separately.
    const alternatives=locked?[]:path.at(-2).edges.filter(e=>!pending.has(e.next)).map(e=>levels[e.next.i].id);
    const witness={locked,legs,visits,alternatives,cycle:cycle?.map(s=>levels[s.i].id)||[]};
    throw Object.assign(Error(message),{issue:{code,message},witness});
  }

  // Every departure is from E with all local relays active. Thus a frontier
  // state only needs the current level and the set of earned passes.
  function graph(levels,links,start,finish){
    const nodes=new Map(),queue=[],used=new Set();
    function visit(i,mask){
      mask|=1<<i;
      const key=mask*levels.length+i;
      if(!nodes.has(key)){
        const state={i,mask,edges:[],parents:[],cost:i===finish?0:Infinity};
        nodes.set(key,state);queue.push(state);
      }
      return nodes.get(key);
    }
    const first=visit(start,0);
    for(const state of queue){
      for(const link of links){
        if(link.from!==state.i||!link.requires.every(i=>has(state.mask,i)))continue;
        const next=visit(link.to,state.mask);
        const walk=has(state.mask,link.to)?levels[link.to].again:levels[link.to].first;
        state.edges.push({next,walk});
        next.parents.push({state,length:walk.length});
        used.add(link);
      }
    }
    // Reverse shortest paths from all finish states. Positive lengths ensure
    // the optimal continuation always decreases cost, including on a cycle.
    const pending=new Set(queue);
    while(pending.size){
      let best;
      for(const s of pending)if(!best||s.cost<best.cost)best=s;
      if(!Number.isFinite(best.cost))break;
      pending.delete(best);
      for(const {state,length} of best.parents)state.cost=Math.min(state.cost,length+best.cost);
    }
    if(pending.size)stranded(levels,links,queue,pending);
    levels.forEach((l,i)=>check(queue.some(s=>s.i===i),'WORLD_UNREACHABLE','Cannot reach '+l.id+'.','levels.'+i));
    links.forEach((l,i)=>check(used.has(l),'WORLD_LINK','This connection never opens.','links.'+i));
    for(const s of queue)s.best=s.edges.find(e=>e.next.cost+e.walk.length===s.cost);
    return {first,count:queue.length};
  }

  async function prepare(input){
    const json=JSON.stringify(input);
    check(json&&bytes(json).length<=100000,'WORLD_SIZE','Keep the campaign within 100,000 bytes.');
    const world=JSON.parse(json);
    shape(world,['format','name','start','finish','levels','links'],'world');
    if(world.format==='le-world/2')return prepareCombat(world);
    check(world.format==='le-world/1'&&title(world.name,52),'WORLD','Use le-world/1 and a campaign name.');
    list(world.levels,2,8,'levels');list(world.links,1,56,'links');
    const ids=new Map(),badges=new Set();
    const levels=world.levels.map((level,i)=>{
      const path='levels.'+i;
      shape(level,['id','map','pass'],path);
      const {id,map,pass}=level;
      check(typeof id==='string'&&/^[a-z][a-z0-9-]{0,19}$/.test(id)&&!ids.has(id),
        'WORLD_ID','Use a unique lowercase level ID of 1–20 characters.',path+'.id');
      check(title(pass,24)&&!badges.has(pass.trim().toLowerCase()),'WORLD_PASS','Use a unique pass name of 1–24 characters.',path+'.pass');
      ids.set(id,i);badges.add(pass.trim().toLowerCase());
      const report=L.check(map);
      if(!report.ok){
        const issue=report.issues[0];
        check(false,'WORLD_MAP',id+' · '+issue.code+' · '+issue.message,path+'.map');
      }
      const compiled=L.compile(map),g=L.world(compiled);
      return {id,pass,name:compiled.name,g,first:report.route,again:L.routeFrom(g,g.start,g.need)};
    });
    function index(id,path){
      check(ids.has(id),'WORLD_REFERENCE','Choose an existing level ID.',path);
      return ids.get(id);
    }
    const start=index(world.start,'start'),finish=index(world.finish,'finish'),pairs=new Set();
    check(start!==finish,'WORLD_END','Choose a different final level.');
    const links=world.links.map((link,i)=>{
      const path='links.'+i;
      shape(link,['from','to','requires'],path);
      const from=index(link.from,path+'.from'),to=index(link.to,path+'.to');
      check(from!==finish&&from!==to&&!pairs.has(from+':'+to),'WORLD_LINK',
        'Use a unique directed connection from a non-final level to another level.',path);
      pairs.add(from+':'+to);
      list(link.requires,0,8,path+'.requires');
      const requires=link.requires.map(id=>index(id,path+'.requires'));
      check(new Set(requires).size===requires.length,'WORLD_PASS','Repeated pass requirement.',path);
      return {from,to,requires};
    });
    const {first,count}=graph(levels,links,start,finish);
    check(globalThis.crypto?.subtle,'CRYPTO','Use Web Crypto on localhost, HTTPS or offline.');
    const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes(A.canonical(world)));
    const base=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    const initial=()=>({format:'le-journey/1',base,legs:[{level:world.start,walk:''}]});
    const solution=initial();
    solution.legs[0].walk=levels[start].first;
    for(let s=first;s.best;s=s.best.next)
      solution.legs.push({level:levels[s.best.next.i].id,walk:s.best.walk});

    // Restore only by replay. A save cannot assert an inventory, position or win.
    function review(journey=initial()){
      shape(journey,['format','base','legs'],'journey');
      check(journey.format==='le-journey/1','JOURNEY','Expected le-journey/1.');
      check(journey.base===base,'STALE','This journey belongs to a different campaign revision.');
      list(journey.legs,1,256,'legs');
      const progress=levels.map(l=>({id:l.id,visits:0,relays:0,cleared:false}));
      let state=first,pos,steps=0;
      for(const [j,leg] of journey.legs.entries()){
        const path='legs.'+j;
        shape(leg,['level','walk'],path);
        if(j){
          const edge=state.edges.find(e=>levels[e.next.i].id===leg.level);
          check(edge,'JOURNEY_LINK','No open connection to this level.',path);
          state=edge.next;
        }
        const {id,g}=levels[state.i],record=progress[state.i];
        check(leg.level===id,'JOURNEY_START','Begin at '+world.start+'.',path);
        check(typeof leg.walk==='string'&&/^[NESW]*$/.test(leg.walk),'JOURNEY_WALK','Use NESW moves.',path);
        steps+=leg.walk.length;
        check(steps<=80000,'JOURNEY_LIMIT','Use at most 80,000 total moves.',path);
        pos=g.start;
        record.visits++;
        for(let t=0;t<leg.walk.length;t++){
          const next=pos!==g.exit&&L.move(g,pos,record.relays,L.compass.indexOf(leg.walk[t]));
          check(next,'JOURNEY_MOVE',id+' · illegal move '+(t+1)+'.',path+'.walk');
          pos=next.pos;record.relays=next.mask;
        }
        if(pos===g.exit)record.cleared=true;
        else check(j===journey.legs.length-1,'JOURNEY_EXIT','Reach E before travelling.',path);
      }
      const {g,id}=levels[state.i],mask=progress[state.i].relays;
      const atExit=pos===g.exit,complete=atExit&&state.i===finish;
      const route=atExit?'':L.routeFrom(g,pos,mask);
      const {passes,exits}=inventory(levels,links,state.i,i=>progress[i].cleared,atExit);
      return {format:'le-campaign/1',base,states:count,optimalSteps:levels[start].first.length+first.cost,
        solution,journey,steps,progress,level:id,at:[pos%g.w,Math.floor(pos/g.w)],atExit,complete,
        passes,exits,
        remaining:route.length+state.cost,route,next:state.best?levels[state.best.next.i].id:null};
    }
    return {base,review};
  }
  // Version 2 keeps the v1 graph proof and adds a Director overlay per map.
  // Only the action history crosses the save boundary. All stats are derived.
  async function prepareCombat(world){
    list(world.levels,2,8,'levels');
    const plain=world.levels.map((level,i)=>{
      shape(level,['id','map','pass','layout'],'levels.'+i);
      const {id,map,pass}=level;
      return {id,map,pass};
    });
    const graph=await prepare({...world,format:'le-world/1',levels:plain});
    const kits=new Map();
    for(const {id,map,layout} of world.levels){
      const kit=await D.prepare(map);
      kit.validate(layout);
      kits.set(id,{kit,layout});
    }
    const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes(A.canonical(world)));
    const base=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    function review(journey={format:'le-journey/2',base,legs:[{level:world.start,actions:''}]}){
      shape(journey,['format','base','legs'],'journey');
      check(journey.format==='le-journey/2','JOURNEY','Choose a combat journey.');
      check(journey.base===base,'STALE','This journey belongs to a different campaign revision.');
      list(journey.legs,1,256,'legs');
      let length=0;
      const legs=journey.legs.map((leg,i)=>{
        shape(leg,['level','actions'],'legs.'+i);
        check(typeof leg.actions==='string'&&(length+=leg.actions.length)<=80000,
          'JOURNEY_LIMIT','Use at most 80,000 action characters.');
        check(/^(?:[NESW.rq12]|[stx][0-9ab])*$/.test(leg.actions),'COMBAT','Invalid action.');
        return {level:leg.level,walk:leg.actions.replace(/[^NESW]/g,'')};
      });
      const route=graph.review({format:'le-journey/1',base:graph.base,legs});
      const sessions=new Map();
      let match,slot=0,turns=0;
      for(const {level,actions} of journey.legs){
        const {kit,layout}=kits.get(level);
        const carried=match?.p;
        if(!sessions.has(level))sessions.set(level,C.start(kit,layout,C.defaults,true));
        match=sessions.get(level);
        const {p}=match;
        if(carried){
          check(carried.status==='won','COMBAT','Survive the previous level before travelling.');
          // Enemy health, patrol clocks, ambush triggers and relays stay in
          // their own session. Only the player's inventory and totals travel.
          const {hp,ammo,spent,kills}=carried;
          Object.assign(p,{pos:kit.g.start,status:'live',hp,ammo,spent,kills,events:[],turn:0,log:''});
        }
        for(let i=0;i<actions.length;){
          check(p.status==='live','COMBAT','Cannot act after the encounter ends.');
          const c=actions[i++];
          if(c==='1'||c==='2'){slot=Number(c)-1;continue;}
          if('strq'.includes(c))check((slot?'tq':'sr').includes(c),'COMBAT','Switch weapons first.');
          match.step('stx'.includes(c)?c+actions[i++]:c);
          turns++;
        }
      }
      const {p,bots}=match;
      const targets=match.targets().map(b=>({id:b.id,distance2:match.dist(b)}));
      const combat={hp:p.hp,slot,ammo:p.ammo,status:p.status,turns,kills:p.kills,spent:p.spent,
        events:p.events,bots,targets,walk:legs.at(-1).walk};
      // A shortest geometric path makes no promise of combat survival.
      return {...route,format:'le-campaign/2',base,journey,solution:null,combat};
    }
    return {base,review};
  }
  // A portable expedition contains an entire winning action history, never
  // a trusted score. Split token pairs before exposing live takeover points.
  async function expedition(input){
    const data=JSON.parse(JSON.stringify(input));
    shape(data,['format','world','journey'],'expedition');
    const {world,journey}=data;
    check(data.format==='le-expedition/1'&&world?.format==='le-world/2'&&journey?.format==='le-journey/2',
      'EXPEDITION','Expected a combat world and its winning journey.');
    list(world.levels,2,4,'levels');
    list(journey.legs,world.levels.length,world.levels.length,'legs');
    const kit=await prepare(world),win=kit.review(journey);
    check(win.complete&&win.combat.status==='won'&&win.combat.turns<=2048,
      'EXPEDITION','Finish the campaign in at most 2,048 turns.');
    let first=0;
    const stages=journey.legs.map(({level,actions},i)=>{
      const stage=world.levels[i];
      check(level===stage.id,'EXPEDITION','Visit each stage once in listed order.');
      const turns=actions.match(/[12]*(?:[stx][0-9ab]|[NESW.rq])/g);
      const row={name:stage.map.name,first,count:turns.length,turns};
      first+=turns.length;
      return row;
    });
    function checkpoint(index,turn){
      const stage=stages[index];
      check(Number.isInteger(index)&&stage&&Number.isInteger(turn)&&turn>=0&&turn<=stage.count,
        'EXPEDITION','Choose a stage and turn within the recording.');
      const legs=journey.legs.slice(0,index).map(leg=>({...leg}));
      legs.push({level:journey.legs[index].level,actions:stage.turns.slice(0,turn).join('')});
      return kit.review({format:journey.format,base:kit.base,legs});
    }
    return {world,kit,win,stages,checkpoint};
  }
  return {prepare,expedition};
})();
if(typeof module!=='undefined')module.exports=WorldBuilder;
