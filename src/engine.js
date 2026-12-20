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
Plans start solid. Rooms [x,y,width,height] or [x,y,width,height,"Unique name"] carve floor, then links [x1,y1,x2,y2] carve straight horizontal or vertical lines including both ends. Use multiple links for bends. Finally marks [x,y,tile] override distinct interior cells. All arrays are required, up to 256 entries each.
# wall, . floor, ~ impassable magma, exactly one S start and E exit. Optional a and b are unique relays. A and B are gates, each needs its matching relay. Multiple gates allowed.
Walk one cardinal cell at a time. Stepping on a relay permanently opens its gates. E blocks passage until every placed relay is active. Allow backtracking. Give a valid route to E. Avoid isolated floor and unintended shortcuts. No external references or scripts.
On le/1, rooms are annotations only. Keep existing names (1–32 characters). Both formats accept "survey":{"minSteps":20,"optionalRooms":[[1,1,2,2]],"checkpoints":[[4,3]]}. Preserve the existing survey unless explicitly asked to change it. All keys are optional. Minimum 0–6144 applies to the shortest solution. Each optional rectangle must be reachable and individually skippable. Every solution must cross each checkpoint, in any order. Use up to eight interior rectangles and eight interior points, no duplicates. Fix failing routes by editing tiles, not by weakening rules.`;

  function requireThat(condition, code, message, details = {}) {
    if (!condition) throw Object.assign(new Error(message), {issue:{code,message,...details}});
  }
  function compile(input) {
    requireThat(input && typeof input === 'object' && !Array.isArray(input),'TYPE','Expected a JSON object.');
    const {format,name} = input;
    const plan = format === 'plan/1';
    requireThat(plan || format === 'le/1','FORMAT','Use le/1 or plan/1.');
    const fields = plan ? ['format','name','size','rooms','links','marks'] : ['format','name','rows','rooms'];
    fields.push('survey');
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
    // Compiled maps retain the named regions as annotations. Only plans carve floors.
    const names=new Set();
    if(Object.hasOwn(input,'rooms')){
      requireThat(Array.isArray(input.rooms)&&input.rooms.length<=256,'LIST','Use up to 256 rooms.');
      input.rooms.forEach((room,i)=>{
        const path='rooms['+i+']';
        requireThat(Array.isArray(room)&&(room.length===4||room.length===5),'TUPLE',
          'Expected [x,y,width,height] with an optional name at '+path,{path});
        const [x,y,width,height,label]=room;
        requireThat(interior(x,y)&&integer(width)&&integer(height)&&width>0&&height>0&&
          interior(x+width-1,y+height-1),'BOUNDS',path+' must fit inside the border.',{path});
        if(room.length===5){
          requireThat(typeof label==='string'&&label.length>0&&label.length<=32&&label===label.trim()&&
            !/[\x00-\x1f\x7f\u2028\u2029]/.test(label),'ROOM_NAME','Use a trimmed name of 1–32 characters at '+path,{path});
          requireThat(!names.has(label.toLowerCase()),'ROOM_NAME','Duplicate room name at '+path,{path});
          names.add(label.toLowerCase());
        }
      });
    }
    let result = rows;
    if (plan) {
      const grid = Array.from({length:h},()=>Array(w).fill('#'));
      const seen = new Set();
      for (const field of ['rooms','links','marks']) {
        const items = input[field];
        requireThat(Array.isArray(items) && items.length<=256,'LIST',field+' must be an array of up to 256 entries.');
        items.forEach((item,i)=>{
          const path = field+'['+i+']', mark = field==='marks';
          requireThat(Array.isArray(item) && (field==='rooms'||item.length===(mark?3:4)),'TUPLE','Invalid tuple at '+path,{path});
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
    const map={format:'le/1',name:name.trim(),rows:result.slice()};
    if(input.rooms?.length)map.rooms=input.rooms.map(r=>r.slice());
    if(Object.hasOwn(input,'survey'))map.survey=validateSurvey(input.survey,interior);
    return map;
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
  // Every rule is advisory to movement. Never make a map pass by blocking a shortcut.
  function validateSurvey(value, interior) {
    requireThat(value && typeof value==='object' && !Array.isArray(value),'SURVEY','Expected a survey object.');
    const survey={};
    for(const key of Object.keys(value)){
      const field='survey.'+key, data=value[key];
      if(key==='minSteps'){
        requireThat(integer(data)&&data>=0&&data<=6144,'MIN_STEPS','Set a minimum from 0 to 6144.',{path:field});
        survey.minSteps=data;
        continue;
      }
      const room=key==='optionalRooms';
      requireThat(room||key==='checkpoints','FIELD','Unknown survey rule: '+key.slice(0,50));
      requireThat(Array.isArray(data)&&data.length<=8,'LIST',field+' needs up to eight entries.',{path:field});
      const seen=new Set();
      survey[key]=data.map((tuple,i)=>{
        const path=field+'['+i+']';
        requireThat(Array.isArray(tuple)&&tuple.length===(room?4:2)&&tuple.every(integer),
          'TUPLE','Expected '+(room?'[x,y,width,height]':'[x,y]')+' at '+path,{path});
        const [x,y,w=1,h=1]=tuple;
        requireThat(w>0&&h>0&&interior(x,y)&&interior(x+w-1,y+h-1),'BOUNDS',path+' must fit inside the border.',{path});
        requireThat(!seen.has(tuple.join()),'DUPLICATE','Duplicate rule at '+path,{path,x,y});
        seen.add(tuple.join());
        return tuple.slice();
      });
    }
    return survey;
  }

  // Breadth-first search over (cell, relay mask). Exclusions affect one proof only.
  function search(g,exclude=()=>false,initialMask=0){
    const {cells,exit}=g,n=cells.length,start=g.start+initialMask*n;
    const parent=new Int32Array(n*4).fill(-1),via=new Uint8Array(n*4);
    const queue=[],visited=new Map();
    if(!exclude(g.start)){
      parent[start]=start;
      queue.push(start);visited.set(g.start,start);
    }
    let end=-1;
    for(let i=0;i<queue.length;i++){
      const id=queue[i],pos=id%n,mask=Math.floor(id/n);
      if(pos===exit){if(end<0)end=id;continue;}
      for(let d=0;d<4;d++){
        const next=move(g,pos,mask,d);
        if(!next||exclude(next.pos))continue;
        const key=next.pos+next.mask*n;
        if(parent[key]!==-1)continue;
        parent[key]=id;via[key]=d;queue.push(key);
        if(!visited.has(next.pos))visited.set(next.pos,key);
      }
    }
    function path(id){
      if(id===-1)return null;
      let s='';
      for(;id!==start;id=parent[id])s=compass[via[id]]+s;
      return s;
    }
    return {visited,explored:queue.length,route:path(end),path};
  }

  function trace(g,route){
    let p=g.start;
    const coords=[[p%g.w,Math.floor(p/g.w)]];
    for(const dir of route){
      const [dx,dy]=directions[compass.indexOf(dir)];
      p+=dy*g.w+dx;
      coords.push([p%g.w,Math.floor(p/g.w)]);
    }
    return coords;
  }

  function surveyLevel(g,rules,base,report){
    const {w}=g;
    const checks=report.checks=[];
    function record(rule,path,code,message,extra={},route=null,kind='counterexample'){
      const check={rule,path,ok:!code,message,...extra};
      checks.push(check);
      if(!code)return;
      check.code=code;
      if(route!==null)check.witness={kind,route,coordinates:trace(g,route)};
      report.issues.push({code,message,path,check:checks.length-1,...extra});
      report.ok=false;
    }
    if(rules.minSteps>0){
      const short=report.steps<rules.minSteps;
      record('minSteps','survey.minSteps',short?'TOO_SHORT':null,
        short?'Exit reached in '+report.steps+' steps. Minimum is '+rules.minSteps+'.':
          report.steps+' steps meets the minimum of '+rules.minSteps+'.',
        {minSteps:rules.minSteps,steps:report.steps},short?base.route:null);
    }
    for(const [i,[x,y,width,height]] of (rules.optionalRooms||[]).entries()){
      const path='survey.optionalRooms['+i+']',box={x,y,width,height};
      const dist=p=>Math.max(x-p%w,0,p%w-(x+width-1))+
        Math.max(y-Math.floor(p/w),0,Math.floor(p/w)-(y+height-1));
      const inside=p=>dist(p)===0;
      let nearest=g.start;
      for(const p of base.visited.keys())if(dist(p)<dist(nearest))nearest=p;
      if(!inside(nearest)){
        record('optionalRooms',path,'ROOM_UNREACHABLE','No reachable tile inside this room. Trace stops at the nearest reachable cell.',
          box,base.path(base.visited.get(nearest)),'nearest');
        continue;
      }
      const around=search(g,inside);
      if(around.route===null){
        record('optionalRooms',path,'ROOM_REQUIRED','Every solution enters this room. Add a way around it.',
          box,base.route,'required-crossing');
      }else{
        record('optionalRooms',path,null,'Reachable and skippable in '+around.route.length+' steps.',
          {...box,skipSteps:around.route.length});
      }
    }
    for(const [i,[x,y]] of (rules.checkpoints||[]).entries()){
      const bypass=search(g,p=>p===y*w+x).route;
      record('checkpoints','survey.checkpoints['+i+']',bypass===null?null:'BYPASS',
        bypass===null?'Every solution visits this tile.':'A '+bypass.length+'-step route skips this tile.',
        {x,y},bypass);
    }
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

    const base=search(g),{visited}=base;
    report.exploredStates=base.explored;
    report.reachableCells=visited.size;
    report.walkableCells=cells.replace(/[#~]/g,'').length;
    for(const t of 'ab'){
      const p=cells.indexOf(t);
      if(p>=0 && !visited.has(p)) issue('RELAY_BLOCKED','Reach '+t+' before opening '+t.toUpperCase()+'. Check walls and gates.',p);
    }
    if(base.route===null) issue('EXIT_BLOCKED','No route to E with all relays active.',exit);
    else {
      report.route=base.route;report.steps=base.route.length;report.ok=true;
      if(level.survey)surveyLevel(g,level.survey,base,report);
    }
    const count=report.walkableCells-visited.size;
    if(count){
      const p=Array.from(cells).findIndex((t,i)=>!'#~'.includes(t)&&!visited.has(i));
      warnings.push({code:'ISOLATED',message:count+' unvisited cell'+(count===1?'':'s')+' before completion.',...point(p)});
    }
    return report;
  }
  return {contract,compile,check,world,move,blocked,bit,compass,directions,tiles,trace,
    routeFrom:(g,pos,mask)=>search({...g,start:pos},undefined,mask).route};
})();
if(typeof module !== 'undefined') module.exports=Level;
