// Apache-2.0 · QSOL-IMC. Same data contract and movement model in the editor and CLI.
const Level = (() => {
  const tiles = '#.~SEabAB';
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  const compass = 'NESW';
  const bit = t => t === 'a' ? 1 : t === 'b' ? 2 : 0;
  const integer = Number.isInteger;
  const contract = `Create one original level. Return only a JSON object, without Markdown or code.
Use {"format":"le/1","name":"...","rows":["#####","#S.E#","#####"]} for a tile map.
Or use {"format":"plan/1","name":"...","size":[9,7],"rooms":[[1,1,3,5],[5,1,3,5]],"links":[[3,3,5,3]],"marks":[[1,3,"S"],[3,1,"a"],[4,3,"A"],[7,3,"E"]]}.
Coordinates are zero-based x east, y south. Width 5–48, height 3–32. Keep the outside ring solid #. Name 1–52 characters.
Plans start solid. Rooms [x,y,width,height] carve floor, then links [x1,y1,x2,y2] carve straight horizontal or vertical lines including both ends. Use multiple links for bends. Finally marks [x,y,tile] override distinct interior cells. All arrays are required, up to 256 entries each.
# wall, . floor, ~ impassable magma, exactly one S start and E exit. Optional a and b are unique relays. A and B are gates, each needs its matching relay. Multiple gates allowed.
Walk one cardinal cell at a time. Stepping on a relay permanently opens its gates. E blocks passage until every placed relay is active. Allow backtracking. Give a valid route to E. Avoid isolated floor and unintended shortcuts. No external references or scripts.`;

  function requireThat(condition, code, message, details = {}) {
    if (!condition) throw Object.assign(new Error(message), {issue:{code,message,...details}});
  }
  function compile(input) {
    requireThat(input && typeof input === 'object' && !Array.isArray(input),'TYPE','Expected a JSON object.');
    const {format,name} = input;
    const plan = format === 'plan/1';
    requireThat(plan || format === 'le/1','FORMAT','Use le/1 or plan/1.');
    const fields = plan ? ['format','name','size','rooms','links','marks'] : ['format','name','rows'];
    for (const key of Object.keys(input)) requireThat(fields.includes(key),'FIELD','Unknown field: '+key.slice(0,50));
    requireThat(typeof name === 'string' && name.trim() && name.length <= 52 && !/[\x00-\x1f]/.test(name),
      'NAME','Use a name of 1–52 characters on one line.');
    const {rows,size} = input;
    if (plan) requireThat(Array.isArray(size) && size.length === 2,'SIZE','Expected size [width,height].');
    else requireThat(Array.isArray(rows) && typeof rows[0] === 'string','ROWS','Expected rows of text.');
    const [w,h] = plan ? size : [rows[0].length,rows.length];
    requireThat(integer(w) && integer(h) && w>=5 && w<=48 && h>=3 && h<=32,
      'SIZE','Width must be 5–48 and height 3–32.');
    const interior = (x,y) => integer(x) && integer(y) && x>0 && x<w-1 && y>0 && y<h-1;
    let result = rows;
    if (plan) {
      const grid = Array.from({length:h},()=>Array(w).fill('#'));
      const seen = new Set();
      for (const field of ['rooms','links','marks']) {
        const items = input[field];
        requireThat(Array.isArray(items) && items.length<=256,'LIST',field+' must be an array of up to 256 entries.');
        items.forEach((item,i)=>{
          const path = field+'['+i+']', mark = field==='marks';
          requireThat(Array.isArray(item) && item.length===(mark?3:4),'TUPLE','Invalid tuple at '+path,{path});
          const [x,y,a,b] = item;
          requireThat(interior(x,y),'BOUNDS',path+' must start inside the border.',{path});
          if (mark) {
            requireThat(typeof a==='string' && a.length===1 && tiles.includes(a),'TILE','Bad tile at '+path,{path,x,y});
            const p = y*w+x;
            requireThat(!seen.has(p),'OVERLAP','Duplicate mark at '+path,{path,x,y});
            seen.add(p); grid[y][x]=a;
          } else {
            const room=field==='rooms';
            requireThat(integer(a) && integer(b) && (room ? a>0 && b>0 : x===a || y===b),
              'SHAPE',room?'Use positive room dimensions at '+path:'Use an axis-aligned link at '+path,{path});
            const u=room?x+a-1:a, v=room?y+b-1:b;
            requireThat(interior(u,v),'BOUNDS',path+' crosses the border.',{path});
            for(let j=Math.min(y,v);j<=Math.max(y,v);j++)
              grid[j].fill('.',Math.min(x,u),Math.max(x,u)+1);
          }
        });
      }
      result=grid.map(r=>r.join(''));
    }
    result.forEach((row,y)=>{
      requireThat(typeof row==='string' && row.length===w,'WIDTH','Row '+y+' must have '+w+' cells.',{y});
      for(let x=0;x<w;x++){
        requireThat(tiles.includes(row[x]),'TILE','Unknown tile at '+x+', '+y+'.',{x,y});
        requireThat(interior(x,y) || row[x]==='#','BORDER','Close the border at '+x+', '+y+'.',{x,y});
      }
    });
    return {format:'le/1',name:name.trim(),rows:result.slice()};
  }

  function world(level) {
    const cells=level.rows.join(''), w=level.rows[0].length, h=level.rows.length;
    const need=(cells.includes('a')?1:0)|(cells.includes('b')?2:0);
    return {cells,w,h,need,start:cells.indexOf('S'),exit:cells.indexOf('E')};
  }
  function blocked(t,mask,need) {
    return !t || t==='#' || t==='~' || (t==='A' && !(mask&1)) ||
      (t==='B' && !(mask&2)) || (t==='E' && mask!==need);
  }
  function move(g,pos,mask,d) {
    const [dx,dy]=directions[d], next=pos+dx+dy*g.w, t=g.cells[next];
    return blocked(t,mask,g.need) ? null : {pos:next,mask:mask|bit(t)};
  }
  function check(input) {
    let level;
    try { level=compile(input); }
    catch(e) { if(!e.issue) throw e; return {ok:false,issues:[e.issue]}; }
    const g=world(level), {cells,w,h,start,exit}=g;
    const point=p=>({x:p%w,y:Math.floor(p/w)});
    const issues=[],warnings=[];
    function issue(code,message,p=-1) { issues.push({code,message,...(p<0?{}:point(p))}); }
    for(const t of 'SEab'){
      const first=cells.indexOf(t), last=cells.lastIndexOf(t);
      if(first<0 && 'SE'.includes(t)) issue('MISSING','Place one '+t+'.');
      if(last!==first) issue('DUPLICATE','Keep only one '+t+'.',last);
      const door=t.toUpperCase();
      if(bit(t) && first<0 && cells.includes(door)) issue('NO_RELAY','Gate '+door+' requires relay '+t+'.',cells.indexOf(door));
    }
    const report={ok:false,width:w,height:h,issues,warnings,route:null};
    if(issues.length) return report;

    // A position visited before unlocking a gate must be revisited with the new mask.
    const n=cells.length, parent=new Int32Array(n*4).fill(-1), via=new Uint8Array(n*4);
    const queue=[start], visited=new Set([start]);
    parent[start]=start;
    let end=-1;
    for(let i=0;i<queue.length;i++){
      const id=queue[i], pos=id%n, mask=Math.floor(id/n);
      if(pos===exit){ if(end<0) end=id; continue; }
      for(let d=0;d<4;d++){
        const next=move(g,pos,mask,d);
        if(!next) continue;
        const key=next.pos+next.mask*n;
        if(parent[key]!==-1) continue;
        parent[key]=id; via[key]=d; queue.push(key); visited.add(next.pos);
      }
    }
    report.exploredStates=queue.length;
    report.reachableCells=visited.size;
    report.walkableCells=cells.replace(/[#~]/g,'').length;
    for(const t of 'ab'){
      const p=cells.indexOf(t);
      if(p>=0 && !visited.has(p)) issue('RELAY_BLOCKED','Reach '+t+' before opening '+t.toUpperCase()+'. Check walls and gates.',p);
    }
    if(end<0) issue('EXIT_BLOCKED','No route to E with all relays active.',exit);
    else {
      let s='';
      for(let id=end;id!==start;id=parent[id]) s=compass[via[id]]+s;
      report.route=s;report.steps=s.length;report.ok=true;
    }
    const count=report.walkableCells-visited.size;
    if(count){
      const p=Array.from(cells).findIndex((t,i)=>!'#~'.includes(t)&&!visited.has(i));
      warnings.push({code:'ISOLATED',message:count+' unvisited cell'+(count===1?'':'s')+' before completion.',...point(p)});
    }
    return report;
  }
  return {contract,compile,check,world,move,blocked,bit,compass,directions,tiles};
})();
if(typeof module !== 'undefined') module.exports=Level;
