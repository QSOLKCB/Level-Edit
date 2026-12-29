// QSOL-IMC · Apache-2.0. One command table drives discovery, CLI parsing and request schemas.
const InterfaceContracts=(()=>{
  const api='1.0.0',cli='2.8.0';
  const limits={documentBytes:100000,requestBytes:512000,agents:1000};
  const commands={};
  function define(op,description,positionals=[],options={}){
    commands[op]={description,positionals,options};
  }
  const standard={layout:'director'},trial={...standard,target:'goal'};
  define('capabilities','Discover operations, input formats, limits and exit codes.');
  define('schema','Read a self-contained JSON Schema.',['name']);
  define('validate','Check structure, reachability and survey constraints.',['map']);
  define('inspect','Summarise a checked map and both revision digests.',['map']);
  define('compile','Convert a checked plan to le/1.',['map']);
  define('revision','Hash the editable source, including its survey.',['map']);
  define('apply','Apply a revision-bound patch to a copy.',['map','patch'],{dryRun:'flag'});
  define('compare','Compare two checked sources and their shortest routes.',['map','other']);
  define('export','Export a checked map or summarise the selected target and its limitations.',['map'],{format:'exportFormat',summary:'flag'});
  define('review','Review an accepted walk.',['map','run']);
  define('direct','Suggest a deterministic encounter layout.',['map'],{style:'style'});
  define('encounters','Analyse pressure and cover for a layout.',['map','layout']);
  define('combat','Replay a combat recording.',['map','combat']);
  define('debrief','Inspect combat turns and agent comparisons.',['map','combat']);
  define('rewind','Export a recording through a live turn.',['map','combat','turn']);
  define('pathfind','Compare distinct Pathfinder routes on paired seeds.',['map'],{...standard,via:'point',avoid:'point'});
  define('simulate','Run consecutive seeds on the shortest route.',['map'],{...standard,agents:'count',seed:'seed'});
  define('balance','Search power and armour settings.',['map'],trial);
  define('prove','Test the best single encounter edit.',['map'],trial);
  define('evolve','Compare encounter trade-offs on held-out seeds.',['map'],
    {...trial,pace:'pace',generations:'generations',seed:'evolutionSeed'});
  define('recommend','Return an improved Director layout or NO_IMPROVEMENT.',['map'],trial);
  define('versus','Compare two layouts on paired agents.',['map','layout','challenger'],{target:'goal'});

  define('world','Verify a campaign, export a tactical journey or preview and export seeded Rainline sites.',['world'],
    {journey:'journey',format:'worldFormat',seed:'rainSeed',terrain:'terrain',preview:'flag'});
  const design={first:101,count:6,holdout:24};
  define('design','Rank campaigns within the trial budget, then test the winner on 24 separate agents.',['brief'],
    {validationSeed:'validationSeed'});
  define('workbench','Capture or verify a local repair or design review.',['review']);
  const fields={review:'review',brief:'brief',world:'world',name:'schemaName',map:'source',other:'source',patch:'patch',run:'run',layout:'director',
    challenger:'director',combat:'combat',turn:'turn'};
  const formats={workbench:'le-workbench/1',brief:'le-brief/1',expedition:'le-expedition/1',combatWorld:'le-world/2',combatJourney:'le-journey/2',world:'le-world/1',journey:'le-journey/1',plan:'plan/1',level:'le/1',patch:'patch/1',director:'le-director/1',run:'le-run/1',combat:'le-combat/1'};
  const schemas=[...Object.keys(formats),'source','request','response'];
  const exitCodes={0:'success',1:'rejected',2:'input',3:'internal'};
  const meta={api,cli,offline:true,deterministic:true,formats,schemas,limits,exitCodes,
    operations:Object.keys(commands),commands,fields,
    transport:{request:'One JSON request from a file or stdin',batch:'One request per line, replies in order'},
    bridge:{guide:'BRIDGE.md',stdio:'mcp',http:'http',host:'127.0.0.1',port:7315,request:'/v1/request',
      tools:'/v1/tools',protocols:['2026-07-28','2025-11-25','2025-06-18','2025-03-26','2024-11-05'],
      frameBytes:limits.requestBytes+8192},
    factory:{format:'le-factory/1',modes:['generate','simulate','requests'],
      commands:['factory run','factory benchmark'],schema:'schemas/factory.json',example:'examples/factory.json',guide:'FACTORY.md'},
    worldTargets:{godot:'zip',rainline:'zip'},exportTargets:{phaseone:'phaseone/1',godot:'tscn',three:'mjs',glb:'glb'},
    flags:['--asset','--json','--compact','--raw','--help','--version']};
  const ref=name=>({$ref:'#/$defs/'+name});
  const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
  const str=(minLength,maxLength,pattern)=>({type:'string',minLength,maxLength,pattern});
  const arr=(items,minItems,maxItems)=>({type:'array',items,minItems,maxItems});
  const tuple=(...prefixItems)=>({type:'array',prefixItems,items:false,minItems:prefixItems.length});
  const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
  const literal=value=>({const:value});
  const one=(...oneOf)=>({oneOf});
  const X=int(1,46),Y=int(1,30),rect=tuple(X,Y,X,Y),link=tuple(X,Y,X,Y);
  const hash=str(64,64,'^[a-f0-9]{64}$'),title=str(1,52,'^(?!.*[\\u0000-\\u001f])(?=.*\\S)');
  const label=str(1,32,'^(?!.*[\\u0000-\\u001f\\u007f\\u2028\\u2029])\\S(?:.*\\S)?$');
  const tile={enum:[...'#.~SEabAB']},point=tuple(X,Y);
  const room=one(rect,tuple(X,Y,X,Y,label));
  const common={name:title,rooms:arr(room,0,256),survey:obj({minSteps:int(0,6144),
    optionalRooms:{...arr(rect,0,8),uniqueItems:true},checkpoints:{...arr(point,0,8),uniqueItems:true}},[])};
  const unit=obj({kind:{enum:['runner','sentry','heavy']},path:{...arr(point,1,32),uniqueItems:true},wake:int(1,8)},['kind','path']);
  const walk=str(0,16384,'^[NESW]*$');
  const id=str(1,96),op={enum:meta.operations};
  const issue={type:'object',required:['code','message'],properties:{code:{type:'string'},message:{type:'string'}}};
  const envelope={api:literal(api),id:one(id,{type:'null'}),op:one(op,{type:'null'})};
  const levelId=str(1,20,'^[a-z][a-z0-9-]*$');
  const defs={
    review:one(ref('reviewRequest'),ref('workbench')),
    reviewRequest:one(
      obj({api:literal(api),id,op:literal('apply'),map:ref('source'),patch:ref('patch'),dryRun:literal(false)}),
      obj({api:literal(api),id,op:literal('design'),brief:ref('brief'),validationSeed:ref('validationSeed')})),
    workbench:obj({format:literal(formats.workbench),request:ref('reviewRequest'),
      steps:arr(one(obj({id,op,exit:literal(0),receipt:hash}),
        obj({id,op,exit:literal(1),issues:arr(issue,1)})),1,6),evidence:{type:'object'}}),
    brief:obj({format:literal(formats.brief),name:title,seed:int(0,4294967295),
      stages:int(2,4),size:{enum:['compact','standard','large']},minSteps:int(0,6144),
      target:{enum:[35,65,90]},style:{enum:['light','standard','intense']},budget:int(1,12)}),
    expedition:obj({format:literal(formats.expedition),world:ref('combatWorld'),journey:ref('combatJourney')}),
    world:one(ref('travelWorld'),ref('combatWorld')),
    journey:one(ref('travelJourney'),ref('combatJourney')),
    combatWorld:obj({format:literal(formats.combatWorld),name:title,start:levelId,finish:levelId,
      levels:arr(obj({id:levelId,pass:{...title,maxLength:24},map:ref('source'),layout:ref('director')}),2,8),
      links:arr(obj({from:levelId,to:levelId,requires:{...arr(levelId,0,8),uniqueItems:true}}),1,56)}),
    combatJourney:obj({format:literal(formats.combatJourney),base:hash,
      legs:arr(obj({level:levelId,actions:str(0,80000,'^(?:[NESW.rq12]|[stx][0-9ab])*$')}),1,256)}),
    travelWorld:obj({format:literal(formats.world),name:title,start:levelId,finish:levelId,
      levels:arr(obj({id:levelId,pass:{...title,maxLength:24},map:ref('source')}),2,8),
      links:arr(obj({from:levelId,to:levelId,requires:{...arr(levelId,0,8),uniqueItems:true}}),1,56)}),
    travelJourney:obj({format:literal(formats.journey),base:hash,
      legs:arr(obj({level:levelId,walk:{...walk,maxLength:80000}}),1,256)}),
    plan:obj({format:literal(formats.plan),...common,size:tuple(int(5,48),int(3,32)),
      links:arr(link,0,256),marks:arr(tuple(X,Y,tile),0,256)},['format','name','size','rooms','links','marks']),
    level:obj({format:literal(formats.level),...common,rows:arr(str(5,48,'^[#.~SEabAB]+$'),3,32)},['format','name','rows']),
    source:one(ref('plan'),ref('level')),
    patch:obj({format:literal(formats.patch),base:hash,ops:arr(one(
      tuple(literal('name'),title),tuple(literal('tile'),X,Y,one(tile,literal(null))),
      tuple(literal('room'),int(0,255),one(room,literal(null))),
      tuple(literal('link'),int(0,255),one(link,literal(null)))),1,64)}),
    director:obj({format:literal(formats.director),base:hash,units:arr(unit,0,12),zones:arr(rect,0,8)}),
    combat:obj({format:literal(formats.combat),layout:ref('director'),settings:obj({power:int(50,200),armour:int(50,200)}),
      actions:str(0,16384,'^(?:[NESW.rq]|[stx][0-9ab])*$')}),
    run:obj({format:literal(formats.run),base:hash,origin:{enum:['manual','auto','mixed','example']},plan:walk,route:walk}),
    schemaName:{enum:schemas},point,turn:int(0,8191),flag:{type:'boolean'},worldFormat:{enum:['godot','rainline']},rainSeed:{...int(0,4294967295),default:21021},exportFormat:{enum:['phaseone','godot','three','glb'],default:'phaseone'},
    style:{enum:['light','standard','intense'],default:'standard'},goal:{enum:[35,65,90],default:65},
    pace:{...int(0,100),default:25},generations:{...int(1,6),default:3},
    evolutionSeed:{...int(0,4294967295),default:42},
    terrain:{enum:['classic','watershed'],default:'classic'},
    validationSeed:{...int(0,4294967295),default:design.first+10000,
      not:int(design.first-design.holdout+1,design.first+design.count-1)},
    seed:{...int(0,4294967295),default:1},count:{...int(1,limits.agents),default:24},
    request:one(...Object.entries(commands).map(([key,{positionals,options}])=>{
      const props={api:literal(api),op:literal(key),id};
      for(const arg of positionals)props[arg]=ref(fields[arg]);
      for(const [arg,type] of Object.entries(options))props[arg]=ref(type);
      const schema=obj(props,['api','op',...positionals]);
      if(key==='pathfind')schema.not={required:['via','avoid']};
      if(key==='world'){
        schema.if={required:['format'],properties:{format:literal('rainline')}};
        schema.then={not:{required:['journey']}};
        schema.else={not:{anyOf:['seed','terrain','preview'].map(key=>({required:[key]}))}};
      }
      return schema;
    })),
    response:one(obj({...envelope,op,ok:literal(true),exit:literal(0),result:{},receipt:hash}),
      obj({...envelope,ok:literal(false),exit:int(1,3),issues:{type:'array',items:issue,minItems:1},report:{}},
        ['api','op','id','ok','exit','issues']))
  };
  // Only include reachable definitions so a single schema stays small offline.
  function schema(name){
    const found={};
    function visit(key){
      if(Object.hasOwn(found,key))return;
      found[key]=defs[key];
      JSON.stringify(defs[key],(k,v)=>{
        if(k==='$ref')visit(v.slice('#/$defs/'.length));
        return v;
      });
    }
    visit(name);
    return {$schema:'https://json-schema.org/draft/2020-12/schema',title:'Level-Edit '+api+' · '+name,...ref(name),$defs:found};
  }
  return {meta,defs,schema,design};
})();
if(typeof module!=='undefined')module.exports=InterfaceContracts;
