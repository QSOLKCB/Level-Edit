// Apache-2.0 · A project carries original documents. Rebuild every derived state on open.
const Project=(()=>{
  const node=typeof module!=='undefined';
  const L=node?require('./engine.js'):Level;
  const A=node?require('./architect.js'):Architect;
  const D=node?require('./director.js'):Director;
  const P=node?require('./playtester.js'):Playtester;
  const C=node?require('./combat.js'):Combat;
  const W=node?require('./world.js'):WorldBuilder;
  const format='le-project/1',limit=999999,memberLimit=100000;
  const kinds=['source','director','walk','combat','world','journey'];
  const encoder=new TextEncoder();
  function check(ok,message){
    if(!ok)throw Error(message);
  }
  function exact(value,keys){
    return value&&typeof value==='object'&&!Array.isArray(value)&&
      Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
  }
  async function digest(bytes){
    const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function parse(text,path){
    try{return JSON.parse(text);}
    catch{throw Error(path+' contains invalid JSON.');}
  }
  async function verify(docs){
    check(Object.hasOwn(docs,'source'),'Missing source.json.');
    check(!Object.hasOwn(docs,'journey')||Object.hasOwn(docs,'world'),'A journey requires world.json.');
    const map=L.compile(docs.source);
    const sourceRevision=await A.revision(docs.source),mapRevision=await A.revision(map);
    const result={docs,map,sourceRevision,mapRevision,validation:L.check(map)};
    // Failed surveys and unfinished drafts can travel. Attached evidence still has to replay.
    for(const kind of kinds.slice(1)){
      if(!Object.hasOwn(docs,kind))continue;
      try{
        if(kind==='director'||kind==='combat')result.kit??=await D.prepare(map);
        if(kind==='director')result.kit.validate(docs.director);
        if(kind==='walk')result.walk=await P.review(map,docs.walk);
        if(kind==='combat')result.fight=C.replay(result.kit,docs.combat).p;
        if(kind==='world')result.worldKit=await W.prepare(docs.world);
        if(kind==='journey')result.campaign=result.worldKit.review(docs.journey);
      }catch(e){throw Error(kind+'.json · '+e.message);}
    }
    if(result.worldKit&&!result.campaign)result.campaign=result.worldKit.review();
    return result;
  }
  async function pack(input){
    check(Object.keys(input).every(k=>kinds.includes(k)),'Unknown project member.');
    const docs={},manifest=[],members=[];
    for(const kind of kinds){
      if(!Object.hasOwn(input,kind))continue;
      const path=kind+'.json',text=A.canonical(input[kind]),bytes=encoder.encode(text);
      check(bytes.length<=memberLimit,path+' exceeds 100,000 bytes.');
      docs[kind]=parse(text,path);
      members.push(text);
      manifest.push({path,bytes:bytes.length,sha256:await digest(bytes)});
    }
    const {sourceRevision,mapRevision}=await verify(docs);
    const file={format,sourceRevision,mapRevision,manifest,members};
    check(encoder.encode(JSON.stringify(file)+'\n').length<=limit,'Project must be smaller than 1,000,000 bytes.');
    return file;
  }
  async function open(bytes){
    check(bytes.byteLength<=limit,'Project must be smaller than 1,000,000 bytes.');
    const file=parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes),'Project');
    check(exact(file,['format','sourceRevision','mapRevision','manifest','members'])&&file.format===format,
      'Expected le-project/1. Use Import JSON for an individual map.');
    const {manifest,members}=file;
    check(Array.isArray(manifest)&&manifest.length<=kinds.length&&
      Array.isArray(members)&&manifest.length===members.length,'Missing or unexpected project members.');
    const docs={};
    for(const [i,entry] of manifest.entries()){
      check(exact(entry,['path','bytes','sha256']),'Invalid project manifest.');
      const kind=kinds.find(k=>k+'.json'===entry.path);
      check(kind,'Unexpected project path.');
      const {path}=entry,text=members[i];
      check(!Object.hasOwn(docs,kind),'Duplicate path · '+path);
      check(typeof text==='string','Missing text for '+path);
      const data=encoder.encode(text);
      check(data.length<=memberLimit,path+' exceeds 100,000 bytes.');
      check(data.length===entry.bytes&&await digest(data)===entry.sha256,'Checksum or length mismatch · '+path);
      docs[kind]=parse(text,path);
    }
    const result=await verify(docs);
    check(result.sourceRevision===file.sourceRevision,'Stale source revision.');
    check(result.mapRevision===file.mapRevision,'Stale compiled map revision.');
    return result;
  }
  return {open,pack,limit};
})();
if(typeof module!=='undefined')module.exports=Project;
