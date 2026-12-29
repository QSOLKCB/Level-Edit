// QSOL-IMC · Apache-2.0. The public boundary takes JSON values, never paths or editor state.
const LevelEdit=(()=>{
  const cjs=typeof module!=='undefined';
  const {meta,defs,schema}=cjs?require('./contracts.js'):InterfaceContracts;
  const L=cjs?require('./engine.js'):Level;
  const A=cjs?require('./architect.js'):Architect;
  const D=cjs?require('./director.js'):Director;
  const C=cjs?require('./combat.js'):Combat;
  const B=cjs?require('./debrief.js'):Debrief;
  const P=cjs?require('./pathfinder.js'):Pathfinder;
  const G=cjs?require('./proving.js'):Proving;
  const E=cjs?require('./evolution.js'):Evolution;
  const T=cjs?require('./translator.js'):Translator;
  const W=cjs?require('./playtester.js'):Playtester;
  const Wld=cjs?require('./world.js'):WorldBuilder;
  const {api,commands,limits}=meta;
  const bytes=value=>new TextEncoder().encode(value);
  const copy=value=>JSON.parse(JSON.stringify(value));
  function input(code,message,path){
    throw Object.assign(Error(message),{exit:2,issue:{code,message,...(path?{path}:{})}});
  }
  function snapshot(value){
    // Copy before awaiting a digest so a caller cannot change a pending operation.
    let json;
    try{
      json=JSON.stringify(value,(k,v)=>{
        if(typeof v==='number'&&!Number.isFinite(v)||!['string','number','object','boolean'].includes(typeof v))
          throw TypeError();
        return v;
      });
    }catch{input('JSON','Supply a finite, acyclic JSON value.');}
    if(bytes(json).length>limits.requestBytes)input('LIMIT','Request exceeds '+limits.requestBytes+' bytes.');
    return JSON.parse(json);
  }
  function checkArgs(q){
    if(!q||typeof q!=='object'||Array.isArray(q))input('REQUEST','Supply a request object.');
    if(q.api!==api)input('VERSION','Use API '+api+'.','api');
    if(typeof q.op!=='string'||!Object.hasOwn(commands,q.op))input('OPERATION','Choose an operation from capabilities.','op');
    if(Object.hasOwn(q,'id')&&!validID(q.id))input('ID','Use a string of 1–96 characters.','id');
    const {positionals,options}=commands[q.op];
    for(const key of positionals)if(!Object.hasOwn(q,key))input('MISSING','Supply '+key+'.',key);
    for(const key of Object.keys(q)){
      if(['api','id','op'].includes(key))continue;
      const type=positionals.includes(key)?meta.fields[key]:Object.hasOwn(options,key)?options[key]:null;
      if(!type)input('FIELD','Unexpected field for '+q.op+'.',key.slice(0,80));
      const spec=defs[type],v=q[key];
      if(spec.enum&&!spec.enum.includes(v))input('VALUE','Choose '+spec.enum.join(', ')+'.',key);
      if(spec.type==='integer'&&(!Number.isInteger(v)||v<spec.minimum||v>spec.maximum))
        input('RANGE','Use an integer from '+spec.minimum+' to '+spec.maximum+'.',key);
      if(type==='flag'&&typeof v!=='boolean')input('VALUE','Use a boolean.',key);
      if(type==='point'&&(!Array.isArray(v)||v.length!==2||!v.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=[46,30][i])))
        input('TILE','Use an interior [x,y] point.',key);
      if(bytes(JSON.stringify(v)).length>limits.documentBytes)input('LIMIT','Document exceeds '+limits.documentBytes+' bytes.',key);
    }
    if(q.via&&q.avoid)input('CONFLICT','Choose either via or avoid.');
  }
  function checked(map){
    const report=L.check(map);
    if(!report.ok)throw Object.assign(Error('Rejected map'),{report});
    return report;
  }
  async function comparison(map,other){
    const a=checked(map),b=checked(other);
    return {before:{revision:await A.revision(map),steps:a.steps},after:{revision:await A.revision(other),steps:b.steps},
      ...A.diff(map,other)};
  }
  function simulate(kit,layout,{agents=defs.count.default,seed=defs.seed.default}){
    let wins=0,timeouts=0,turns=0;
    for(let i=0;i<agents;i++){
      const {p}=C.simulate(kit,layout,C.defaults,(seed+i)>>>0);
      if(p.status==='won')wins++;
      if(p.status==='limit')timeouts++;
      turns+=p.turn;
    }
    return {base:kit.base,seed,agents,settings:C.defaults,steps:kit.route.length,wins,
      losses:agents-wins-timeouts,timeouts,turns,winRate:wins/agents};
  }
  async function execute(q){
    const {op,map,target=defs.goal.default}=q;
    switch(op){
      case 'capabilities':return meta;
      case 'schema':return schema(q.name);
      case 'workbench':return (cjs?require('./workbench.js'):AgentWorkbench).review(q.review,{run,checkArgs,input,limits});
      case 'design':return (cjs?require('./design.js'):CampaignDesign).run(q.brief,q.validationSeed);
      case 'world':{
        if(q.format==='rainline'&&'journey' in q)input('CONFLICT','Rainline starts fresh. Use godot to replay a journey.');
        if(q.format!=='rainline'&&'seed' in q)input('CONFLICT','Choose rainline to set a terrain seed.');
        if(q.format!=='rainline'&&('terrain' in q||'preview' in q))input('CONFLICT','Terrain and preview require Rainline.');
        const report=(await Wld.prepare(q.world)).review(q.journey);
        if(q.format==='rainline')return (cjs?require('./campaign.js'):GodotCampaign).rainline(q.world,report,q.seed,q.terrain,q.preview);
        return q.format==='godot'?(cjs?require('./campaign.js'):GodotCampaign).asset(q.world,report):report;
      }
      case 'validate':return checked(map);
      case 'revision':return A.revision(map);
      case 'inspect':{
        const {width,height,steps,reachableCells,walkableCells,warnings}=checked(map);
        return {name:map.name,width,height,steps,reachableCells,walkableCells,warnings,
          sourceRevision:await A.revision(map),mapRevision:await A.revision(L.compile(map))};
      }
      case 'compile':checked(map);return L.compile(map);
      case 'compare':return comparison(map,q.other);
      case 'apply':{
        const next=await A.apply(map,q.patch);
        checked(next);
        // A repair can start from a structurally sound but unsolved map.
        return q.dryRun?{revision:await A.revision(next),...A.diff(map,next)}:next;
      }
      case 'export':
        if(q.summary){
          const info=(cjs?require('./exporter.js'):Exporter).summary(map,q.format||'phaseone');
          return {...info,mapRevision:await A.revision(L.compile(map))};
        }
        if(!q.format||q.format==='phaseone')return T.phaseOne(map);
        return (cjs?require('./exporter.js'):Exporter).asset(map,q.format);
      case 'review':return W.review(map,q.run);
    }
    const kit=await D.prepare(map);
    switch(op){
      case 'direct':return kit.suggest(q.style);
      case 'encounters':return kit.analyse(q.layout);
      case 'combat':{
        const game=C.replay(kit,q.combat);
        return {format:'le-result/1',base:kit.base,player:game.p,bots:game.bots};
      }
      case 'debrief':return B.analyse(kit,q.combat);
      case 'rewind':return B.inspect(kit,q.combat).prefix(q.turn);
    }
    const layout=Object.hasOwn(q,'layout')?kit.validate(q.layout):kit.suggest();
    switch(op){
      case 'simulate':return simulate(kit,layout,q);
      case 'balance':return C.balance(kit,layout,C.defaults,target);
      case 'pathfind':return P.analyse(kit,layout,C.defaults,
        q.via?{mode:'via',at:q.via}:q.avoid?{mode:'avoid',at:q.avoid}:null);
      case 'versus':return G.analyse(kit,layout,target,kit.validate(q.challenger));
      case 'evolve':return E.analyse(kit,layout,q);
      case 'prove':return G.analyse(kit,layout,target);
      case 'recommend':{
        const report=G.analyse(kit,layout,target);
        if(!report.improved)throw Object.assign(Error(report.reason),{issue:{code:'NO_IMPROVEMENT',message:report.reason}});
        return report.proposed;
      }
      default:throw Error('Missing operation handler.');
    }
  }
  const validID=id=>typeof id==='string'&&id.length>=1&&id.length<=96;
  async function run(request){
    let header={api,id:null,op:null};
    try{
      const q=snapshot(request);
      if(validID(q?.id))header.id=q.id;
      if(typeof q?.op==='string'&&Object.hasOwn(commands,q.op))header.op=q.op;
      checkArgs(q);
      const result=copy(await execute(q));
      if(!globalThis.crypto?.subtle)input('CRYPTO','Use Web Crypto on HTTPS, localhost or offline.');
      const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes(A.canonical({request:q,result})));
      const receipt=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      return {...header,ok:true,exit:0,result,receipt};
    }catch(e){
      if(e.report)return {...header,ok:false,exit:1,issues:e.report.issues,report:e.report};
      if(e.issue)return {...header,ok:false,exit:e.exit||1,issues:[e.issue]};
      return {...header,ok:false,exit:3,issues:[{code:'INTERNAL',message:'Unexpected engine failure.'}]};
    }
  }
  return Object.freeze({version:api,run,capabilities:()=>copy(meta)});
})();
if(typeof module!=='undefined')module.exports=LevelEdit;
else globalThis.LevelEdit=LevelEdit;
