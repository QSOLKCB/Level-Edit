// QSOL-IMC · Apache-2.0 · Inspect the proof without modifying the working level.
const showExport=(()=>{
  const canvas=$('exView'),ctx=canvas.getContext('2d'),slider=$('exStep');
  let ticket=0;
  function preview(scene,points,turn,rotation){
    const {proof:{rows},need,palette}=scene,w=rows[0].length,h=rows.length;
    const {x,z,mask}=points[turn];
    const cells=[];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const [u,v]=[[i,j],[-j,i],[-i,-j],[j,-i]][rotation];
      cells.push({i,j,u,v,t:rows[j][i]});
    }
    cells.sort((a,b)=>a.u+a.v-b.u-b.v);
    const scale=Math.min(1020/(w+h),650/((w+h)*.53+1));
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    const [a,b]=[[w-h,w+h],[-h-w,w-h],[h-w,-w-h],[w+h,h-w]][rotation];
    ctx.setTransform(scale,0,0,scale,550-scale*a/2,392-scale*b*.265);
    function face(color,...vertices){
      ctx.beginPath();
      for(const [x,y] of vertices)ctx.lineTo(x,y);
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
    function block(cx,cy,lift,top,left,right){
      const l=[cx-1,cy],r=[cx+1,cy],f=[cx,cy+.53];
      face(left,l,f,[cx,cy+.53-lift],[cx-1,cy-lift]);
      face(right,r,f,[cx,cy+.53-lift],[cx+1,cy-lift]);
      face(top,[cx,cy-.53-lift],[cx+1,cy-lift],[cx,cy+.53-lift],[cx-1,cy-lift]);
    }
    const route=new Map(points.map((p,n)=>[p.x+p.z*w,n]));
    for(const {i,j,u,v,t} of cells){
      const cx=u-v,cy=(u+v+1)*.53,wall=t==='#';
      const lock=({A:1,B:2,E:need})[t]||0,shut=(mask&lock)!==lock;
      const material=({a:'a',A:'a',b:'b',B:'b',E:'exit',S:'spawn','~':'hazard'})[t];
      const ink=palette[material],n=route.get(i+j*w);
      if(wall)block(cx,cy,.56,'#475e73','#172939','#243a50');
      else if(shut)block(cx,cy,.62,ink,'#4f3d30','#a75b31');
      else{
        const base=t==='~'?palette.hazard:(i+j)%2?'#192837':'#203244';
        block(cx,cy,.08,base,'#0a141d','#0a141d');
        if(n!==undefined){
          ctx.fillStyle=n<=turn?palette.exit:'#7698aa';
          ctx.beginPath();ctx.arc(cx,cy-.08,.14,0,Math.PI*2);ctx.fill();
        }
      }
      if(ink&&t!=='~'||i===x&&j===z){
        const here=i===x&&j===z,py=cy-(shut ? .96 : .66);
        ctx.fillStyle=here?palette.amber:ink;
        ctx.beginPath();ctx.arc(cx,py,.59,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#071720';ctx.font='bold .81px monospace';ctx.textAlign='center';
        ctx.textBaseline='middle';ctx.fillText(here?'●':t,cx,py);
      }
    }
  }

  return function showExport(map){
    const current=++ticket,scene=ExportGeometry.build(map),{proof,need}=scene;
    const [sx,sz,heading]=proof.spawn,stem=slug(proof.name);
    $('targetMap').textContent=proof.name+' · '+proof.route.length+' steps · '+proof.route.length*2+' m';
    $('targetProof').textContent='Spawn X '+sx/1000+' m / Z '+sz/1000+' m · Facing '+heading+
      '\n2 m cells · 250 mm clearance\n'+proof.events.replaceAll('.','').split('').join(' → ');
    $('launch').href='https://qsolkcb.github.io/PhaseOne/relay.html'+Translator.fragment(proof);
    $('saveTarget').onclick=()=>download(stem+'.phaseone.json',proof);
    $('translator').showModal();
    $('translator').scrollTop=0;
    let rotation=0;
    const points=[{x:(sx-1000)/2000,z:(sz-1000)/2000,mask:0}];
    for(const [n,d] of [...proof.route].entries()){
      const {x,z,mask}=points.at(-1),[dx,dz]=Level.directions[Level.compass.indexOf(d)];
      points.push({x:x+dx,z:z+dz,mask:mask|Level.bit(proof.events[n])});
    }
    function paint(){
      const n=Number(slider.value),p=points[n];
      preview(scene,points,n,rotation);
      $('exState').textContent='Step '+n+' / '+proof.route.length+' · '+n*2+' m';
      $('exMask').textContent=['a','b'].filter(t=>need&Level.bit(t)).map(t=>
        t.toUpperCase()+(p.mask&Level.bit(t)?' open':' locked')).concat(p.mask===need?'Exit open':'Exit locked').join(' · ');
      $('exNext').textContent=n===proof.route.length?'Restart ↺':'Next event →';
    }
    slider.max=proof.route.length;slider.value=0;slider.oninput=paint;
    $('exRotate').onclick=()=>{rotation=(rotation+1)%4;paint();};
    $('exNext').onclick=()=>{
      const n=Number(slider.value);
      const i=proof.events.slice(n).search(/[^.]/);
      slider.value=i<0?0:n+i+1;paint();
    };
    paint();
    const receipt=$('exReceipt'),buttons=[...document.querySelectorAll('.exAsset')];
    receipt.title='';
    receipt.textContent='Single map from spawn · No combat or campaign state.';
    for(const button of buttons){
      button.disabled=false;
      button.onclick=async()=>{
        buttons.forEach(b=>b.disabled=true);
        const request={api:LevelEdit.version,op:'export',map,format:button.dataset.format};
        try{
          const reply=await LevelEdit.run(request);
          if(current!==ticket||!$('translator').open)return;
          if(!reply.ok)throw Error(reply.issues[0].message);
          const file=reply.result,link=document.createElement('a');
          const data=file.encoding==='base64'?Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)):file.content;
          link.href=URL.createObjectURL(new Blob([data],{type:file.mime}));
          link.download=stem+'.'+file.extension;
          link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
          receipt.textContent=link.download+' · '+file.bytes+' bytes · SHA-256 '+file.sha256.slice(0,16)+'…';
          receipt.title=file.sha256;
        }catch(error){receipt.textContent=error.message;}
        finally{if(current===ticket)buttons.forEach(b=>b.disabled=false);}
      };
    }
  };
})();
