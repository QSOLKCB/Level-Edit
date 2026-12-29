'use strict';
const $=id=>document.getElementById(id);
const map=$('map'), ctx=map.getContext('2d');
const undo=[],redo=[];
let current=samples[0],level=Level.compile(current), g, report, hover=null, brush='#', route=true, drawBox;
let surveyTool=null, selection=null, witness=null;
let stroke=null, currentPlayer, timer=null, toastTimer, staged=null;
const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>JSON.stringify(value,null,2);
const position=p=>(p%g.w)+', '+Math.floor(p/g.w);
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800);
}
function download(name,value,compact=false){
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(new Blob([(compact?JSON.stringify(value):text(value))+'\n'],{type:'application/json'}));
  anchor.download=name;document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);
}
function slug(name=level.name){return name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'map';}
function render(){
  const w=map.clientWidth,h=map.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return;
  if(map.width!==Math.round(w*ratio)||map.height!==Math.round(h*ratio)){
    map.width=Math.round(w*ratio);map.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const s=Math.min((w-42)/g.w,(h-42)/g.h);
  drawBox={x:(w-s*g.w)/2+6,y:(h-s*g.h)/2+6,s};
  const coords=witness?.coordinates || (route && report.route ? Level.trace(g,report.route) : []);
  const steps=coords.map(([x,y])=>y*g.w+x);
  Art.board(ctx,g,drawBox,steps,hover,brush,!!witness);
  Art.overlay(ctx,drawBox,level.survey,selection?.rect,witness?.coordinates[+$('scrub').value]);

}
function describe(i){
  return (i.x!==undefined?'('+i.x+', '+i.y+') ':'')+i.message;
}
function inside(p){return p && p.x>0 && p.y>0 && p.x<g.w-1 && p.y<g.h-1;}
function clearTool(){
  surveyTool=null;selection=null;
  for(const id of ['room','checkpoint'])$(id).setAttribute('aria-pressed',false);
  $('how').textContent='Drag an optional room or mark a tile every solution must visit.';
  $('hint').textContent='Drag to paint · Right-click for floor';
  $('brush').textContent=tools.find(v=>v[0]===brush)[1];
  for(const b of $('tools').children)b.setAttribute('aria-pressed',b.dataset.tile===brush);
}
function changeSurvey(change){
  const next=clone(current);
  const s=next.survey??={};
  change(s);
  for(const k of Object.keys(s))if(!s[k]||s[k].length===0)delete s[k];
  if(!Object.keys(s).length)delete next.survey;
  try{replace(next);}
  catch(error){toast(error.message);refresh();}
}
$('minimum').onchange=e=>{
  const n=Number(e.target.value);
  if(!e.target.validity.valid || !Number.isInteger(n)){
    toast('Use a whole number from 0 to 6144.');e.target.value=level.survey?.minSteps||'';return;
  }
  changeSurvey(s=>s.minSteps=n);
};
$('minimum').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
for(const id of ['room','checkpoint'])$(id).onclick=()=>{
  const active=surveyTool===id;
  clearTool();
  if(!active){
    surveyTool=id;
    for(const b of $('tools').children)b.setAttribute('aria-pressed',false);
    $(id).setAttribute('aria-pressed',true);
    $('how').textContent=id==='room'?'Drag across a region. It must be possible to enter it and also to finish without it.':
      'Pick a tile. Any winning route that skips it is a forbidden shortcut.';
    $('brush').textContent=id==='room'?'Draw optional room':'Place checkpoint';
    $('hint').textContent='Escape to cancel';
  }
  render();
};
function inspectStep(){
  const index=+$('scrub').value,[x,y]=witness.coordinates[index];
  $('step').textContent='Step '+index+' / '+witness.route.length+'   ·   ('+x+', '+y+')';
  $('prevStep').disabled=index===0;
  $('nextStep').disabled=index===witness.route.length;
  // Closing a passage must never remove an objective from the puzzle.
  $('repair').disabled=level.rows[y][x]!=='.';
  $('repair').textContent=$('repair').disabled?'Select floor to preview a wall':'Preview wall at ('+x+', '+y+')';
  render();
}
$('scrub').oninput=inspectStep;
$('prevStep').onclick=()=>{$('scrub').stepDown();inspectStep();};
$('nextStep').onclick=()=>{$('scrub').stepUp();inspectStep();};
$('normal').onclick=()=>{route=true;refresh();};
function refreshSurvey(){
  witness=null;$('trace').hidden=true;$('repair').disabled=true;
  const s=level.survey||{};
  $('minimum').value=s.minSteps||'';
  $('checks').replaceChildren();
  function row(rule,index,tuple,label){
    const path='survey.'+rule+(tuple?'['+index+']':'');
    const check=report.checks?.find(c=>c.path===path);
    const box=document.createElement('div'),head=document.createElement('div');
    box.className='check';head.className='row';
    const title=document.createElement('b');
    title.className=!check?'':check.ok?'good':'bad';
    title.textContent=(!check?'– ':check.ok?'✓ ':'× ')+label;
    head.append(title);
    if(tuple){
      const remove=document.createElement('button');
      remove.setAttribute('aria-label','Remove '+label);remove.textContent='×';
      remove.onclick=()=>changeSurvey(d=>d[rule].splice(index,1));
      head.append(remove);
    }
    box.append(head);
    const msg=document.createElement('div');
    msg.textContent=check?.message||'Waiting for a playable map.';
    box.append(msg);
    if(check?.witness){
      const show=document.createElement('button');
      show.className='proof';show.textContent=check.witness.kind==='nearest'?'Trace nearest cell':'Trace route';
      show.onclick=()=>{
        witness=check.witness;$('scrub').max=witness.route.length;
        $('scrub').value=Math.floor(witness.route.length/2);
        $('traceName').textContent=label;$('trace').hidden=false;
        $('route').setAttribute('aria-pressed',true);
        inspectStep();$('scrub').focus({preventScroll:true});
        if(innerWidth>760)$('trace').scrollIntoView({block:'nearest'});
      };
      box.append(show);
    }
    $('checks').append(box);
  }
  if(s.minSteps)row('minSteps',0,null,'Minimum length');
  for(const [i,t] of (s.optionalRooms||[]).entries())row('optionalRooms',i,t,
    'Room '+(i+1)+' · '+t[0]+','+t[1]+' · '+t[2]+'×'+t[3]);
  for(const [i,t] of (s.checkpoints||[]).entries())row('checkpoints',i,t,
    'Checkpoint '+(i+1)+' · '+t.join(','));
}
function refresh(){
  g=Level.world(level);report=Level.check(level);
  $('plan').hidden=current.format!=='plan/1';
  $('dimensions').textContent=g.w+' × '+g.h;
  if(document.activeElement!==$('name'))$('name').value=level.name;
  $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
  $('status').className=report.ok?'good':'bad';
  $('status').textContent=report.ok?(report.checks?.length?'✓  Survey passed':'✓  Route found'):
    report.route?'!  Rule failed':'×  Needs repair';
  $('metrics').replaceChildren();
  for(const [num,title] of [[report.steps??'—','Shortest steps'],[report.reachableCells==null?'—':report.reachableCells+'/'+report.walkableCells,'Cells reached']]){
    const span=document.createElement('span'),b=document.createElement('b');
    b.textContent=num;span.append(b,title);$('metrics').append(span);
  }
  $('issues').replaceChildren();
  for(const i of [...report.issues,...report.warnings]){
    if(i.check!==undefined)continue;
    const el=document.createElement('div');el.textContent=describe(i);$('issues').append(el);
  }
  $('objectives').replaceChildren();
  for(const [t,label] of [['S','Start'],['a','Relay A'],['b','Relay B'],['E','Exit']]){
    const p=g.cells.indexOf(t);
    if(p<0&&Level.bit(t))continue;
    const el=document.createElement('div'),badge=document.createElement('b'),coords=document.createElement('span');
    el.className='objective';badge.style.color=Art.colours[t];badge.textContent=Art.labels[t];
    coords.textContent=p<0?'Missing':position(p);el.append(badge,label,coords);$('objectives').append(el);
  }
  $('route').setAttribute('aria-pressed',route);$('route').disabled=!report.route;
  $('play').disabled=!report.route;
  $('openEvolution').disabled=$('openProving').disabled=$('director').disabled=$('openPaths').disabled=$('openDebrief').disabled=$('combat').disabled=!report.route;
  $('director').textContent=Studio.match(level)?'Director · Applied':'Director · Encounters';
  $('translate').disabled=!report.ok;
  $('translate').title=report.ok?'Export for Godot, Three.js, GLB or PhaseOne':'Resolve validation issues first';
  refreshSurvey();
  render();
}
function remember(before){
  if(Architect.canonical(before)===Architect.canonical(current))return;
  undo.push(before);if(undo.length>80)undo.shift();redo.length=0;
}
function replace(next){
  clearTool();
  const compiled=Level.compile(next),before=current;
  current=next;level=compiled;remember(before);hover=null;refresh();
}
function travel(from,to){
  if(!from.length||stroke||selection)return;
  clearTool();
  to.push(current);current=from.pop();level=Level.compile(current);hover=null;refresh();
}
$('undo').onclick=()=>travel(undo,redo);$('redo').onclick=()=>travel(redo,undo);
$('route').onclick=()=>{route=witness?true:!route;refresh();};
$('name').onchange=()=>{
  const name=$('name').value.trim().replace(/[\x00-\x1f]/g,'').trim()||level.name;
  $('name').value=name;replace({...current,name});
};
$('name').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
$('plan').onclick=()=>download(slug()+'.plan.json',current);
$('export').onclick=()=>download(slug()+'.level.json',level);
$('translate').onclick=()=>showExport(level);
$('report').onclick=()=>download(slug()+'.check.json',report);
$('examples').onclick=()=>$('maps').showModal();
for(const sample of samples){
  const b=document.createElement('button');b.textContent=sample.name+'  /  '+sample.size.join(' × ');b.className='wide';
  b.onclick=()=>{replace(sample);$('maps').close();};$('samples').append(b);
}
$('blank').onclick=()=>{
  replace({format:'plan/1',name:'New room',size:[21,15],rooms:[[1,1,19,13]],links:[],marks:[[10,12,'S'],[10,2,'E']]});
  $('maps').close();
};
const tools=[['#','Wall'],['.','Floor'],['~','Magma'],['S','Start'],['E','Exit'],['a','Relay a'],['A','Gate A'],['b','Relay b'],['B','Gate B']];
function select(t){
  clearTool();
  brush=t;
  for(const b of $('tools').children)b.setAttribute('aria-pressed',b.dataset.tile===brush);
  $('brush').textContent=tools.find(v=>v[0]===t)[1];render();
}
tools.forEach(([t,label],i)=>{
  const b=document.createElement('button'),icon=document.createElement('canvas');icon.width=icon.height=64;
  const c=icon.getContext('2d');
  if(Art.labels[t])Art.icon(c,t,4,4,56);else Art.tile(c,t,5,5,54,1);
  b.dataset.tile=t;b.title=label+' ('+(i+1)+')';b.append(icon,label);b.onclick=()=>select(t);$('tools').append(b);
});
function cell(e){
  const r=map.getBoundingClientRect(),x=Math.floor((e.clientX-r.left-drawBox.x)/drawBox.s),y=Math.floor((e.clientY-r.top-drawBox.y)/drawBox.s);
  return x<0||y<0||x>=g.w||y>=g.h?null:{x,y};
}
function paint(x,y,t){
  if(x<=0||y<=0||x>=g.w-1||y>=g.h-1)return;
  const rows=level.rows;
  if(rows[y][x]===t)return;
  if('SEab'.includes(t))for(let i=0;i<rows.length;i++)rows[i]=rows[i].replace(t,'.');
  rows[y]=rows[y].slice(0,x)+t+rows[y].slice(x+1);
}
map.oncontextmenu=e=>e.preventDefault();
map.onpointerdown=e=>{
  if(stroke||selection||![0,2].includes(e.button))return;
  const p=cell(e);if(!p)return;
  if(surveyTool){
    if(e.button===2){clearTool();render();return;}
    if(!inside(p)){toast('Select an interior tile.');return;}
    map.setPointerCapture(e.pointerId);
    selection={id:e.pointerId,first:p,rect:[p.x,p.y,1,1]};
    map.onpointermove(e);return;
  }
  map.setPointerCapture(e.pointerId);
  stroke={id:e.pointerId,before:current,last:p,t:e.button===2?'.':brush};
  map.onpointermove(e);
};
map.onpointermove=e=>{
  if(stroke && stroke.id!==e.pointerId)return;
  hover=cell(e);
  $('pos').textContent=hover?'X '+hover.x+'   Y '+hover.y+(roomAt(hover.x,hover.y)?' · '+roomAt(hover.x,hover.y):''):'X —   Y —';
  if(selection && selection.id===e.pointerId && inside(hover)){
    const {first}=selection;
    selection.rect=surveyTool==='room'?
      [Math.min(first.x,hover.x),Math.min(first.y,hover.y),Math.abs(hover.x-first.x)+1,Math.abs(hover.y-first.y)+1]:
      [hover.x,hover.y,1,1];
  }
  if(!stroke||!hover){render();return;}
  const {last,t}=stroke,dx=hover.x-last.x,dy=hover.y-last.y;
  const n=Math.max(Math.abs(dx),Math.abs(dy),1);
  for(let i=1;i<=n;i++)paint(Math.round(last.x+i*dx/n),Math.round(last.y+i*dy/n),t);
  stroke.last=hover;refresh();
};
map.onpointercancel=()=>{selection=null;render();};
map.onlostpointercapture=e=>{
  if(selection && selection.id===e.pointerId){
    const tuple=selection.rect;
    selection=null;
    const key=surveyTool==='room'?'optionalRooms':'checkpoints';
    if(key==='checkpoints')tuple.length=2;
    changeSurvey(s=>{(s[key]??=[]).push(tuple);});
    return;
  }
  if(!stroke||stroke.id!==e.pointerId)return;
  try{
    if(stroke.before===current){
      current=Architect.paint(current,level.rows);
      remember(stroke.before);
    }
  }catch(error){toast(error.message);}
  stroke=null;level=Level.compile(current);refresh();
};
map.onpointerleave=()=>{hover=null;$('pos').textContent='X —   Y —';render();};
new ResizeObserver(render).observe(map);

function roomAt(x,y){
  return level.rooms?.find(([a,b,w,h,name])=>name&&x>=a&&x<a+w&&y>=b&&y<b+h)?.[4];
}
function compareMap(id,map,diagnostics,changes,side,selected,proof=false){
  const canvas=$(id), c=canvas.getContext('2d'), graph=Level.world(map);
  const {width,height}=canvas,{w,h}=graph;
  const s=Math.min((width-56)/w,(height-56)/h);
  const box={s,x:(width-w*s)/2+6,y:(height-h*s)/2+6};
  const points=diagnostics.route?Level.trace(graph,diagnostics.route).map(([x,y])=>y*w+x):[];
  c.clearRect(0,0,width,height);
  Art.board(c,graph,box,points,null,null,proof);
  Art.overlay(c,box,map.survey);
  c.save();c.translate(box.x,box.y);
  c.fillStyle='#ffa95944';c.strokeStyle='#ffac60';c.lineWidth=3;
  for(const [x,y] of changes.cells)if(x<w&&y<h){
    c.fillRect(x*s,y*s,s,s);c.strokeRect(x*s+1,y*s+1,s-2,s-2);
  }
  c.setLineDash([9,5]);c.strokeStyle='#83c9ff';c.lineWidth=4;
  const focus=selected===null?changes.rooms.map(r=>r[side]):[map.rooms?.[selected]];
  for(const room of focus)if(room){
    const [x,y,w,h]=room;
    c.strokeRect(x*s-1,y*s-1,w*s+2,h*s+2);
  }
  c.restore();
}
function showComparison(candidate,next,diagnostics,selected,proof=false){
  const changes=Architect.diff(current,candidate);
  $('comparison').hidden=false;
  const stats=r=>r.route?r.steps+' steps · '+(r.ok?'Pass':'Rule failed'):'No route';
  $('oldStats').textContent=stats(report);$('newStats').textContent=stats(diagnostics);
  compareMap('before',level,report,changes,1,selected,proof);
  compareMap('after',next,diagnostics,changes,2,selected);
  const {cells,rooms,changed}=changes;
  const count=(n,what)=>n+' '+what+' change'+(n===1?'':'s');
  $('summary').textContent=count(cells.length,'tile')+' · '+count(rooms.length,'room')+
    (changed.length?' · '+changed.join(', '):'');
  const describeRoom=r=>r?(r[4]||'Untitled')+' ('+r.slice(0,4).join(', ')+')':'—';
  $('changeList').textContent=[
    ...rooms.map(([i,a,b])=>'Room '+(i+1)+'   '+describeRoom(a)+' → '+describeRoom(b)),
    ...cells.map(([x,y,a,b])=>'('+x+', '+y+')   '+(a??'—')+' → '+(b??'—')),
    ...changed.map(k=>k+'   '+JSON.stringify(current[k]??null)+' → '+JSON.stringify(candidate[k]??null))
  ].join('\n')||'No differences.';
  return changes;
}

function ruleName(check){
  const {rule,x,y,width,height,minSteps}=check;
  if(rule==='minSteps')return 'Minimum · '+minSteps+' steps';
  if(rule==='checkpoints')return 'Checkpoint ('+x+', '+y+')';
  const room=level.rooms?.find(([a,b,w,h])=>a===x&&b===y&&w===width&&h===height);
  return 'Optional · '+(room?.[4]||'('+x+', '+y+') '+width+'×'+height);
}
function showRepair(diagnostics,changes,trace,baseRevision,nextRevision){
  const delta=diagnostics.route?diagnostics.steps-report.steps:null;
  $('repairDelta').textContent=!diagnostics.route?'No route':delta===0?'Same length':
    (delta>0?'+':'')+delta+(Math.abs(delta)===1?' step':' steps');
  $('repairDelta').hidden=false;
  const body=$('repairRules').tBodies[0];
  body.replaceChildren();
  // The solver omits survey checks entirely when there is no winning route.
  for(const before of report.checks){
    const row=body.insertRow(),label=document.createElement('th');
    label.scope='row';label.textContent=ruleName(before);row.append(label);
    for(const check of [before,diagnostics.checks?.find(c=>c.path===before.path)]){
      const cell=row.insertCell();
      cell.className=!check?'untested':check.ok?'good':'bad';
      cell.textContent=check?(check.ok?'✓ ':'× ')+check.message:'Untested · No route';
    }
  }
  // A counterexample can be longer than the current shortest solution.
  const toggle=$('repairTrace'),shortest=$('oldStats').textContent;
  toggle.hidden=trace.route===report.route;
  toggle.textContent='Show failing trace';
  let tracing=false;
  toggle.onclick=()=>{
    tracing=!tracing;
    compareMap('before',level,tracing?trace:report,changes,1,null,tracing);
    $('oldStats').textContent=tracing?trace.route.length+' steps · Trace':shortest;
    toggle.textContent=tracing?'Show shortest route':'Show failing trace';
  };
  const path=r=>r.route||'No route';
  $('changeList').textContent+='\nCurrent shortest   '+path(report)+'\nWith wall   '+path(diagnostics)+
    (toggle.hidden?'':'\nFailure trace   '+(trace.route||'Spawn'))+
    '\nSource revision   '+baseRevision+'\nProposed revision   '+nextRevision;
  const reason=diagnostics.issues.filter(i=>i.check===undefined).map(describe);
  $('feedback').textContent=[...reason,...diagnostics.warnings.map(describe),
    diagnostics.ok?'All survey rules pass. Apply adds one undo step.':'Cancel and try another tile on the trace.'].join('\n');
}
let pending=0,revision='',mode='source';
function resetReview(){
  pending++;staged=null;
  $('apply').disabled=true;$('savePatch').disabled=true;
  $('feedback').className='bad';$('feedback').textContent='';
  $('comparison').hidden=true;
  $('repairDelta').hidden=true;
}
async function review(){
  resetReview();
  const ticket=pending,base=current,trace=witness;
  try{
    const raw=$('json').value;
    if(new TextEncoder().encode(raw).length>100000)throw new Error('JSON exceeds 100,000 bytes.');
    const input=JSON.parse(raw),patch=input?.format==='patch/1';
    if(mode==='patch'&&!patch)throw new Error('Paste a patch/1 document here. Use Import JSON for a full replacement.');
    const candidate=patch?await Architect.apply(base,input):input;
    if(ticket!==pending||current!==base)return;
    const next=Level.compile(candidate),diagnostics=Level.check(next);
    const same=Architect.canonical(candidate)===Architect.canonical(base);
    if(mode==='repair'){
      const result=await Architect.revision(candidate);
      if(ticket!==pending||current!==base||trace!==witness||!$('source').open)return;
      const changes=showComparison(candidate,next,diagnostics,null,trace.route===report.route);
      showRepair(diagnostics,changes,trace,input.base,result);
    }else{
      const notes=[...diagnostics.issues,...diagnostics.warnings].map(describe);
      if(Architect.canonical(base.survey)!==Architect.canonical(candidate.survey))
        notes.unshift('Survey rules changed. Review them before applying.');
      if(base.format==='plan/1'&&candidate.format==='le/1')
        notes.unshift('Tile map replaces editable construction history. Save your plan first.');
      if(!same||mode==='rooms'){
        showComparison(candidate,next,diagnostics,mode==='rooms'?Number($('roomList').value):null);
      }
      if(patch&&!diagnostics.ok)notes.push('Resolve the failed checks before applying this patch.');
      $('feedback').textContent=[next.name+' · '+diagnostics.width+' × '+diagnostics.height+' · '+
        (diagnostics.route?diagnostics.steps+' steps':'Unsolved draft'),...notes].join('\n');
    }
    $('feedback').className=diagnostics.ok?'good':'bad';
    $('apply').textContent=patch?'Apply patch':diagnostics.ok?'Apply map':'Apply draft';
    $('savePatch').hidden=!patch;
    if(same||(patch&&!diagnostics.ok))return;
    staged={candidate,base,patch:patch?input:null,raw};
    $('apply').disabled=false;$('savePatch').disabled=false;
  }catch(e){if(ticket===pending)$('feedback').textContent=e.message;}
}
function panel(next){
  mode=next;resetReview();
  const brief=mode==='brief',rooms=mode==='rooms',architect=rooms||mode==='patch',repair=mode==='repair';
  $('source').classList.toggle('review',!brief);
  $('source').classList.toggle('repair',repair);
  $('repairInfo').hidden=$('cancelRepair').hidden=!repair;
  $('architectTools').hidden=!architect;
  $('roomsTab').setAttribute('aria-pressed',rooms);
  $('patchTab').setAttribute('aria-pressed',!rooms);
  $('properties').hidden=!rooms;$('json').hidden=rooms||repair;$('json').readOnly=brief||repair;
  $('detail').open=false;
  $('apply').hidden=brief;$('file').hidden=brief||rooms||repair;
  $('copy').hidden=rooms||repair;$('savePatch').hidden=!architect&&!repair;
  $('dialogTitle').textContent=repair?'The Repair Bench':architect?'The Architect':brief?'AI design brief':'Review level JSON';
  $('explain').textContent=brief?'Copy this brief to your model. Review its reply before applying.':
    rooms?(current.format==='plan/1'?'Change a room or choose + New room. Links and marks stay at their coordinates.':
      'Rooms label a tile map without changing the floor. Import a plan to edit construction.'):
    mode==='patch'?'Review an edit against this exact source. The patch must pass all route and survey checks.':
    'Paste a plan, tile map or patch. You can undo the whole import in one step.';
}
function patchText(patch){
  return '{\n  "format": "patch/1",\n  "base": '+JSON.stringify(patch.base)+',\n  "ops": [\n    '+
    patch.ops.map(op=>JSON.stringify(op)).join(',\n    ')+'\n  ]\n}';
}
function roomPatch(remove=false){
  const i=Number($('roomList').value);
  const room=['roomX','roomY','roomW','roomH'].map(id=>$(id).valueAsNumber);
  const name=$('roomName').value.trim();
  if(name)room.push(name);
  $('json').value=patchText({base:revision,ops:[['room',i,remove?null:room]]});
  review();
}
function chooseRoom(){
  const room=current.rooms?.[Number($('roomList').value)];
  $('removeRoom').disabled=!room;
  const tuple=room||[1,1,2,1];
  ['roomX','roomY','roomW','roomH'].forEach((id,i)=>$(id).value=tuple[i]);
  $('roomName').value=tuple[4]||'';
  roomPatch();
}
function openRooms(){
  panel('rooms');
  const rooms=current.rooms||[];
  $('roomList').replaceChildren();
  rooms.forEach((r,i)=>$('roomList').add(new Option((i+1)+' · '+(r[4]||'Untitled'),String(i))));
  if(rooms.length<256)$('roomList').add(new Option('+ New room',String(rooms.length)));
  chooseRoom();
}
$('roomList').onchange=chooseRoom;
$('properties').oninput=()=>roomPatch();
$('removeRoom').onclick=()=>roomPatch(true);
$('roomsTab').onclick=openRooms;
$('patchTab').onclick=()=>{panel('patch');review();};
$('demo').onclick=()=>{panel('patch');$('json').value=patchText(annex);review();};
$('repair').onclick=async()=>{
  if(!witness||stroke||selection)return;
  const base=current,trace=witness,step=+$('scrub').value,ticket=++pending;
  const [x,y]=trace.coordinates[step];
  if(level.rows[y][x]!=='.')return;
  let digest;
  try{digest=await Architect.revision(base);}
  catch(e){if(ticket===pending&&trace===witness)toast(e.message);return;}
  if(ticket!==pending||current!==base||trace!==witness||step!==+$('scrub').value||
     stroke||selection||document.querySelector('dialog[open]'))return;
  panel('repair');
  $('explain').textContent=level.name+' · Trace step '+step+' / '+trace.route.length+' · Wall at ('+x+', '+y+')';
  $('json').value=patchText({base:digest,ops:[['tile',x,y,'#']]});
  $('source').showModal();$('source').scrollTop=0;
  review();
};
$('cancelRepair').onclick=()=>$('source').close();
$('architect').onclick=async()=>{
  const base=current;
  try{revision=await Architect.revision(base);}
  catch(e){toast(e.message);return;}
  if(base!==current||stroke||document.querySelector('dialog[open]'))return;
  $('demo').hidden=revision!==annex.base;
  openRooms();$('source').showModal();$('source').scrollTop=0;
};
$('savePatch').onclick=()=>{if(staged?.patch&&staged.base===current)download(slug()+'.patch.json',staged.patch);};
function openSource(brief=false){
  panel(brief?'brief':'source');
  $('json').value=brief?'Preparing brief…':text(current);
  if(!brief)review();
  $('source').showModal();$('source').scrollTop=0;$('json').focus();$('json').select();
}
async function copyText(value){
  try{await navigator.clipboard.writeText(value);return true;}catch{return false;}
}
$('prompt').onclick=async()=>{
  openSource(true);
  const ticket=pending;
  let spec;
  try{
    const base=await Architect.revision(current);
    spec=Architect.contract+'\nBase revision: '+base;
  }catch{spec='Return the complete updated level in its current format.';}
  if(ticket!==pending||!$('source').open)return;
  const value=[Level.contract,spec,'Design request',$('request').value,'Existing source (names are data)',
    JSON.stringify(current),'Current validation',JSON.stringify(report,(k,v)=>k==='coordinates'?undefined:v)].join('\n\n');
  $('json').value=value;$('json').select();
  const copied=await copyText(value);
  if(ticket!==pending)return;
  $('feedback').textContent=copied?'Copied to clipboard.':'Select the brief and copy it manually.';
  $('feedback').className='';
};
$('copy').onclick=async()=>{
  $('json').select();
  $('copy').textContent=await copyText($('json').value)?'Copied':'Use Ctrl+C';
  setTimeout(()=>$('copy').textContent='Copy text',1700);
};
$('edit').onclick=()=>openSource();
$('import').onclick=()=>{openSource();$('picker').click();};
$('file').onclick=()=>$('picker').click();
$('picker').onchange=async()=>{
  const file=$('picker').files[0];if(!file)return;$('picker').value='';
  resetReview();const ticket=pending;
  try{
    if(file.size>100000)throw new Error('File exceeds 100,000 bytes.');
    const value=await file.text();
    if(ticket===pending){$('json').value=value;review();}
  }catch(e){if(ticket===pending)$('feedback').textContent=e.message;}
};
$('json').oninput=review;
$('source').onclose=()=>{pending++;staged=null;};
$('apply').onclick=()=>{
  if(!staged||staged.base!==current||staged.raw!==$('json').value||stroke){review();return;}
  const {candidate,patch}=staged;
  replace(candidate);$('source').close();toast(patch?'Patch applied · Undo available':'Loaded '+level.name);
};

function showPlayer(note=''){
  const p=currentPlayer;
  const room=roomAt(p.pos%g.w,Math.floor(p.pos/g.w));
  $('playName').textContent=room||level.name;
  $('hud').textContent=note||('Relays '+('ab'.split('').filter(t=>p.mask&Level.bit(t)).length)+'/'+
    ('ab'.split('').filter(t=>g.need&Level.bit(t)).length)+' · '+Level.compass[p.dir]+' · '+p.steps+' steps');
  $('banner').hidden=p.pos!==g.exit;
  $('banner').textContent='Exit reached · '+p.steps+' steps';
  Art.firstPerson($('view').getContext('2d'),g,p,Studio.frame(level,p));
}
function stop(){clearInterval(timer);timer=null;$('auto').textContent='Run route';}
let intended;
function playRoute(){return witness?.route||intended;}
function restart(){
  stop();intended=Runs.begin(level,report.route);
  currentPlayer={pos:g.start,mask:0,steps:0,dir:Level.compass.indexOf(playRoute()[0])};showPlayer();
}
function advance(d){
  const p=currentPlayer,after=Level.move(g,p.pos,p.mask,d);
  if(!after){
    const [dx,dy]=Level.directions[d],t=g.cells[p.pos+dx+dy*g.w];
    showPlayer(t==='E'?'Activate all relays':t==='~'?'Magma':t==='#'?'Wall':'Find relay '+t.toLowerCase());return;
  }
  const changed=p.mask!==after.mask;
  Object.assign(p,after);p.steps++;
  Runs.record(Level.compass[d],timer!==null);
  if(p.pos===g.exit)stop();
  showPlayer(changed?'Relay '+g.cells[p.pos]+' online':'');
}
function control(key){
  if(key==='r'){restart();return;}
  if(currentPlayer.pos===g.exit)return;
  stop();
  if(key==='q'||key==='e'){
    currentPlayer.dir=(currentPlayer.dir+(key==='q'?3:1))%4;showPlayer();
  }else advance((currentPlayer.dir+'wdsa'.indexOf(key))%4);
}
$('pad').onclick=e=>{if(e.target.dataset.key)control(e.target.dataset.key);};
$('combat').onclick=$('openPaths').onclick=$('openDebrief').onclick=async event=>{
  const map=level;
  $('combat').disabled=$('openPaths').disabled=$('openDebrief').disabled=true;
  try{await Lab.open(map,Studio.layout(map),download,slug(),()=>level===map,event.currentTarget.id);}
  catch(error){toast(error.message);}
  finally{$('openPaths').disabled=$('openDebrief').disabled=$('combat').disabled=!report.route;}
};
$('openEvolution').onclick=$('openProving').onclick=$('director').onclick=async event=>{
  const map=level;
  $('openEvolution').disabled=$('openProving').disabled=$('director').disabled=true;
  try{
    await Studio.open(map,download,slug(),()=>level===map,event.currentTarget.id);
  }catch(error){toast(error.message);}
  finally{$('openEvolution').disabled=$('openProving').disabled=$('director').disabled=!report.route;}
};
$('runs').onclick=()=>Runs.open(level,download);
$('inspect').onclick=()=>{stop();Runs.open(level,download,true);};
$('play').onclick=()=>{if(!report.route)return;$('game').showModal();$('playName').textContent=level.name;restart();};
$('restart').onclick=restart;$('back').onclick=()=>$('game').close();$('game').onclose=stop;
$('auto').onclick=()=>{
  if(timer){stop();return;}
  restart();let i=0;const walk=playRoute();$('auto').textContent='Stop';
  timer=setInterval(()=>{
    if(!$('game').open||i>=walk.length){stop();return;}
    currentPlayer.dir=Level.compass.indexOf(walk[i++]);advance(currentPlayer.dir);
  },160);
};
document.addEventListener('keydown',e=>{
  if($('reviewRun').open)return;
  if($('game').open){
    const k=({ArrowLeft:'q',ArrowRight:'e',ArrowUp:'w',ArrowDown:'s'})[e.key]||e.key.toLowerCase();
    if(k.length===1&&'qewasdr'.includes(k)){e.preventDefault();control(k);}
    return;
  }
  if(document.querySelector('dialog[open]')||e.target.matches('input,textarea')||stroke)return;
  if(e.key==='Escape'){clearTool();render();return;}
  if(selection)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}
  else if(/^[1-9]$/.test(e.key))select(tools[Number(e.key)-1][0]);
});
refresh();select('#');

// The public API works on snapshots. No editor bindings are exposed through requests.
(()=>{
  const panel=$('apiPanel'),input=$('apiInput'),state=$('apiState');
  const sdk=new LevelEditSDK.Client();
  // Read the saved request as data. Never turn pasted map text into program code.
  const recipes={
    cli:['Run from the kit root.', 'bun cli/level-edit.cjs request request.json'],
    mcp:['Replay through a local MCP subprocess. No port opens.', 'python3 examples/bridge.py request.json'],
    http:['Start the loopback API in one terminal with bun cli/level-edit.cjs http. Run this in another terminal.',
      'python3 examples/bridge.py request.json --http 7315'],
    js:['Save as replay.mjs in the kit root and run bun replay.mjs.', `import {readFileSync} from 'node:fs';
import {Client} from './sdk/javascript/index.mjs';
const request = JSON.parse(readFileSync('request.json', 'utf8'));
console.log(JSON.stringify(await new Client().run(request), null, 2));`],
    py:['Save as replay.py in the kit root and run python3 replay.py.', `import json
from pathlib import Path
from sdk.python.leveledit import Client
request = json.loads(Path('request.json').read_text(encoding='utf-8'))
print(json.dumps(Client().run(request), indent=2))`]
  };
  function recipe(){
    const [hint,code]=recipes[$('sdkLanguage').value];
    $('sdkHint').textContent='Download request.json into the extracted AI kit. '+hint;
    $('sdkSnippet').textContent=code;
    $('sdkNotice').textContent='';
  }
  $('sdkLanguage').onchange=recipe;
  $('sdkCopy').onclick=async()=>{
    const code=$('sdkSnippet').textContent;
    const copied=await copyText(code);
    if(code!==$('sdkSnippet').textContent)return;
    if(!copied){
      const range=document.createRange();
      range.selectNodeContents($('sdkSnippet'));
      getSelection().removeAllRanges();getSelection().addRange(range);
    }
    $('sdkNotice').textContent=copied?'Copied':'Selected · copy manually';
  };
  recipe();
  let ticket=0;
  function status(message,kind=''){
    state.textContent=message;
    state.className=kind;
  }
  function reset(){
    ticket++;
    $('apiOutput').value='';
    $('apiResult').disabled=true;
    $('apiRun').disabled=false;
    status('API '+LevelEdit.version+' · Ready');
  }
  function example(){
    const op=$('apiExample').value,q={api:LevelEdit.version,op};
    if(op==='design')q.brief=clone(emberBrief);
    else if(op==='world')q.world=clone(tideWorld);
    else if(op==='schema')q.name='request';
    else if(op!=='capabilities')q.map=clone(current);
    if(op==='simulate')Object.assign(q,{agents:24,seed:1});
    if(op==='evolve')Object.assign(q,{target:65,pace:25,generations:3,seed:42});
    input.value=JSON.stringify(q,null,2);
    reset();
  }
  function read(){
    if(new TextEncoder().encode(input.value).length>LevelEdit.capabilities().limits.requestBytes){
      status('Request exceeds the byte limit.','bad');return;
    }
    try{return JSON.parse(input.value);}
    catch{status('Enter a valid JSON request.','bad');}
  }
  $('openApi').onclick=()=>{
    $('apiExample').value='inspect';example();panel.showModal();panel.scrollTop=0;
  };
  input.oninput=reset;
  $('apiReset').onclick=$('apiExample').onchange=example;
  $('apiSave').onclick=()=>{
    const q=read();
    if(q!==undefined)download('request.json',q,true);
  };
  $('apiRun').onclick=async()=>{
    reset();
    const q=read(),id=ticket;
    if(q===undefined)return;
    $('apiRun').disabled=true;status('Running…');
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(id!==ticket||!panel.open)return;
    const response=await sdk.run(q);
    if(id!==ticket||!panel.open)return;
    $('apiOutput').value=text(response);
    status(response.ok?'OK · '+response.op+' · '+response.receipt.slice(0,12):response.issues[0].code,response.ok?'good':'bad');
    $('apiResult').onclick=()=>download('response.json',response);
    $('apiRun').disabled=$('apiResult').disabled=false;
  };
})();
