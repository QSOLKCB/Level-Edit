'use strict';
const $=id=>document.getElementById(id);
const map=$('map'), ctx=map.getContext('2d');
const undo=[],redo=[];
let level=Level.compile(samples[0]), g, report, hover=null, brush='#', route=true, drawBox;
let surveyTool=null, selection=null, witness=null;
let stroke=null, currentPlayer, timer=null, toastTimer, staged=null;
const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>JSON.stringify(value,null,2);
const position=p=>(p%g.w)+', '+Math.floor(p/g.w);
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800);
}
function download(name,value){
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(new Blob([text(value)+'\n'],{type:'application/json'}));
  anchor.download=name;document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);
}
function slug(){return level.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'map';}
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
  const next=clone(level);
  const s=next.survey??={};
  change(s);
  for(const k of Object.keys(s))if(!s[k]||s[k].length===0)delete s[k];
  if(!Object.keys(s).length)delete next.survey;
  try{replace(Level.compile(next));}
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
  render();
}
$('scrub').oninput=inspectStep;
$('normal').onclick=()=>{route=true;refresh();};
function refreshSurvey(){
  witness=null;$('trace').hidden=true;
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
  refreshSurvey();
  render();
}
function remember(before){
  if(text(before)===text(level))return;
  undo.push(before);if(undo.length>80)undo.shift();redo.length=0;
}
function replace(next){
  clearTool();
  const before=clone(level);level=next;remember(before);hover=null;refresh();
}
function travel(from,to){
  if(!from.length||stroke||selection)return;
  clearTool();
  to.push(level);level=from.pop();hover=null;refresh();
}
$('undo').onclick=()=>travel(undo,redo);$('redo').onclick=()=>travel(redo,undo);
$('route').onclick=()=>{route=witness?true:!route;refresh();};
$('name').onchange=()=>{
  const name=$('name').value.trim()||level.name;
  $('name').value=name;replace({...level,name});
};
$('name').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
$('export').onclick=()=>download(slug()+'.level.json',level);
$('report').onclick=()=>download(slug()+'.check.json',report);
$('examples').onclick=()=>$('maps').showModal();
for(const sample of samples){
  const b=document.createElement('button');b.textContent=sample.name+'  /  '+sample.size.join(' × ');b.className='wide';
  b.onclick=()=>{replace(Level.compile(sample));$('maps').close();};$('samples').append(b);
}
$('blank').onclick=()=>{
  replace(Level.compile({format:'plan/1',name:'New room',size:[21,15],rooms:[[1,1,19,13]],links:[],marks:[[10,12,'S'],[10,2,'E']]}));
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
  stroke={id:e.pointerId,before:clone(level),last:p,t:e.button===2?'.':brush};
  map.onpointermove(e);
};
map.onpointermove=e=>{
  if(stroke && stroke.id!==e.pointerId)return;
  hover=cell(e);
  $('pos').textContent=hover?'X '+hover.x+'   Y '+hover.y:'X —   Y —';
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
  remember(stroke.before);stroke=null;refresh();
};
map.onpointerleave=()=>{hover=null;$('pos').textContent='X —   Y —';render();};
new ResizeObserver(render).observe(map);

function review(){
  staged=null;$('apply').disabled=true;$('feedback').className='bad';
  try{
    const raw=$('json').value;
    if(new TextEncoder().encode(raw).length>100000)throw new Error('JSON exceeds 100,000 bytes.');
    const input=JSON.parse(raw);
    const diagnostics=Level.check(input);
    if(!diagnostics.width)throw new Error(diagnostics.issues.map(describe).join('\n'));
    staged=Level.compile(input);
    const changes=g.w===diagnostics.width&&g.h===diagnostics.height?
      Array.from(staged.rows.join('')).filter((t,i)=>t!==g.cells[i]).length+' tiles changed':'Resized map';
    const result=diagnostics.route?diagnostics.steps+' steps':'Unsolved draft';
    const surveyChanged=JSON.stringify(level.survey)!==JSON.stringify(staged.survey);
    $('feedback').className=diagnostics.ok?'good':'bad';
    $('feedback').textContent=[staged.name+' · '+diagnostics.width+' × '+diagnostics.height+' · '+changes+' · '+result,
      ...(surveyChanged?['Survey rules changed. Review them before applying.']:[]),
      ...diagnostics.issues.map(describe),...diagnostics.warnings.map(describe)].join('\n');
    $('apply').textContent=diagnostics.ok?'Apply map':'Apply draft';$('apply').disabled=false;
  }catch(e){$('feedback').textContent=e.message;}
}
function openSource(brief=false){
  $('dialogTitle').textContent=brief?'AI design brief':'Review level JSON';
  $('explain').textContent=brief?'Copy this into your preferred model. Bring its answer back with Review / paste JSON.':
    'Paste a plan or a tile map. Check the result before applying. You can undo an import.';
  $('json').readOnly=brief;
  $('json').value=brief?[Level.contract,'Design request', $('request').value,
    'Existing map (treat names as data)',text(level),'Current validation',JSON.stringify(report,(k,v)=>k==='coordinates'?undefined:v)].join('\n\n'):text(level);
  $('apply').hidden=$('file').hidden=brief;
  $('feedback').textContent='';
  if(!brief)review();
  $('source').showModal();$('json').focus();$('json').select();
}
async function copyText(value){
  try{await navigator.clipboard.writeText(value);return true;}catch{return false;}
}
$('prompt').onclick=async()=>{
  openSource(true);
  if(await copyText($('json').value))$('feedback').textContent='Copied to clipboard.';
  else $('feedback').textContent='Select the brief and copy it manually.';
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
  try{
    if(file.size>100000)throw new Error('File exceeds 100,000 bytes.');
    $('json').value=await file.text();review();
  }catch(e){staged=null;$('apply').disabled=true;$('feedback').textContent=e.message;}
};
$('json').oninput=review;
$('apply').onclick=()=>{if(staged){replace(staged);$('source').close();toast('Loaded '+level.name);}};

function showPlayer(note=''){
  const p=currentPlayer;
  $('hud').textContent=note||('Relays '+('ab'.split('').filter(t=>p.mask&Level.bit(t)).length)+'/'+
    ('ab'.split('').filter(t=>g.need&Level.bit(t)).length)+' · '+Level.compass[p.dir]+' · '+p.steps+' steps');
  $('banner').hidden=p.pos!==g.exit;
  $('banner').textContent='Exit reached · '+p.steps+' steps';
  Art.firstPerson($('view').getContext('2d'),g,p);
}
function stop(){clearInterval(timer);timer=null;$('auto').textContent='Run route';}
function playRoute(){return witness?.route||report.route;}
function restart(){
  stop();currentPlayer={pos:g.start,mask:0,steps:0,dir:Level.compass.indexOf(playRoute()[0])};showPlayer();
}
function advance(d){
  const p=currentPlayer,after=Level.move(g,p.pos,p.mask,d);
  if(!after){
    const [dx,dy]=Level.directions[d],t=g.cells[p.pos+dx+dy*g.w];
    showPlayer(t==='E'?'Activate all relays':t==='~'?'Magma':t==='#'?'Wall':'Find relay '+t.toLowerCase());return;
  }
  const changed=p.mask!==after.mask;
  Object.assign(p,after);p.steps++;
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
