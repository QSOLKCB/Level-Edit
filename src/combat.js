// QSOL-IMC · Apache-2.0. Discrete tactics shared by the editor, replays and AI.
const Combat=(()=>{
  const L=typeof module!=='undefined'?require('./engine.js'):Level;
  const D=typeof module!=='undefined'?require('./director.js'):Director;
  const weapons=[
    {name:'Swift S6',size:6,stock:12,damage:24,range:8},
    {name:'Tern P4',size:4,stock:4,damage:45,range:4}
  ];
  const types={
    runner:{hp:44,damage:16,delay:1,rest:0},
    sentry:{hp:70,damage:22,delay:1,rest:1},
    heavy:{hp:115,damage:44,delay:2,rest:1}
  };
  const limit=8192,defaults={power:100,armour:100};
  const sameKeys=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
  function check(ok,message){
    if(!ok)throw Object.assign(new Error(message),{issue:{code:'COMBAT',message}});
  }
  const sq=([x,y],[u,v])=>(x-u)**2+(y-v)**2;
  const letter=id=>id.toString(12);
  const fire=(slot,id)=>'stx'[slot]+letter(id);
  const reload=slot=>slot?'q':'r';
  function start(kit,layout,settings=defaults,reserveSpawn=false){
    kit.validate(layout);
    check(sameKeys(settings,['power','armour'])&&Object.values(settings).every(v=>Number.isInteger(v)&&v>=50&&v<=200),
      'Power and armour must be integers from 50 to 200.');
    const g=kit.g,xy=p=>[p%g.w,Math.floor(p/g.w)],index=([x,y])=>x+y*g.w;
    const bots=layout.units.map((unit,id)=>{
      const kind=unit.kind,max=Math.round(types[kind].hp*settings.armour/100);
      return {id,kind,max,hp:max,at:D.pose(unit,0),clock:0,charge:0,rest:0};
    });
    const p={pos:g.start,mask:0,hp:100,turn:0,kills:0,spent:0,status:'live',log:'',
      ammo:weapons.map(w=>({mag:w.size,reserve:w.stock})),events:[],triggers:[]};
    const occupied=pos=>bots.find(b=>b.hp&&b.at&&index(b.at)===pos);
    const clear=b=>b?.hp>0&&b.at&&D.clear(g,xy(p.pos),b.at,p.mask);
    const dist=b=>sq(xy(p.pos),b.at);
    const targets=()=>bots.filter(clear).sort((a,b)=>dist(a)-dist(b)||a.id-b.id);
    function enemies(hits){
      const point=xy(p.pos);
      p.triggers=D.enter(layout,point,p.turn,p.triggers);
      for(const b of bots){
        if(!b.hp)continue;
        const unit=layout.units[b.id],spec=types[b.kind],role=D.roles[b.kind];
        const track={kind:b.kind,path:unit.path};
        if(!b.at){
          // Delay a blocked spawn. Never materialise on the player or a pursuer.
          const tile=index(unit.path[0]);
          if(p.triggers[unit.wake-1]!=null&&tile!==p.pos&&!occupied(tile)){
            b.at=unit.path[0];p.events.push('Ambush · '+b.kind);
          }
          continue;
        }
        const distance2=dist(b);
        const sees=distance2<=role.range**2&&clear(b);
        const canAttack=sees&&(b.kind!=='runner'||distance2===1);
        if(b.charge){
          if(!canAttack){b.charge=0;continue;}
          if(--b.charge===0){
            if(b.kind!=='heavy'||b.lock===p.pos){
              const hit=Math.round(spec.damage*settings.power/100);
              // Attribute only HP actually removed, including a capped final hit.
              hits.push({unit:b.id+1,damage:Math.min(p.hp,hit)});
              p.hp=Math.max(0,p.hp-hit);
              p.events.push(b.kind+' −'+hit+' HP');
              if(!p.hp){p.status='lost';return;}
            }else p.events.push('Heavy dodged');
            b.rest=spec.rest;
          }
          continue;
        }
        if(b.rest){b.rest--;continue;}
        if(sees){
          if(!canAttack){
            const next=L.directions.map((_,d)=>L.move(g,index(b.at),p.mask,d))
              .filter(n=>n&&n.pos!==g.exit&&(!reserveSpawn||n.pos!==g.start)&&!occupied(n.pos)&&sq(point,xy(n.pos))<distance2)
              .sort((a,c)=>sq(point,xy(a.pos))-sq(point,xy(c.pos)))[0];
            if(next)b.at=xy(next.pos);
          }else{b.charge=spec.delay;b.lock=p.pos;}
        }else if(b.kind!=='runner'||sq(b.at,D.pose(track,b.clock))===0){
          // Resume the ping-pong track where it paused. A detached runner guards
          // its last pursuit position until it sees the player again.
          const at=D.pose(track,b.clock+1);
          if(!occupied(index(at))||index(at)===index(b.at)){b.at=at;b.clock++;}
        }
      }
    }
    // Reject commands before mutation. View rotation and slot selection are free.
    function step(cmd){
      check(p.status==='live','Run ended. Restart to play again.');
      check(typeof cmd==='string'&&/^(?:[NESW.rq]|[stx][0-9ab])$/.test(cmd),'Unknown combat action.');
      const hits=[];
      let healed=0,event='Hold position';
      if(L.compass.includes(cmd)){
        const n=L.move(g,p.pos,p.mask,L.compass.indexOf(cmd));
        check(n,'Path blocked. Check walls, gates and relays.');
        check(!occupied(n.pos),'Drone blocking the tile. Fire or pulse.');
        event='Moved '+cmd;
        if(n.mask!==p.mask){
          healed=Math.min(25,100-p.hp);p.hp+=healed;
          p.ammo.forEach((a,i)=>a.reserve+=weapons[i].size);
          event='Relay online · repaired and resupplied';
        }
        Object.assign(p,n);
        if(p.pos===g.exit)p.status='won';
      }else if(cmd==='r'||cmd==='q'){
        const i=cmd==='r'?0:1,a=p.ammo[i],n=Math.min(weapons[i].size-a.mag,a.reserve);
        check(n>0,a.reserve?'Magazine full.':'No reserve. Switch or use a close pulse.');
        a.mag+=n;a.reserve-=n;event=weapons[i].name+' reloaded';
      }else if(cmd!=='.'){
        const i='stx'.indexOf(cmd[0]),b=bots[parseInt(cmd[1],12)],w=weapons[i];
        check(clear(b),'No clear target.');
        check(dist(b)<=(w?.range||1)**2,'Out of range. Move closer or switch.');
        if(w){check(p.ammo[i].mag,'Empty. Reload, switch or pulse.');p.ammo[i].mag--;p.spent++;}
        const damage=w?.damage||20;
        b.hp=Math.max(0,b.hp-damage);
        event=b.kind+' −'+damage;
        if(!b.hp){p.kills++;b.charge=0;event=b.kind+' down';}
      }
      p.events=[event];p.turn++;p.log+=cmd;
      if(p.status==='live')enemies(hits);
      if(p.turn>=limit&&p.status==='live')p.status='limit';
      return {healed,hits};
    }
    function save(){return {format:'le-combat/1',layout,settings,actions:p.log};}
    return {g,p,bots,layout,settings,step,targets,occupied,dist,save};
  }
  function replay(kit,file,observe){
    check(sameKeys(file,['format','layout','settings','actions'])&&file.format==='le-combat/1'&&
      typeof file.actions==='string'&&file.actions.length<=limit*2,'Invalid le-combat/1 recording.');
    const match=start(kit,file.layout,file.settings);
    observe?.(match,'',{healed:0,hits:[]});
    for(let i=0;i<file.actions.length;){
      const n='stx'.includes(file.actions[i])?2:1;
      const cmd=file.actions.slice(i,i+n);
      let outcome;
      try{outcome=match.step(cmd);}
      catch(e){check(false,'Turn '+(match.p.turn+1)+' · '+e.message);}
      observe?.(match,cmd,outcome);
      i+=n;
    }
    return match;
  }
  // Seeded agents share the solver's path but vary their reaction time, threat
  // tolerance and sidearm preference. They have no access to concealed enemies.
  function simulate(kit,layout,settings,seed,campaign=false,previous=null){
    const battle=start(kit,layout,settings,campaign),{g,p,targets,dist,occupied,step}=battle;
    if(previous){
      const {hp,ammo,kills,spent}=previous;
      Object.assign(p,{hp,ammo:ammo.map(a=>({...a})),kills,spent});
    }
    let cursor=0,rng=seed;
    const roll=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)>>>8)%100;
    const policy=seed%3;
    while(p.status==='live'){
      const move=kit.route[cursor],n=L.move(g,p.pos,p.mask,L.compass.indexOf(move));
      const blocker=occupied(n.pos),visible=targets().filter(b=>dist(b)<=64);
      const b=blocker||visible.sort((a,b)=>Number(!a.charge)-Number(!b.charge))[0];
      if(b&&(blocker||roll()>[0,18,53][policy])){
        const order=dist(b)<=16&&roll()<[90,60,25][policy]?[1,0]:[0,1];
        const i=order.find(i=>dist(b)<=weapons[i].range**2&&(p.ammo[i].mag||p.ammo[i].reserve));
        if(i!=null||dist(b)===1){
          if(roll()<[4,15,32][policy])step('.');
          else if(i==null)step(fire(2,b.id));
          else step(p.ammo[i].mag?fire(i,b.id):reload(i));
          continue;
        }
      }
      step(move);cursor++;
    }
    return battle;
  }
  // Yield between batches so the browser can keep playing or cancel a search.
  function* search(kit,layout,settings=defaults,goal=65){
    check([35,65,90].includes(goal),'Choose 35, 65 or 90 percent.');
    function* trial(config,first,count=24){
      let wins=0,hp=0,spent=0,timeouts=0;
      for(let i=first;i<first+count;i++){
        if((i-first)%4===0)yield;
        const {p}=simulate(kit,layout,config,i);
        if(p.status==='won')wins++;
        if(p.status==='limit')timeouts++;
        hp+=p.hp;spent+=p.spent;
      }
      return {settings:config,count,wins,timeouts,rate:Math.round(100*wins/count),hp:Math.round(hp/count),shots:Math.round(spent/count)};
    }
    // Minimise absolute clear-rate error. Prefer the smallest intervention on ties.
    const diff=r=>Math.abs(goal*r.count-100*r.wins);
    const cost=r=>Math.abs(settings.power-r.settings.power)+Math.abs(settings.armour-r.settings.armour);
    const pool=[yield* trial(settings,1)];
    for(const power of [50,60,70,80,90,100,120,150,175,200])for(const armour of [60,80,100,120,150,200]){
      if(power!==settings.power||armour!==settings.armour)pool.push(yield* trial({power,armour},1));
    }
    pool.sort((a,b)=>diff(a)-diff(b)||cost(a)-cost(b));
    const before=yield* trial(settings,101),after=yield* trial(pool[0].settings,101);
    return {format:'le-balance/1',layout,goal,trials:pool.length*24+48,before,after,
      improved:!before.timeouts&&!after.timeouts&&diff(after)<diff(before),search:pool};
  }
  function balance(...args){
    const work=search(...args);
    let batch;
    do{batch=work.next();}while(!batch.done);
    return batch.value;
  }
  return {start,replay,simulate,balance,search,weapons,types,defaults,fire,reload};
})();
if(typeof module!=='undefined')module.exports=Combat;
