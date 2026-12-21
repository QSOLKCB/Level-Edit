// QSOL-IMC · Apache-2.0. MCP tools use the public API and take documents only.
const api=require('../src/api.js');
const {defs,schema,meta}=require('../src/contracts.js');
const {protocols,frameBytes}=meta.bridge;
const [modern,...legacy]=protocols;
const prefix='io.modelcontextprotocol/';
const serverInfo={name:'level-edit',version:meta.cli};
const capabilities={tools:{}};
const cache={ttlMs:0,cacheScope:'private'};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);

// Project each request alternative into one standalone input schema. Keep the
// operation implicit in the tool name and include only reachable definitions.
const tools=defs.request.oneOf.map(request=>{
  const {api:version,op,id,...fields}=request.properties;
  const properties={id,...fields},$defs={};
  for(const field of Object.values(fields)){
    Object.assign($defs,schema(field.$ref.slice(8)).$defs);
  }
  const inputSchema={...request,properties,required:request.required.slice(2),$defs};
  return {name:'level_edit_'+op.const,description:meta.commands[op.const].description,
    inputSchema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}};
});
const operations=new Map(tools.map(t=>[t.name,t.name.slice('level_edit_'.length)]));
const fault=(id,code,message,data)=>({jsonrpc:'2.0',id,error:{code,message,...(data?{data}:{})}});

function session(){
  let phase='new';
  return async function dispatch(q){
    if(!object(q)||q.jsonrpc!=='2.0'||typeof q.method!=='string'||
       Object.hasOwn(q,'result')||Object.hasOwn(q,'error'))return fault(null,-32600,'Invalid request');
    const {method,id,params={}}=q;
    if(!Object.hasOwn(q,'id')){
      if(method==='notifications/initialized'&&phase==='starting'&&object(params))phase='ready';
      return; // Never acknowledge notifications.
    }
    if(typeof id!=='string'&&!Number.isSafeInteger(id))return fault(null,-32600,'Invalid request ID');
    const invalid=message=>fault(id,-32602,message);
    if(!object(params))return invalid('Expected named parameters');
    const metadata=params._meta??{};
    if(!object(metadata))return invalid('Invalid metadata');
    const version=metadata[prefix+'protocolVersion'];
    const current=version!==undefined;
    const ok=result=>({jsonrpc:'2.0',id,result:current?
      {resultType:'complete',_meta:{[prefix+'serverInfo']:serverInfo},...result}:result});
    if(current){
      if(version!==modern)return fault(id,-32022,'Unsupported protocol version',{supported:protocols,requested:version});
      if(!object(metadata[prefix+'clientCapabilities']))return invalid('Supply client capabilities');
      if(method==='server/discover')return ok({supportedVersions:protocols,capabilities,...cache});
    }else if(method==='initialize'){
      if(phase!=='new')return fault(id,-32600,'Already initialized');
      if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||
          !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||
          typeof params.clientInfo.version!=='string')return invalid('Expected protocolVersion, capabilities and clientInfo');
      phase='starting';
      return ok({protocolVersion:legacy.includes(params.protocolVersion)?params.protocolVersion:legacy[0],
        serverInfo,capabilities});
    }
    if(method==='ping')return ok({});
    if(!current&&phase!=='ready')return fault(id,-32002,'Initialize the session first');
    if(method==='tools/list'){
      if(params.cursor!==undefined)return invalid('Single page. Omit cursor');
      return ok({tools,...(current?cache:{})});
    }
    if(method!=='tools/call')return fault(id,-32601,'Method not found');
    const op=operations.get(params.name);
    if(!op)return invalid('Unknown tool. Use tools/list');
    const {arguments:args={}}=params;
    if(!object(args)||Object.hasOwn(args,'api')||Object.hasOwn(args,'op'))
      return invalid('Supply an arguments object without api or op');
    // JSON-RPC correlation must never affect a Level-Edit receipt.
    const reply=await api.run({api:api.version,op,...args});
    return ok({content:[{type:'text',text:JSON.stringify(reply)}],structuredContent:reply,isError:!reply.ok});
  };
}

async function serve(lines,parse,send){
  const dispatch=session();
  for await(const line of lines('-',frameBytes)){
    if(!line){await send(fault(null,-32600,'MCP frame exceeds '+frameBytes+' bytes'));continue;}
    let q;
    try{q=parse(line);}catch{await send(fault(null,-32700,'Parse error'));continue;}
    const response=await dispatch(q);
    if(response)await send(response);
  }
}
module.exports={tools,serve};
