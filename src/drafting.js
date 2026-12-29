'use strict';

// All positions are canvas-local CSS pixels. Only the renderer scales for display density.
function draftingTable(canvas,{render,begin,drag,commit,discard}){
  const pointers=new Map();
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let cols,rows,box,cursor=null,pan=false,gesture=null;
  let zoom=1,dx=0,dy=0;
  function fit(){
    zoom=1;dx=dy=0;cursor=null;
  }
  function frame(w,h,grid){
    if(cols!==grid.w||rows!==grid.h){
      cols=grid.w;rows=grid.h;fit();
    }
    const s=Math.min((w-42)/cols,(h-42)/rows)*zoom;
    const limitX=Math.max(0,(cols*s-w+42)/2),limitY=Math.max(0,(rows*s-h+42)/2);
    dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY);
    box={x:(w-cols*s)/2+6+dx,y:(h-rows*s)/2+6+dy,s};
    const percent=Math.round(zoom*100)+'%';
    if($('zoom').value!==percent)$('zoom').value=percent;
    $('zoomOut').disabled=zoom===1;
    $('zoomIn').disabled=zoom===8;
    return {box,cursor};
  }
  function point(e){
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  function cell(p){
    const x=Math.floor((p.x-box.x)/box.s),y=Math.floor((p.y-box.y)/box.s);
    return x<0||y<0||x>=cols||y>=rows?null:{x,y};
  }
  function centre(){
    return {x:canvas.clientWidth/2+6,y:canvas.clientHeight/2+6};
  }
  // Measure a whole gesture from its initial transform, even at a clamped edge.
  function anchor(at){
    const c=centre();
    return {zoom,x:at.x-c.x-dx,y:at.y-c.y-dy};
  }
  function transform(start,at,factor){
    const c=centre();
    zoom=clamp(start.zoom*factor,1,8);
    dx=at.x-c.x-start.x*zoom/start.zoom;
    dy=at.y-c.y-start.y*zoom/start.zoom;
    cursor=null;render();
  }
  function focus(){
    canvas.focus();
  }
  function magnify(factor,at=centre()){
    if(pointers.size)return;
    transform(anchor(at),at,factor);
  }
  function cancel(){
    for(const id of pointers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    gesture=null;pointers.clear();discard();
    canvas.classList.remove('dragging');
  }
  function resetTool(){
    cancel();pan=false;
    canvas.classList.remove('panning');
    $('pan').setAttribute('aria-pressed',false);
  }
  $('pan').onclick=()=>{
    cancel();pan=!pan;
    canvas.classList.toggle('panning',pan);
    $('pan').setAttribute('aria-pressed',pan);
    focus();render();
  };
  $('fit').onclick=()=>{resetTool();fit();focus();render();};
  $('zoomIn').onclick=()=>{magnify(1.5);focus();};
  $('zoomOut').onclick=()=>{magnify(1/1.5);focus();};
  canvas.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||!e.deltaY)return;
    e.preventDefault();
    magnify(e.deltaY<0?1.25:1/1.25,point(e));
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(![0,1,2].includes(e.button)||pointers.size>=2)return;
    e.preventDefault();canvas.focus({preventScroll:true});
    const p=point(e);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,p);
    if(pointers.size===2){
      discard();
      const [a,b]=pointers.values();
      gesture={start:anchor(midpoint(a,b)),span:Math.max(1,distance(a,b))};
      cursor=null;
    }else if(pan||e.button===1){
      gesture={start:anchor(p)};
      canvas.classList.add('dragging');
      cursor=null;
    }else{
      cursor=cell(p);
      gesture={editing:true};
      if(cursor)begin(cursor,e.button===2);
    }
    render();
  };
  canvas.onpointermove=e=>{
    const p=point(e);
    if(!pointers.size){
      if(e.pointerType==='mouse'&&!pan){cursor=cell(p);render();}
      return;
    }
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,p);
    if(gesture.span){
      const [a,b]=pointers.values();
      transform(gesture.start,midpoint(a,b),distance(a,b)/gesture.span);
    }else if(gesture.start)transform(gesture.start,p,1);
    else{
      cursor=cell(p);
      if(cursor)drag(cursor);
      render();
    }
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId))return;
    const edit=gesture?.editing;
    // After a pinch the remaining finger cannot begin a stroke until lifted.
    gesture=null;
    canvas.classList.remove('dragging');
    if(edit){
      cursor=cell(point(e));
      if(cursor)drag(cursor);
      commit();
    }
    render();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(pointers.has(e.pointerId)){cancel();cursor=null;render();}
  };
  canvas.onpointerleave=e=>{
    if(!pointers.size&&e.pointerType==='mouse'){cursor=null;render();}
  };
  canvas.onfocus=()=>{if(!pan&&canvas.matches(':focus-visible')){cursor=cell(centre());render();}};
  canvas.onblur=()=>{cancel();cursor=null;render();};
  window.addEventListener('blur',()=>{if(pointers.size){cancel();render();}});

  canvas.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||pointers.size)return;
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(['+','=','-'].includes(e.key)){
      e.preventDefault();
      const p=cursor||cell(centre());
      magnify(e.key==='-'?1/1.5:1.5,{x:box.x+(p.x+.5)*box.s,y:box.y+(p.y+.5)*box.s});
      if(!pan){cursor=p;render();}
      return;
    }
    if(!step&&e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();
    const [mx,my]=step||[0,0];
    if(pan){
      dx-=mx*box.s;dy-=my*box.s;render();return;
    }
    const p=cursor||cell(centre());
    // Only navigation clamps. Placement on a border must leave its neighbour alone.
    cursor=step?{x:clamp(p.x+mx,1,cols-2),y:clamp(p.y+my,1,rows-2)}:p;
    // Bring the entire keyboard cell into view when crossing a viewport edge.
    const u=box.x+(cursor.x+.5)*box.s,v=box.y+(cursor.y+.5)*box.s;
    const margin=Math.min(box.s/2+4,canvas.clientWidth/2,canvas.clientHeight/2);
    dx+=clamp(u,margin,canvas.clientWidth-margin)-u;
    dy+=clamp(v,margin,canvas.clientHeight-margin)-v;
    if(!step&&!e.repeat){begin(cursor,false);commit();}
    render();
  };
  new ResizeObserver(()=>{cancel();cursor=null;render();}).observe(canvas);
  return {frame,focus,resetTool,get pan(){return pan;}};
}
