// QSOL-IMC · Apache-2.0. Classic browser script or CommonJS entry point.
(function expose(api){
  'use strict';
  const version='1.0.0';
  if(api?.version!==version)throw Error('LevelEditSDK requires Level-Edit API '+version);

  class LevelEditError extends Error{
    constructor(reply){
      super(reply.issues[0].message);
      this.name='LevelEditError';
      this.code=reply.issues[0].code;
      this.issues=reply.issues;
      this.reply=reply;
    }
  }
  function unwrap(reply){
    if(!reply.ok)throw new LevelEditError(reply);
    return reply.result;
  }
  function snapshot(value){
    return JSON.parse(JSON.stringify(value,(_,v)=>{
      if(!['object','number','string','boolean'].includes(typeof v)||
          typeof v==='number'&&!Number.isFinite(v))throw TypeError('Expected finite JSON data.');
      return v;
    }));
  }
  function bind(fields,fixed){
    if(!fields||typeof fields!=='object'||Array.isArray(fields))throw TypeError('Expected options object.');
    for(const key of Object.keys(fixed)){
      if(Object.hasOwn(fields,key))throw TypeError('Cannot override '+key+'.');
    }
    return {...fields,...fixed};
  }
  class Client{
    factory(job,options){
      const engine=typeof module!=='undefined'?require('../../src/factory.js'):globalThis.LevelFactory;
      return engine.run(job,options);
    }
    benchmark(job,options){
      const engine=typeof module!=='undefined'?require('../../src/factory.js'):globalThis.LevelFactory;
      return engine.benchmark(job,options);
    }
    run(request){return api.run(request);}
    request(op,fields={}){return this.run(bind(fields,{api:version,op}));}
    async call(op,fields={}){return unwrap(await this.request(op,fields));}
    capabilities(){return this.call('capabilities');}
    schema(name){return this.call('schema',{name});}
    workbench(review){return this.call('workbench',{review});}
    design(brief,options={}){return this.call('design',bind(options,{brief}));}
    rainline(world,seed=21021,options={}){
      return this.call('world',bind(options,{world,format:'rainline',seed}));
    }
    godotCampaign(world,journey){
      return this.call('world',{world,format:'godot',...(journey===undefined?{}:{journey})});
    }
    world(world,journey){
      return this.call('world',journey===undefined?{world}:{world,journey});
    }
    level(source){return new Level(source,this);}
    async batch(requests){
      // Snapshot the entire batch before the first await. Keep rejected rows.
      const queue=snapshot(Array.from(requests)),replies=[];
      for(const q of queue)replies.push(await this.run(q));
      return replies;
    }
  }

  class Level{
    #source;
    #client;
    constructor(source,client=new Client()){
      this.#source=snapshot(source);
      this.#client=client;
    }
    static fromJSON(text,client){return new Level(JSON.parse(text),client);}
    static async load(path,client){
      const {readFile}=await import('node:fs/promises');
      const bytes=await readFile(path);
      return Level.fromJSON(new TextDecoder('utf-8',{fatal:true}).decode(bytes),client);
    }
    get source(){return snapshot(this.#source);}
    toJSON(){return this.source;}
    request(op,options={}){
      return this.#client.request(op,bind(options,{map:this.#source}));
    }
    async call(op,options={}){return unwrap(await this.request(op,options));}
    validate(){return this.call('validate');}
    inspect(){return this.call('inspect');}
    compile(){return this.call('compile');}
    revision(){return this.call('revision');}
    async patch(ops){
      const changes=snapshot(ops);
      return {format:'patch/1',base:await this.revision(),ops:changes};
    }
    preview(patch){return this.call('apply',{patch,dryRun:true});}
    async apply(patch){return this.#client.level(await this.call('apply',{patch}));}
    compare(other){return this.call('compare',{other:other instanceof Level?other.source:other});}
    export(options){return this.call('export',options);}
    review(run){return this.call('review',{run});}
    direct(options){return this.call('direct',options);}
    encounters(layout){return this.call('encounters',{layout});}
    combat(combat){return this.call('combat',{combat});}
    debrief(combat){return this.call('debrief',{combat});}
    rewind(combat,turn){return this.call('rewind',{combat,turn});}
    pathfind(options){return this.call('pathfind',options);}
    simulate(options){return this.call('simulate',options);}
    balance(options){return this.call('balance',options);}
    evolve(options){return this.call('evolve',options);}
    prove(options){return this.call('prove',options);}
    recommend(options){return this.call('recommend',options);}
    versus(layout,challenger,options={}){
      return this.call('versus',bind(options,{layout,challenger}));
    }
  }

  const sdk=Object.freeze({version,Client,Level,LevelEditError});
  if(typeof module!=='undefined')module.exports=sdk;
  else globalThis.LevelEditSDK=sdk;
})(typeof module!=='undefined'?require('../../src/api.js'):globalThis.LevelEdit);
