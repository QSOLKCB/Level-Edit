// QSOL-IMC · Apache-2.0 · A bounded, deterministic search over linked encounters.
const CampaignDesign=(()=>{
  const node=typeof module!=='undefined';
  const L=node?require('./engine.js'):Level;
  const D=node?require('./director.js'):Director;
  const C=node?require('./combat.js'):Combat;
  const W=node?require('./world.js'):WorldBuilder;
  const generate=node?require('./generator.js'):GeneratePlan;
  const contracts=node?require('./contracts.js'):InterfaceContracts;
  const copy=x=>JSON.parse(JSON.stringify(x));
  const seeds=[101,102,103,104,105,106];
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

  async function run(input){
    validate(input);
    const brief=copy(input),trials=[],candidates=[];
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
    return {format:'le-design/1',brief,simulations,trials,candidates:candidates.slice(0,3)};
  }
  return {run};
})();
if(typeof module!=='undefined')module.exports=CampaignDesign;
