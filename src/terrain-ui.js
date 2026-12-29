// Apache-2.0 · North-up plans from the same site generator as the export.
function TerrainPreview(el,pause){
  const seed=el('Seed'),mode=el('Terrain'),select=el('Site'),panel=el('Sites'),toggle=el('Preview');
  let current;
  function install(world){
    current=world;
    select.replaceChildren();
    for(const [label,source] of [['Combat demo',rainlineWorld],['This world',world]]){
      const group=document.createElement('optgroup');
      group.label=label;
      source.levels.forEach(({map},i)=>group.append(new Option(label+' · '+map.name,i)));
      select.append(group);
    }
    refresh();
  }
  function source(){return select.selectedIndex<rainlineWorld.levels.length?rainlineWorld:current;}
  function refresh(){
    if(panel.hidden)return;
    el('Fields').replaceChildren();
    el('Field').disabled=!seed.validity.valid;
    if(!seed.validity.valid){
      el('SiteInfo').textContent='Enter a whole seed from 0 to 4294967295.';
      return;
    }
    const value=(seed.valueAsNumber+Number(select.value))>>>0;
    el('SiteInfo').textContent='Site seed '+value;
    for(const option of mode.options){
      const field=RainlineTerrain.site(value,option.value);
      const card=document.createElement('figure'),label=document.createElement('figcaption');
      const title=document.createElement('b'),canvas=document.createElement('canvas'),details=document.createElement('p');
      title.textContent=option.text;
      label.append(title);
      if(option.selected){card.className='chosen';label.append('Selected for export');}
      canvas.setAttribute('aria-label',option.text+' · '+select.selectedOptions[0].text);
      details.textContent=plan(canvas,field);
      card.append(label,canvas,details);
      el('Fields').append(card);
    }
  }
  function plan(canvas,{rows,heights,channel}){
    canvas.width=canvas.height=840;
    const c=canvas.getContext('2d'),w=RainlineTerrain.width;
    c.setTransform(10,0,0,10,420,420);
    const circle=(x,z,r)=>{c.beginPath();c.arc(x,z,r,0,Math.PI*2);};
    c.save();circle(0,0,39);c.clip();
    c.fillStyle='#36504a';c.fillRect(-40,-40,80,80);
    let grade=0;
    if(heights.length){
      // Compare both triangles of each 2 m cell, using the exported diagonal.
      for(let z=-40;z<40;z+=2)for(let x=-40;x<40;x+=2){
        const i=(z+48)/2*w+(x+48)/2,a=heights[i],b=heights[i+1],d=heights[i+w],e=heights[i+w+1];
        if(Math.hypot(x+1,z+1)<=39)grade=Math.max(grade,Math.hypot(b-a,d-a),Math.hypot(b-e,d-e));
        const h=(a+b+d+e)/4000,light=30+3*Math.floor(h*2)+(b+d-a*2)*.012;
        c.fillStyle='hsl('+(157-h*17)+' 24% '+light+'%)';
        c.fillRect(x,z,2,2);
      }
      c.beginPath();
      channel.forEach((x,i)=>c.lineTo(x,i*2-48));
      c.lineWidth=2;c.strokeStyle='#4aa6bb';c.stroke();
      c.fillStyle='#b3ebff';c.font='bold 3px sans-serif';
      for(const i of [10,24,38])c.fillText('↓',channel[i]-1,i*2-48);
    }
    c.lineWidth=.13;c.strokeStyle='#eef7ff38';c.beginPath();
    for(let i=-30;i<=30;i+=10){
      c.moveTo(i,-39);c.lineTo(i,39);c.moveTo(-39,i);c.lineTo(39,i);
    }
    c.stroke();
    c.fillStyle='#f4fff7';
    for(let z=24;z>-24;z-=4){circle(0,z,.4);c.fill();}
    for(const x of [-14,14])for(const z of [-18,18]){circle(x,z,.4);c.fill();}
    let vegetation=0,cover=0;
    for(const [kind,x,z] of rows){
      if(kind==='rush'){
        vegetation++;c.strokeStyle='#c6dc83';c.lineWidth=.33;
        c.beginPath();c.moveTo(x-.4,z-.8);c.lineTo(x,z+.6);c.lineTo(x+.5,z-.6);c.stroke();
      }else if(kind==='fir'){
        vegetation++;c.fillStyle='#99d49c';c.beginPath();
        c.moveTo(x,z-1.4);c.lineTo(x+1.1,z+1);c.lineTo(x-1.1,z+1);c.fill();
      }else if(!['relay','cache','exit'].includes(kind)){
        cover++;
        c.fillStyle=kind==='hut'?'#e1cec1':kind==='tower'?'#ff9766':'#b4c0c8';
        if(kind==='hut'){
          c.fillRect(x-3,z-2.5,6,5);c.fillStyle='#475054';c.fillRect(x-1,z-2.5,2,5);
        }else if(kind==='log')c.fillRect(x-2,z-.4,4,.8);
        else if(kind==='tower')c.fillRect(x-1.2,z-1.2,2.4,2.4);
        else{circle(x,z,kind==='scree'?.85:1.1);c.fill();}
      }
    }
    c.restore();circle(0,0,39);c.lineWidth=.2;c.strokeStyle='#95abbc';c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.font='bold 2.5px sans-serif';
    c.fillStyle='#dbe7ef';c.fillText('N ↑',-35,-36);c.fillText('10 m',34,35);
    c.fillRect(29,37,10,.3);
    const labels={relay:['Relay','#83edfb'],cache:['Cache','#ffd675'],exit:['Arch','#c6fe88'],start:['Start','#fff']};
    for(const [kind,x,z] of [...rows,['start',0,24]]){
      if(!labels[kind])continue;
      const [txt,col]=labels[kind],offset=kind==='cache'?4:kind==='start'?5:-5;
      c.fillStyle='#10212c';c.fillRect(x-5,z+offset-1.9,10,3.8);
      c.fillStyle=col;circle(x,z,1);c.fill();c.fillText(txt,x,z+offset);
    }
    const fall=channel.length?(heights[6*w+24+Math.sign(channel[6])*7]-heights[42*w+24+Math.sign(channel[42])*7])/1000:0;
    return 'Peak slope '+(Math.atan(grade/2000)*180/Math.PI).toFixed(1)+'° · '+
      (fall?fall.toFixed(2)+' m fall south over 72 m':'Flat drainage')+' · '+vegetation+' plants · '+cover+' cover objects';
  }
  toggle.onclick=()=>{
    pause();panel.hidden=!panel.hidden;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    toggle.textContent=panel.hidden?'Preview terrain':'Hide preview';
    refresh();
    if(!panel.hidden)panel.scrollIntoView({block:'nearest'});
  };
  select.onchange=mode.onchange=seed.oninput=refresh;
  el('Field').onclick=async()=>{
    if(!seed.reportValidity())return;
    const reply=await LevelEdit.run({api:LevelEdit.version,op:'world',format:'rainline',world:source(),
      terrain:mode.value,seed:seed.valueAsNumber,preview:true});
    if(reply.ok)download('rainline.terrain.json',reply.result,true);
    else el('SiteInfo').textContent=reply.issues[0].message;
  };
  return {install};
}
