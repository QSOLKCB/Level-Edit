// Shared by the offline editor and CLI. A revision identifies the entire source document.
const Architect = (() => {
  const engine=typeof module!=='undefined'?require('./engine.js'):Level;
  const copy=value=>JSON.parse(JSON.stringify(value));
  function expect(ok,message,code='PATCH'){
    if(!ok)throw Object.assign(new Error(message),{issue:{code,message}});
  }
  function canonical(value){
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>
      JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  async function revision(source){
    engine.compile(source);
    const bytes=new TextEncoder().encode(canonical(source));
    expect(globalThis.crypto?.subtle,'Revision checks need Web Crypto. Open the standalone file, localhost or HTTPS.','CRYPTO');
    const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function setTile(source,x,y,tile){
    const plan=source.format==='plan/1';
    const [w,h]=plan?source.size:[source.rows[0].length,source.rows.length];
    expect(Number.isInteger(x)&&Number.isInteger(y)&&x>0&&x<w-1&&y>0&&y<h-1,'Choose an interior tile.','BOUNDS');
    expect((plan&&tile===null)||(typeof tile==='string'&&tile.length===1&&engine.tiles.includes(tile)),
      'Expected a tile symbol or null to remove a plan mark.','TILE');
    if(plan){
      const i=source.marks.findIndex(m=>m[0]===x&&m[1]===y);
      if(tile===null){if(i>=0)source.marks.splice(i,1);}
      else source.marks[i<0?source.marks.length:i]=[x,y,tile];
    }else{
      const row=source.rows[y];
      source.rows[y]=row.slice(0,x)+tile+row.slice(x+1);
    }
  }
  // Paint only the changed cells. Restore the underlying floor/wall by removing a mark.
  function paint(source,rows){
    if(source.format==='le/1')return {...source,rows:rows.slice()};
    const next=copy(source), before=engine.compile(source).rows;
    const floor=engine.compile({...source,marks:[]}).rows;
    rows.forEach((row,y)=>{
      for(let x=0;x<row.length;x++)if(row[x]!==before[y][x])
        setTile(next,x,y,row[x]===floor[y][x]?null:row[x]);
    });
    expect(next.marks.length<=256,'Stroke cancelled. Plan limit is 256 marks. Export and import the tile map to continue painting.','LIST');
    return next;
  }
  function edit(source,ops){
    expect(Array.isArray(ops)&&ops.length>=1&&ops.length<=64,'Use 1–64 operations.');
    const next=copy(source);
    for(const [i,op] of ops.entries()){
      expect(Array.isArray(op),'Expected an array at ops['+i+'].');
      const [kind,index,value,tile]=op;
      if(kind==='tile'&&op.length===4)setTile(next,index,value,tile);
      else if(kind==='name'&&op.length===2)next.name=index;
      else{
        expect((kind==='room'||kind==='link')&&op.length===3,'Unknown operation or wrong length at ops['+i+'].');
        expect(kind!=='link'||next.format==='plan/1','Links require an editable plan.');
        const entries=kind==='room'?(next.rooms??=[]):next.links;
        expect(Number.isInteger(index)&&index>=0&&index<=entries.length,'Invalid '+kind+' index at ops['+i+'].');
        if(value===null){
          expect(index<entries.length,'Cannot remove a missing '+kind+'.');
          entries.splice(index,1);
        }else{
          expect(Array.isArray(value),'Use a tuple or null at ops['+i+'].');
          entries[index]=value.slice();
        }
      }
    }
    engine.compile(next);
    expect(new TextEncoder().encode(JSON.stringify(next)).length<=100000,'The revised document exceeds 100,000 bytes.');
    return next;
  }
  async function apply(source,patch){
    expect(patch?.format==='patch/1'&&Object.keys(patch).sort().join(',')==='base,format,ops',
      'Expected patch/1 with exactly format, base and ops.');
    expect(typeof patch.base==='string'&&/^[0-9a-f]{64}$/.test(patch.base),'Expected a 64-character base revision.');
    const original=copy(source), candidate=copy(patch);
    expect(candidate.base===await revision(original),'Stale patch. The source changed. Request a fresh patch from the current plan.','STALE');
    return edit(original,candidate.ops);
  }
  function diff(a,b){
    const old=engine.compile(a),next=engine.compile(b),cells=[],rooms=[];
    const n=Math.max(old.rows.length,next.rows.length);
    for(let y=0;y<n;y++){
      const left=old.rows[y]||'',right=next.rows[y]||'';
      for(let x=0;x<Math.max(left.length,right.length);x++){
        if(left[x]!==right[x])cells.push([x,y,left[x]??null,right[x]??null]);
      }
    }
    for(let i=0;i<Math.max(old.rooms?.length||0,next.rooms?.length||0);i++){
      const from=old.rooms?.[i]??null,to=next.rooms?.[i]??null;
      if(canonical(from)!==canonical(to))rooms.push([i,from,to]);
    }
    const changed=['format','name','size','links','marks','survey'].filter(k=>canonical(a[k])!==canonical(b[k]));
    return {cells,rooms,changed};
  }
  const contract=`Return one patch/1 JSON object only. Copy the supplied base digest exactly. Never change the rules.
Use {"format":"patch/1","base":"<64 hex>","ops":[["tile",x,y,"#"]]} with 1–64 operations in order.
["tile",x,y,symbol] sets a single tile, null removes an explicit plan mark. Move markers by clearing the old tile and setting the new one.
["room",index,[x,y,width,height,"Name"]] or ["link",index,[x1,y1,x2,y2]] replaces a zero-based entry. Index equal to current length appends, null instead of a tuple deletes and shifts later indices. Rooms have unique names, 1–32 characters. Links require plan/1. On le/1 rooms only label the existing grid.
["name","Level name"] renames the level. No other operations. Keep the route solvable and all survey rules passing.`;
  return {canonical,revision,paint,edit,apply,diff,contract};
})();
if(typeof module!=='undefined')module.exports=Architect;
