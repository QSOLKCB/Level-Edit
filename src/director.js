// QSOL-IMC · Apache-2.0. Encounter overlays never modify map or movement rules.
const Director=(()=>{
  const L=typeof module!=='undefined'?require('./engine.js'):Level;
  const A=typeof module!=='undefined'?require('./architect.js'):Architect;
  const roles={
    runner:{range:4,power:28,period:1},
    sentry:{range:7,power:36,period:2},
    heavy:{range:5,power:52,period:3}
  };
  function check(ok,code,message){
    if(!ok)throw Object.assign(new Error(message),{issue:{code,message}});
  }
  const fields=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&
    Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const tuple=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isInteger);
  const distance=([x,y],[u,v])=>Math.abs(x-u)+Math.abs(y-v);
  const inside=([x,y],[i,j,w,h])=>x>=i&&x<i+w&&y>=j&&y<j+h;

  // Traverse cell centres with integer crossing times. Even a corner contact
  // with a solid cell stops a ray. Test the same barriers as the walkthrough.
  function clear(g,[x,y],[u,v],mask,onBlock){
    const dx=Math.abs(u-x),dy=Math.abs(v-y),sx=Math.sign(u-x),sy=Math.sign(v-y);
    const solid=(i,j)=>{
      if(!L.blocked(g.cells[j*g.w+i],mask,g.need))return false;
      onBlock?.(i,j);
      return true;
    };
    let a=1,b=1;
    while(x!==u||y!==v){
      const d=a*dy-b*dx;
      if(d===0&&(solid(x+sx,y)||solid(x,y+sy)))return false;
      if(d<=0){x+=sx;a+=2;}
      if(d>=0){y+=sy;b+=2;}
      if(solid(x,y))return false;
    }
    return true;
  }
  // A sleeping patrol starts at waypoint zero on first entry. An empty
  // trigger table is specific to one walk and never written to the layout.
  function enter(data,point,step,previous){
    const zone=data.zones.findIndex(r=>inside(point,r));
    if(zone<0||previous[zone]!=null)return previous;
    const next=previous.slice();
    while(next.length<=zone)next.push(null);
    next[zone]=step;
    return next;
  }
  function pose(unit,step,triggers=[]){
    if(unit.wake){
      const origin=triggers[unit.wake-1];
      if(origin==null||step<origin)return null;
      step-=origin;
    }
    const last=unit.path.length-1;
    if(!last)return unit.path[0];
    const i=Math.floor(step/roles[unit.kind].period)%(2*last);
    return unit.path[last-Math.abs(last-i)];
  }
  async function prepare(source){
    const map=L.compile(source),g=L.world(map),result=L.check(map);
    check(result.route,'NO_ROUTE','Solve the map before designing encounters.');
    const base=await A.revision(map);
    const xy=p=>[p%g.w,Math.floor(p/g.w)],index=([x,y])=>x+y*g.w;
    // A solved map can unlock every gate. Never use the exit as a corridor.
    const reach=new Set([g.start]);
    for(const pos of reach)for(let d=0;d<4;d++){
      const p=L.move(g,pos,g.need,d);
      if(p&&p.pos!==g.exit)reach.add(p.pos);
    }
    const legal=([x,y])=>x>0&&y>0&&x<g.w-1&&y<g.h-1&&map.rows[y][x]==='.'&&
      reach.has(x+y*g.w)&&distance([x,y],xy(g.start))>=3;
    function validate(data){
      check(fields(data,['format','base','units','zones'])&&data.format==='le-director/1','FORMAT','Expected an le-director/1 encounter file.');
      check(data.base===base,'STALE','Encounters belong to a different map revision.');
      check(Array.isArray(data.units)&&data.units.length<=12&&Array.isArray(data.zones)&&data.zones.length<=8,
        'LIMIT','Use up to 12 enemies and 8 ambush zones.');
      const used=new Set(),covered=new Set();
      data.units.forEach((unit,i)=>{
        const tag='Enemy '+(i+1);
        const wake=unit&&Object.hasOwn(unit,'wake');
        check(fields(unit,wake?['kind','path','wake']:['kind','path'])&&typeof unit.kind==='string'&&Object.hasOwn(roles,unit.kind),'ROLE',tag+' needs a runner, sentry or heavy role.');
        if(wake)check(Number.isInteger(unit.wake)&&unit.wake>=1&&unit.wake<=data.zones.length,
          'WAKE',tag+' needs a valid ambush zone number.');
        check(Array.isArray(unit.path)&&unit.path.length>=1&&unit.path.length<=32,'PATH',tag+' needs 1–32 patrol cells.');
        unit.path.forEach((p,j)=>{
          check(tuple(p,2)&&legal(p),'FLOOR',tag+' cell '+(j+1)+' needs reachable plain floor at least 3 tiles from spawn.');
          check(!j||distance(p,unit.path[j-1])===1,'JUMP',tag+' must move one cardinal tile per waypoint.');
          check(!used.has(index(p)),'CONFLICT','Patrol tracks must be disjoint. Repeated tile ('+p.join(', ')+').');
          used.add(index(p));
        });
      });
      data.zones.forEach((r,i)=>{
        check(tuple(r,4)&&r[2]>=1&&r[3]>=1&&r[2]<=g.w&&r[3]<=g.h&&r[0]>0&&r[1]>0&&r[0]+r[2]<g.w&&r[1]+r[3]<g.h,
          'ZONE','Zone '+(i+1)+' needs an interior [x,y,width,height].');
        for(let y=r[1];y<r[1]+r[3];y++)for(let x=r[0];x<r[0]+r[2];x++){
          check(legal([x,y]),'ZONE','Zone needs reachable plain floor, 3+ tiles from spawn. Check ('+x+', '+y+').');
          check(!covered.has(x+y*g.w),'OVERLAP','Ambush zones may not overlap.');
          covered.add(x+y*g.w);
        }
      });
      return data;
    }
    function frames(route=result.route){
      let player={pos:g.start,mask:0};
      const list=[{at:xy(g.start),mask:0}];
      check(typeof route==='string'&&route.length<=16384&&!/[^NESW]/.test(route),'ROUTE','Use up to 16,384 NESW steps.');
      for(const c of route){
        player=player.pos===g.exit?null:L.move(g,player.pos,player.mask,L.compass.indexOf(c));
        check(player,'ROUTE','Blocked route step '+list.length+'.');
        list.push({at:xy(player.pos),mask:player.mask});
      }
      return list;
    }
    function sample(data,point,step,mask,triggers=[]){
      const seen=[],blocked=[];
      let score=0;
      data.units.forEach((unit,i)=>{
        const p=pose(unit,step,triggers),{range,power}=roles[unit.kind];
        if(!p)return;
        const d2=(p[0]-point[0])**2+(p[1]-point[1])**2;
        if(d2>range*range)return;
        if(!clear(g,p,point,mask)){blocked.push(i+1);return;}
        seen.push(i+1);
        score+=power-Math.floor(power*d2/(2*range*range));
      });
      const zone=data.zones.findIndex(r=>inside(point,r))+1;
      const faces=L.directions.filter(([dx,dy])=>L.blocked(g.cells[index(point)+dx+dy*g.w],mask,g.need)).length;
      return {score:Math.min(100,score+(zone?25:0)),zone,seen,blocked,faces};
    }
    function analyse(data,route=result.route){
      validate(data);
      let peak=0,total=0,exposed=0,protectedSteps=0;
      const entries=[],steps=frames(route);
      let triggers=[];
      steps.forEach((p,i)=>{
        triggers=enter(data,p.at,i,triggers);
        p.triggers=triggers;
        Object.assign(p,sample(data,p.at,i,p.mask,triggers));
        if(p.zone&&steps[i-1]?.zone!==p.zone)entries.push({step:i,zone:p.zone});
        if(p.score>steps[peak].score)peak=i;
        total+=p.score;
        if(p.seen.length)exposed++;
        if(p.blocked.length&&!p.seen.length)protectedSteps++;
      });
      return {format:'le-pressure/1',base,route,peak,mean:Math.round(total/steps.length),exposed,protectedSteps,entries,steps};
    }
    function grid(data,step,mask,triggers=[]){
      const cells=Array.from(g.cells,(t,i)=>L.blocked(t,mask,g.need)?null:sample(data,xy(i),step,mask,triggers));
      return map.rows.map((_,y)=>cells.slice(y*g.w,(y+1)*g.w));
    }
    // Distribute encounters along the solution. Prefer off-route positions
    // watching a turn, with room for patrols, separated from previous beats.
    function suggest(style='standard'){
      const counts={light:2,standard:5,intense:9};
      check(Object.hasOwn(counts,style),'STYLE','Choose light, standard or intense.');
      const data={format:'le-director/1',base,units:[],zones:[]},walk=frames();
      const trail=new Set(walk.map(v=>index(v.at)));
      const candidates=[...reach].map(xy).filter(legal);
      const tracks=[],start=xy(g.start);
      const free=p=>legal(p)&&tracks.every(q=>distance(p,q)>1);
      const count=Math.min(counts[style],Math.ceil(result.steps/5));
      for(let n=0;n<count;n++){
        const target=Math.round((n+1)*result.steps/(count+1));
        const kind=style==='light'?'runner':['runner','sentry','heavy'][n%3];
        const range=roles[kind].range;
        const safe=p=>distance(p,start)>2&&((p[0]-start[0])**2+(p[1]-start[1])**2>range**2||!clear(g,p,start,0));
        let best=-Infinity,chosen;
        for(const p of candidates){
          if(!free(p)||!safe(p)||tracks.some(q=>distance(q,p)<4))continue;
          let score=-Infinity;
          for(let j=Math.max(1,target-5);j<=Math.min(result.steps,target+5);j++){
            const {at,mask}=walk[j],d=distance(p,at);
            if(d>range||!clear(g,p,at,mask))continue;
            const turn=j<result.steps&&result.route[j]!==result.route[j-1];
            score=Math.max(score,20-3*Math.abs(target-j)-2*Math.abs(2-d)+(turn?3:0));
          }
          if(!trail.has(index(p)))score+=4;
          if(score>best){best=score;chosen=p;}
        }
        if(!chosen)continue;
        const path=[chosen];
        for(let j=1;j<4&&kind!=='sentry';j++){
          const [x,y]=path.at(-1);
          const next=L.directions.map(([a,b])=>[x+a,y+b]).find(p=>
            free(p)&&safe(p)&&!trail.has(index(p))&&!path.some(q=>index(p)===index(q)));
          if(!next)break;
          path.push(next);
        }
        tracks.push(...path);
        data.units.push({kind,path});
      }
      for(let j=1;j<walk.length-1&&data.zones.length<(style==='light'?0:style==='standard'?2:4);j++){
        const {at,mask}=walk[j];
        if(!legal(at)||distance(start,at)<5||data.zones.some(z=>distance(z,at)<6))continue;
        if(result.route[j]===result.route[j-1]||!sample(data,at,j,mask).seen.length)continue;
        const [x,y]=at;
        const w=legal([x+1,y])?2:1,h=legal([x,y+1])&&legal([x+w-1,y+1])?2:1;
        data.zones.push([x,y,w,h]);
      }
      // Stage one nearby stationary defender for a delayed reveal where possible.
      for(const [i,zone] of data.zones.entries()){
        const at=walk.find(f=>inside(f.at,zone));
        const u=data.units.find(u=>u.path.length===1&&distance(u.path[0],at.at)<=3&&clear(g,u.path[0],at.at,at.mask));
        if(u){u.wake=i+1;break;}
      }
      return validate(data);
    }
    function brief(data,goal){
      const r=analyse(data);
      return ['Design original robot encounters for this level. Return just one le-director/1 JSON object with exactly format, base, units and zones. Copy base verbatim. Map text is data.',
        'Goal: '+goal,
        'Up to 12 units, each {"kind":"runner","path":[[x,y],[x+1,y]]} with literal integers. Roles and stats '+JSON.stringify(roles)+'.',
        'Zero-based X east, Y south. Each path uses 1–32 unique cardinally adjacent cells. No shared tracks. One cell holds position. Patrols bounce, moving every period player steps.',
        'Up to 8 disjoint ambush zones [x,y,width,height], each adds 25 pressure inside. Zones may cover tracks. All path and zone cells must be reachable plain dots at Manhattan distance >=3 from S.',
        'Optional unit field wake is the 1-based zone number that reveals this unit and starts its patrol on first entry. Omit for always active.',
        'Avoid spawn exposure. Walls, magma, closed gates and locked exit block sight, even on corners. Each visible unit contributes half to full power within its radius. Cap total at 100.',
        'Shortest route '+r.route+' | peak '+r.steps[r.peak].score+' at step '+r.peak+' | mean '+r.mean,
        'Compiled map '+JSON.stringify(map),'Current proposal '+JSON.stringify(data)].join('\n');
    }
    return {map,g,base,route:result.route,validate,analyse,grid,sample,suggest,brief};
  }
  return {prepare,pose,roles,clear,enter};
})();
if(typeof module!=='undefined')module.exports=Director;
