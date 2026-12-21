// QSOL-IMC · Apache-2.0. Optional loopback JSON API for local processes.
const http=require('node:http');
const api=require('../src/api.js');
const {tools}=require('./mcp.cjs');
const {limits,bridge,schemas}=api.capabilities();
const host='127.0.0.1';

function serve(port,parse){
  let authority;
  const server=http.createServer(async(req,res)=>{
    function send(status,data,headers={}){
      const body=JSON.stringify(data)+'\n';
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8',
        'Content-Length':Buffer.byteLength(body),'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff',...headers});
      res.end(body);
    }
    function reject(status,message,headers){
      req.resume();
      send(status,{error:message},headers);
    }
    try{
      // The editor never calls this endpoint. Keep it local to native clients.
      if(req.headers.host!==authority||req.headers.origin!==undefined||req.headers['sec-fetch-site']!==undefined)
        return reject(403,'Local clients only');
      const {url,method}=req;
      const name=schemas.find(key=>url==='/v1/schemas/'+key);
      if(url==='/v1/tools'||url==='/v1/capabilities'||name){
        if(method!=='GET')return reject(405,'Use GET',{Allow:'GET'});
        req.resume();
        if(url==='/v1/tools')return send(200,{api:api.version,tools});
        return send(200,await api.run(name?{api:api.version,op:'schema',name}:{api:api.version,op:'capabilities'}));
      }
      if(url!==bridge.request)return reject(404,'Unknown endpoint');
      if(method!=='POST')return reject(405,'Use POST',{Allow:'POST'});
      if(!/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(req.headers['content-type']||'')||
          req.headers['content-encoding']!==undefined)return reject(415,'Send UTF-8 application/json');
      if(Number(req.headers['content-length'])>limits.requestBytes)return reject(413,'Request too large');
      const parts=[];
      let length=0;
      for await(const part of req){
        length+=part.length;
        if(length>limits.requestBytes)return reject(413,'Request too large');
        parts.push(part);
      }
      let q;
      try{q=parse(Buffer.concat(parts));}catch{return reject(400,'Expected UTF-8 JSON');}
      const reply=await api.run(q);
      send([200,422,400,500][reply.exit],reply);
    }catch{
      if(!res.headersSent&&!res.destroyed)send(500,{error:'Bridge request failed'});
    }
  });
  server.on('error',()=>{
    console.error('Cannot listen on '+host+':'+port);
    process.exitCode=2;
  });
  server.listen(port,host,()=>{
    authority=host+':'+server.address().port;
    console.error('Level-Edit HTTP http://'+authority);
  });
}
module.exports={serve};
