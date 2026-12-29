// QSOL-IMC · Apache-2.0 · A bounded, deterministic search over linked encounters.
const CampaignDesign=(()=>{
  const node=typeof module!=='undefined';
  const L=node?require('./engine.js'):Level;
  const D=node?require('./director.js'):Director;
  const C=node?require('./combat.js'):Combat;
  const E=node?require('./evolution.js'):Evolution;
  const W=node?require('./world.js'):WorldBuilder;
  const generate=node?require('./generator.js'):GeneratePlan;
  const contracts=node?require('./contracts.js'):InterfaceContracts;
  const copy=x=>JSON.parse(JSON.stringify(x));
  const {first,count,holdout}=contracts.design;
  const seeds=Array.from({length:count},(_,i)=>first+i);
  function validate(brief){
    const spec=contracts.defs.brief.properties;
    function reject(path){
      const message='Check '+path+' against the le-brief/1 schema.';
      throw Object.assign(Error(message),{exit:2,issue:{code:'BRIEF',path,message}});
    }
    if(!brief||typeof brief!=='object'||Array.isArray(brief)||
       Object.keys(brief).length!==Object.keys(spec).length)reject('brief');
    for(const [field,s] of Object.entries(spec)){
      const v=brief[field];
      if(!Object.hasOwn(brief,field)||s.const&&v!==s.const||s.enum&&!s.enum.includes(v)||
        s.type==='integer'&&(!Number.isInteger(v)||v<s.minimum||v>s.maximum)||
        s.type==='string'&&(typeof v!=='string'||v.length>s.maxLength||!new RegExp(s.pattern).test(v)))
        reject('brief.'+field);
    }
  }

  // A campaign has one active slot. The lab logs each weapon directly.
  function simulate(levels,kits,seed){
    let player,slot=0,turns=0;
    const legs=[];
    for(const [i,{id,layout}] of levels.entries()){
      const {p}=C.simulate(kits[i],layout,C.defaults,seed,true,player);
      turns+=p.turn;
      const actions=p.log.replace(/[strq]/g,key=>{
        const next=Number('tq'.includes(key));
        if(slot===next)return key;
        slot=next;
        return String(slot+1)+key;
      });
      legs.push({level:id,actions});
      player=p;
      if(p.status!=='won')break;
    }
    return {legs,stats:{seed,turns,hp:player.hp,kills:player.kills,shots:player.spent,
      status:player.status,level:legs.at(-1).level}};
  }

  // Change one role at the most frequently failed stage. For easy drafts
  // reinforce the final stage, keeping every initial sight line clear.
  function repair(world,kits,outcomes,tougher){
    const levels=world.levels;
    const losses=level=>outcomes.filter(o=>o.status!=='won'&&o.level===level.id).length;
    const order=levels.map((_,i)=>i).sort((a,b)=>tougher?b-a:losses(levels[b])-losses(levels[a])||a-b);
    const to=tougher?'heavy':'runner';
    for(const i of order){
      const {id,layout}=levels[i],{g}=kits[i],start=[g.start%g.w,Math.floor(g.start/g.w)];
      const index=layout.units.findIndex(u=>u.kind!==to&&(u.wake||u.path.every(at=>
        (at[0]-start[0])**2+(at[1]-start[1])**2>D.roles[to].range**2||!D.clear(g,start,at,0))));
      if(index<0)continue;
      const unit=layout.units[index],from=unit.kind;
      unit.kind=to;
      return {level:id,unit:index+1,from,to};
    }
  }

  // No validation inputs or scores are available while generating, repairing
  // or ranking. A proof already owns a copy of the pre-repair world.
  async function search(brief){
    const trials=[],candidates=[];
    let simulations=0,draw=0,pending;
    for(let n=1;n<=brief.budget;n++){
      const row={trial:n};
      trials.push(row);
      let world,kits;
      if(pending){
        ({world,kits}=pending);
        row.repair=pending.edit;
        pending=null;
      }else{
        const seed=(brief.seed+draw++*brief.stages)>>>0;
        row.seed=seed;
        const levels=[],links=[];
        kits=[];
        for(let i=0;i<brief.stages;i++){
          const id='bay'+(i+1),map=generate((seed+i)>>>0,brief.size);
          map.survey.minSteps=brief.minSteps;
          const report=L.check(map);
          if(!report.ok){
            row.rejected={level:id,issue:report.issues[0].code,steps:report.steps};
            break;
          }
          const kit=await D.prepare(map);
          kits.push(kit);
          const layout=kit.suggest(brief.style);
          if(!layout.units.length){row.rejected={level:id,issue:'EMPTY'};break;}
          if(i)links.push({from:levels[i-1].id,to:id,requires:[levels[i-1].id]});
          levels.push({id,map,layout,pass:'Seal '+(i+1)});
        }
        if(row.rejected)continue;
        world={format:'le-world/2',name:brief.name,start:levels[0].id,finish:levels.at(-1).id,levels,links};
      }
      const kit=await W.prepare(world);
      row.base=kit.base;
      row.steps=kits.map(k=>k.route.length);
      row.outcomes=[];
      let proof;
      for(const seed of seeds){
        const {legs,stats}=simulate(world.levels,kits,seed);
        simulations++;
        row.outcomes.push(stats);
        if(stats.status!=='won'||proof)continue;
        const journey={format:'le-journey/2',base:kit.base,legs};
        const result=kit.review(journey);
        if(!result.complete||['turns','hp','kills','spent'].some(k=>result.combat[k]!==stats[k==='spent'?'shots':k]))
          throw Error('Campaign replay disagrees with the simulation');
        proof={format:'le-expedition/1',world:copy(world),journey};
        row.witness=seed;
      }
      row.wins=row.outcomes.filter(o=>o.status==='won').length;
      const delta=100*row.wins-brief.target*seeds.length;
      row.error=Math.abs(delta);
      if(proof)candidates.push({trial:n,expedition:proof});
      else row.rejected={issue:'NO_CLEAR'};
      if(!row.repair&&n<brief.budget&&row.error>50){
        const edit=repair(world,kits,row.outcomes,delta>0);
        if(edit)pending={world,kits,edit:{parent:n,...edit}};
      }
    }
    candidates.sort((a,b)=>trials[a.trial-1].error-trials[b.trial-1].error||a.trial-b.trial);
    return {simulations,trials,candidates:candidates.slice(0,3)};
  }

  function cohort(start){
    const group=Array.from({length:holdout},(_,i)=>(start+i)>>>0);
    if(!Number.isInteger(start)||start<0||start>0xffffffff||group.some(seed=>seeds.includes(seed))){
      const message='Choose a first validation seed whose '+holdout+' agents exclude '+seeds.join(', ')+'.';
      throw Object.assign(Error(message),{exit:2,issue:{code:'COHORT',path:'validationSeed',message}});
    }
    return {first:start,count:holdout,seeds:group};
  }

  async function evaluate(world,group,target){
    const stages=[],outcomes=[],coverage={routes:0,linked:0,cleared:0};
    const result={...group,simulations:0,routeSimulations:0,wins:0,losses:0,timeouts:0,
      worstStage:null,coverage,stages,outcomes};
    if(!world)return result;
    const kits=await Promise.all(world.levels.map(l=>D.prepare(l.map)));
    for(const [i,{id}] of world.levels.entries()){
      stages.push({level:id,entered:0,wins:0,losses:0,timeouts:0,steps:kits[i].route.length,furthest:0,
        outcomes:Array(group.count).fill(null)});
    }
    // A failed visit stops a linked run. Never score an unreached stage as a loss.
    const counter={won:'wins',lost:'losses',limit:'timeouts'};
    for(const [j,seed] of group.seeds.entries()){
      const {legs,stats}=simulate(world.levels,kits,seed);
      outcomes.push(stats);
      result.simulations++;
      result[counter[stats.status]]++;
      for(const [i,leg] of legs.entries()){
        const stage=stages[i],status=i===legs.length-1?stats.status:'won';
        stage.outcomes[j]=status;
        stage.entered++;
        stage[counter[status]]++;
        stage.furthest=Math.max(stage.furthest,leg.actions.replace(/[^NESW]/g,'').length);
      }
    }
    let worst=0;
    for(const [i,stage] of stages.entries()){
      const failures=stage.losses+stage.timeouts;
      if(failures>worst){worst=failures;result.worstStage=stage.level;}
      // Evolution starts with fresh gear on each path. These isolated fights
      // cannot contribute to linked campaign wins or unlock a later stage.
      const panel=E.benchmark(kits[i],world.levels[i].layout,group,target);
      stage.evolution=panel;
      // Pathfinder's first walk is the same shortest path as the campaign.
      // Compare only seeds which actually reached this stage in the chain.
      const paired={freshWins:0,linkedOnly:0,freshOnly:0};
      stage.outcomes.forEach((status,j)=>{
        if(status===null)return;
        const fresh=panel.rows[0].outcomes[j]==='won';
        if(fresh)paired.freshWins++;
        if(fresh&&status!=='won')paired.freshOnly++;
        if(!fresh&&status==='won')paired.linkedOnly++;
      });
      stage.paired=paired;
      result.routeSimulations+=panel.paths.length*group.count;
      coverage.routes+=panel.paths.length;
      if(stage.entered)coverage.linked++;
      coverage.cleared+=panel.rows.filter(row=>row.wins>0).length;
    }
    return result;
  }

  async function run(input,validationSeed=contracts.defs.validationSeed.default){
    validate(input);
    const brief=copy(input),group=cohort(validationSeed);
    const ranked=await search(brief);
    const {trials,candidates}=ranked,top=candidates[0];
    const budget={limit:brief.budget,used:trials.length,repairs:trials.filter(t=>t.repair).length,
      rejected:trials.filter(t=>t.rejected).length};
    const selected=top?{trial:top.trial,base:top.expedition.journey.base,witness:trials[top.trial-1].witness}:null;
    // Evaluate a private snapshot of the winner, never the live shortlist.
    const validation=await evaluate(top?copy(top.expedition.world):null,group,brief.target);
    return {format:'le-design/1',brief,...ranked,training:{first,count},budget,selected,validation};
  }
  return {run};
})();
if(typeof module!=='undefined')module.exports=CampaignDesign;
