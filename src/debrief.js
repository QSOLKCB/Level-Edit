// QSOL-IMC · Apache-2.0. Derive all evidence from accepted combat actions.
const Debrief=(()=>{
  const C=typeof module!=='undefined'?require('./combat.js'):Combat;
  const policies=['Cautious','Balanced','Rushing'];
  const point=(g,pos)=>[pos%g.w,Math.floor(pos/g.w)];
  const order=(a,b)=>b.damage-a.damage||b.deaths-a.deaths||a.at[1]-b.at[1]||a.at[0]-b.at[0];
  // Keep the replay engine as the sole command parser. Offsets count characters,
  // turns count actions, including two-character shots.
  function inspect(kit,file){
    const frames=[],tiles=new Map();
    let damage=0,healing=0;
    const game=C.replay(kit,file,({p,g,bots},action,{healed,hits})=>{
      const at=point(g,p.pos),loss=hits.reduce((sum,h)=>sum+h.damage,0);
      damage+=loss;healing+=healed;
      if(loss){
        if(!tiles.has(p.pos))tiles.set(p.pos,{at,damage:0,deaths:0,first:p.turn});
        const tile=tiles.get(p.pos);
        tile.damage+=loss;
        if(p.status==='lost')tile.deaths++;
      }
      frames.push({turn:p.turn,end:p.log.length,at,action,mask:p.mask,status:p.status,hp:p.hp,
        healed,hits,loss,kills:p.kills,shots:p.spent,events:p.events.slice(),
        ammo:p.ammo.map(a=>[a.mag,a.reserve]),
        triggers:p.triggers.slice(),
        drones:bots.filter(b=>b.hp&&b.at).map(b=>({unit:b.id+1,at:b.at.slice(),hp:b.hp,charge:b.charge,
          clock:b.clock,rest:b.rest,lock:b.kind==='heavy'&&b.charge?point(g,b.lock):null}))});
    });
    const {turn:turns,hp,status,kills,spent:shots}=game.p;
    const summary={turns,hp,status,kills,shots,damage,healing,tiles:[...tiles.values()].sort(order)};
    function prefix(turn){
      if(!Number.isInteger(turn)||turn<0||turn>=frames.length||frames[turn].status!=='live'){
        const message='Choose a live turn from this recording, including turn 0 for spawn.';
        throw Object.assign(new Error(message),{issue:{code:'TURN',message}});
      }
      return {...file,actions:file.actions.slice(0,frames[turn].end)};
    }
    return {frames,summary,prefix,file};
  }

  // Use the same independent comparison seeds as the tuning screen. Keep only
  // commands and totals for each run. Detailed snapshots belong to the active run.
  function* compare(kit,layout,settings){
    const runs=[],tiles=new Map(),groups=policies.map(policy=>({policy,runs:0,wins:0,damage:0}));
    let wins=0,timeouts=0;
    for(let seed=101;seed<=124;seed++){
      const file=C.simulate(kit,layout,settings,seed).save();
      const {summary}=inspect(kit,file);
      const group=groups[seed%3];
      group.runs++;group.damage+=summary.damage;
      if(summary.status==='won'){group.wins++;wins++;}
      if(summary.status==='limit')timeouts++;
      runs.push({seed,policy:group.policy,file,summary});
      for(const {at,damage,deaths,first} of summary.tiles){
        const key=at.join(',');
        if(!tiles.has(key))tiles.set(key,{at,damage:0,deaths:0,runs:0,seed,first});
        const cell=tiles.get(key);
        cell.damage+=damage;cell.deaths+=deaths;cell.runs++;
      }
      yield runs.length;
    }
    const stats={count:runs.length,wins,timeouts,groups,tiles:[...tiles.values()].sort(order),
      outcomes:runs.map(({seed,policy,summary})=>{
        const {tiles,...totals}=summary;
        return {seed,policy,...totals};
      })};
    return {runs,stats};
  }
  function report(review,stats){
    const turns=review.frames.map(({turn,at,action,hp,healed,hits,status,mask})=>
      ({turn,at,action,hp,healed,hits,status,mask}));
    return {format:'le-debrief/1',recording:review.file,summary:review.summary,turns,comparison:stats};
  }
  function analyse(kit,file){
    const review=inspect(kit,file),work=compare(kit,file.layout,file.settings);
    let step;
    do{step=work.next();}while(!step.done);
    return report(review,step.value.stats);
  }
  return {inspect,compare,report,analyse};
})();
if(typeof module!=='undefined')module.exports=Debrief;
