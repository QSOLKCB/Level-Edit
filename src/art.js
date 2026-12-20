// Canvas artwork in normalized cell coordinates. No texture or font downloads.
const Art = (() => {
  const colours={S:'#71ffcd',E:'#ffb562',a:'#63dbff',b:'#db9aff',A:'#63dbff',B:'#db9aff','~':'#ff6539'};
  const labels={S:'▶',E:'↗',a:'a',b:'b',A:'A',B:'B'};
  function rect(c,col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function line(c,col,width,points){
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  }
  function tile(c,t,x,y,size,seed=0,wallEdge=true){
    c.save(); c.translate(x,y);c.scale(size/32,size/32);
    if(t==='#'){
      rect(c,wallEdge?'#1b2935':'#131d27',0,0,32.4,32.4);
      rect(c,wallEdge?'#31414f':'#192633',1,1,30,29);
      rect(c,wallEdge?'#3c4e5b':'#233241',2,2,28,2);
      rect(c,'#111b26',1,28,30,3);
      if(seed%5===0)for(let i=0;i<3;i++)rect(c,'#111d29',9,10+4*i,14,2);
      else {rect(c,'#0b17228a',5,6,2,2);rect(c,'#0b17228a',25,23,2,2);}
    } else {
      rect(c,'#344856',0,0,32.5,32.5);
      rect(c,seed%3===1?'#637580':'#586c78',.6,.6,31,31);
      line(c,'#81919a',1,[[1,30],[1,1],[30,1]]);
      rect(c,'#425765',4,4,1.6,1.6);rect(c,'#425765',26,26,1.6,1.6);
      if(t==='~'){
        rect(c,'#832e1c',0,0,32,32);rect(c,'#fb5f28',3,1,26,30);
        for(let i=-2;i<4;i++)line(c,'#ffb944',2.6,[[5,Math.max(2,i*7+3)],[27,Math.min(30,i*7+15)]]);
        rect(c,'#ffd375',5,1,2,30);
      }
    }
    c.restore();
  }
  function icon(c,t,x,y,s){
    if(!labels[t])return;
    c.save(); c.translate(x+s/2,y+s/2); c.scale(s/32,s/32);
    const col=colours[t],gate=t==='A'||t==='B';
    c.shadowBlur=s*.47;c.shadowColor=col;
    c.beginPath();
    if(gate)c.rect(-14,-14,28,28);
    else if(t==='S'||t==='E')c.arc(0,0,14,0,Math.PI*2);
    else {c.moveTo(0,-16);c.lineTo(16,0);c.lineTo(0,16);c.lineTo(-16,0);c.closePath();}
    c.fillStyle=gate?'#141d2b':col;c.fill();c.strokeStyle=gate?col:'#192733';c.lineWidth=2.4;c.stroke();c.shadowBlur=0;
    if(gate)for(const i of [-11,9])rect(c,col,i,-10,2,20);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=gate?col:'#0a1521';
    c.font='bold 18px monospace';c.fillText(labels[t],0,.6);c.restore();
  }
  function board(c,g,box,steps,hover,brush,proof){
    const {x,y,s}=box,{w,h,cells}=g;
    c.save();c.translate(x,y);
    c.fillStyle='#8296a9';c.font='10px monospace';c.textAlign='center';c.textBaseline='middle';
    const tick=s<16?5:2;
    for(let i=0;i<w;i+=tick)c.fillText(i,(i+.5)*s,-12);
    for(let j=0;j<h;j+=tick)c.fillText(j,-14,(j+.5)*s);
    c.shadowColor='#000b';c.shadowBlur=26;rect(c,'#09121b',-3,-3,w*s+6,h*s+6);c.shadowBlur=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const p=j*w+i,t=cells[p];
      const edge=[-1,1,w,-w].some(k=>cells[p+k]&&cells[p+k]!=='#');
      tile(c,t,i*s,j*s,s,(i*7+j*17+i*j)%23,edge);
    }
    for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
      const p=j*w+i;
      if(cells[p]==='#')continue;
      const u=i*s,v=j*s;
      if(cells[p-w]==='#')rect(c,'#08132177',u,v,s,s*.18);
      if(cells[p-1]==='#')rect(c,'#08132144',u,v,s*.11,s);
      if(cells[p+w]==='#')rect(c,'#aac6d7',u,v+s-2,s,1.4);
      if(cells[p+1]==='#')rect(c,'#99b5c7',u+s-2,v,1.4,s);
      if(cells[p-w]==='#'&&i%4===0){
        c.shadowColor='#65e2ff';c.shadowBlur=8;rect(c,'#93eaff',u+s*.14,v-2,s*.72,2.4);c.shadowBlur=0;
      }
    }
    if(steps.length){
      c.lineJoin='round';c.lineCap='round';
      const pts=steps.map(p=>[(p%w+.5)*s,(Math.floor(p/w)+.5)*s]);
      line(c,proof?'#68252a':'#0c3635da',s*.2,pts);
      c.setLineDash([s*.21,s*.19]);line(c,proof?'#ffac97':'#89ffde',s*.088,pts);c.setLineDash([]);
    }
    for(let p=0;p<cells.length;p++)icon(c,cells[p],p%w*s,Math.floor(p/w)*s,s);
    if(hover){
      const u=hover.x*s,v=hover.y*s;
      rect(c,'#ffffff33',u,v,s,s);c.strokeStyle=colours[brush]||'#ffd097';c.lineWidth=2;c.strokeRect(u,v,s,s);
    }
    c.restore();
  }

  // Draw a texture once per wall type and side. The walkthrough samples vertical strips.
  const textures=new Map();
  function surface(t){
    if(textures.has(t))return textures.get(t);
    const a=document.createElement('canvas');a.width=a.height=128;
    const c=a.getContext('2d'),hot=t==='~',tint=colours[t]||'#6ae6ec';
    const grad=c.createLinearGradient(0,0,0,128);
    for(const [k,v] of [[0,'#0d1821'],[.16,'#627788'],[.54,'#354552'],[1,'#0c1520']])grad.addColorStop(k,v);
    rect(c,grad,0,0,128,128);
    rect(c,'#101a24',4,12,120,106);rect(c,grad,7,15,114,100);
    for(const x of [10,111]){
      rect(c,'#182632',x,19,7,91);rect(c,'#647888',x+1,20,1,89);
      for(const y of [22,103])rect(c,'#85959c',x+2,y,3,3);
    }
    for(const y of [32,90])rect(c,'#151d28',18,y,92,2);
    c.shadowColor=tint;c.shadowBlur=12;rect(c,tint,24,6,80,4);rect(c,tint,20,111,88,2);c.shadowBlur=0;
    if(t==='#'){
      for(let i=0;i<7;i++)rect(c,'#172533',33,45+i*5,62,3);
      rect(c,'#afb8bc',80,82,15,2);
    }else{
      rect(c,'#1a2430',26,35,76,53);c.fillStyle=tint;c.font='bold 29px monospace';c.textAlign='center';
      c.fillText(hot?'///':t==='E'?'END':t,64,71);
      if(hot)for(let j=0;j<4;j++)rect(c,'#ff7e31',14,92+j*6,100,3);
      else {c.font='bold 9px monospace';c.fillText('LOCKED',64,84);}
    }
    textures.set(t,a);return a;
  }
  // Industrial drones rendered to transparent sprites, depth-clipped in columns.
  const drones=new Map();
  function drone({kind,tint}){
    if(drones.has(kind))return drones.get(kind);
    const sprite=document.createElement('canvas');sprite.width=sprite.height=128;
    const c=sprite.getContext('2d'),heavy=kind==='heavy',runner=kind==='runner';
    const steel=c.createLinearGradient(0,18,0,110);
    for(const [stop,col] of [[0,'#cee4e9'],[.18,'#507083'],[.32,'#20313e'],[.6,'#607483'],[1,'#101d26']])steel.addColorStop(stop,col);
    function shell(pts,fill){
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
      c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#08111a';c.lineWidth=3;c.stroke();
    }
    for(const sign of [-1,1]){
      c.save();c.translate(64,0);c.scale(sign,1);
      if(runner){
        shell([[19,52],[57,25],[44,65],[22,76]],steel);
        line(c,tint,4,[[28,58],[47,43]]);
        line(c,'#101a22',7,[[18,77],[33,87],[43,76]]);
      }else{
        shell([[23,45],[44,30],[58,44],[58,82],[40,95],[24,73]],steel);
        rect(c,tint,39,48,16,5);
        for(let j=0;j<4;j++)rect(c,'#0b1722',38,59+5*j,14,3);
        if(heavy){
          rect(c,'#0c1720',22,82,19,27);rect(c,'#626e7a',19,98,26,15);rect(c,tint,21,100,20,4);
        }else{
          line(c,'#0d1820',4,[[40,42],[45,11]]);rect(c,tint,43,8,5,6);
        }
      }
      c.restore();
    }
    shell([[31,48],[47,28],[81,28],[97,48],[90,82],[74,96],[54,96],[38,82]],steel);
    shell([[39,45],[89,45],[84,68],[64,75],[44,68]],'#0a141f');
    c.shadowColor=tint;c.shadowBlur=12;rect(c,tint,46,51,36,8);rect(c,'white',56,53,16,4);c.shadowBlur=0;
    for(const x of [55,62,69])rect(c,'#111a23',x,78,4,9);
    if(!heavy){rect(c,tint,54,96,20,4);rect(c,tint+'77',58,101,12,8);}
    drones.set(kind,sprite);return sprite;
  }
  function firstPerson(c,g,player,encounter){
    const {w,h,cells,need}=g,{pos,mask,dir}=player;
    const x=pos%w+.5,y=Math.floor(pos/w)+.5,[dx,dy]=player.aim||Level.directions[dir];
    const W=800,H=450, focal=450,depth=new Float32Array(W);
    const shade=c.createLinearGradient(0,0,0,H);
    for(const [k,col] of [[0,'#283642'],[.5,'#08121d'],[1,'#506475']])shade.addColorStop(k,col);
    rect(c,shade,0,0,W,H);
    for(let d=.5;d<16;d++){
      const off=focal*.5/d;
      for(const sign of [-1,1])rect(c,'#08152188',0,H/2+sign*off,W,2);
    }
    for(let i=-5;i<=5;i++){
      const vx=W/2+(i+.5)*H;
      line(c,'#0b1a2799',1,[[vx,0],[W/2,H/2],[vx,H]]);
    }
    for(let u=0;u<W;u++){
      const t=(u+.5-W/2)/focal,rx=dx-t*dy,ry=dy+t*dx;
      const ax=Math.abs(1/rx),ay=Math.abs(1/ry),ix=Math.sign(rx),iy=Math.sign(ry);
      let X=Math.floor(x),Y=Math.floor(y),a=ax*.5,b=ay*.5,d,side,tile;
      do {
        side=a>=b;
        if(side){Y+=iy;d=b;b+=ay;}else{X+=ix;d=a;a+=ax;}
        tile=cells[Y*w+X];
      }while(!Level.blocked(tile,mask,need));
      const f=side?x+d*rx:y+d*ry,k=Math.floor((f-Math.floor(f))*128);
      depth[u]=d;
      const size=focal/d,top=(H-size)/2;
      c.drawImage(surface(tile),k,0,1,128,u,top,1,size);
      c.globalAlpha=Math.min(.92,(side?.12:0)+d*.072);rect(c,'#071321',u,top,1,size);c.globalAlpha=1;
    }
    const sprites=[];
    for(let p=0;p<cells.length;p++){
      const t=cells[p];
      if(!((Level.bit(t)&&!(mask&Level.bit(t)))||(t==='E'&&mask===need)))continue;
      const vx=p%w+.5-x,vy=Math.floor(p/w)+.5-y,d=vx*dx+vy*dy;
      if(d<=0)continue;
      sprites.push({d,u:W/2+focal*(vy*dx-vx*dy)/d,t});
    }
    for(const bot of encounter?.bots||[]){
      const vx=bot.at[0]+.5-x,vy=bot.at[1]+.5-y,d=vx*dx+vy*dy;
      if(d>0)sprites.push({d,u:W/2+focal*(vy*dx-vx*dy)/d,bot});
    }
    for(const {d,u,t,bot} of sprites.sort((a,b)=>b.d-a.d)){
      if(bot){
        const size=focal*(bot.kind==='runner'?.65:bot.kind==='heavy'?1:.8)/d;
        const left=u-size/2,img=drone(bot);
        for(let k=Math.max(0,Math.ceil(left));k<Math.min(W,left+size);k++){
          if(depth[k]>d)c.drawImage(img,Math.floor((k-left)*128/size),0,1,128,k,(H-size)/2,1,size);
        }
        if(encounter.combat&&u>=0&&u<W&&d<depth[Math.floor(u)]){
          const y=Math.max(16,(H-size)/2-10),x=u-30;
          rect(c,'#07111bee',x-2,y-3,64,10);
          rect(c,bot.charge?'#ff645b':bot.tint,x,y,60*bot.hp/bot.max,4);
          if(bot.selected){
            const r=Math.min(90,Math.max(24,size*.47));
            for(const i of [-1,1])for(const j of [-1,1]){
              const a=u+i*r,b=H/2+j*r;
              line(c,'#ffbb6d',3,[[a-i*11,b],[a,b],[a,b-j*11]]);
            }
          }
        }
        continue;
      }
      const s=focal*.49/d;
      if(u<0||u>=W||depth[Math.floor(u)]<d)continue;
      icon(c,t,u-s/2,H/2-s/2,s);
    }
    // Miniature plan rotates the player arrow, keeping north fixed.
    const unit=Math.min(202/w,138/h),left=W-w*unit-20;
    rect(c,'#07101be8',left-7,13,w*unit+14,h*unit+14);
    for(let p=0;p<cells.length;p++){
      const t=cells[p],open=(Level.bit(t)&mask)||(t==='A'&&mask&1)||(t==='B'&&mask&2);
      const col=t==='#'?'#253745':open?'#6a818d':colours[t]||'#6a818d';
      rect(c,col,left+p%w*unit,20+Math.floor(p/w)*unit,unit-.4,unit-.4);
    }
    for(const [i,j] of encounter?.path||[]){
      rect(c,'#ffbc61',left+(i+.3)*unit,20+(j+.3)*unit,unit*.4,unit*.4);
    }
    for(const {at:[i,j],tint} of encounter?.bots||[])rect(c,tint,left+i*unit,20+j*unit,unit,unit);
    if(encounter&&!encounter.combat){
      const label='Pressure '+encounter.score+' / 100 · '+encounter.seen.length+' watching'+(encounter.zone?' · AMBUSH '+encounter.zone:'');
      rect(c,'#07101be8',14,H-47,Math.max(250,label.length*8+22),32);
      c.fillStyle=encounter.zone?'#ffc079':'#dceff6';c.font='bold 13px monospace';c.fillText(label,25,H-26);
    }
    c.save();c.translate(left+x*unit,20+y*unit);c.rotate(Math.atan2(dx,-dy));
    c.beginPath();c.moveTo(0,-8);c.lineTo(-5,5);c.lineTo(0,3);c.lineTo(5,5);c.closePath();
    c.strokeStyle='#132433';c.lineWidth=2;c.stroke();c.fillStyle='#fff';c.fill();c.restore();
  }
  function overlay(c,box,survey,selection,cursor){
    const {x,y,s}=box;
    c.save();c.translate(x,y);
    function outline([i,j,w,h],col){
      rect(c,col+'29',i*s,j*s,w*s,h*s);
      c.strokeStyle=col;c.lineWidth=2;c.setLineDash([6,3]);
      c.strokeRect(i*s+1,j*s+1,w*s-2,h*s-2);c.setLineDash([]);
    }
    for(const r of survey?.optionalRooms||[])outline(r,'#84deff');
    for(const [i,j] of survey?.checkpoints||[]){
      const a=i*s,b=j*s;
      c.strokeStyle='#ffc16b';c.lineWidth=Math.max(1.5,s*.08);
      c.strokeRect(a+1,b+1,s-2,s-2);
      rect(c,'#ffc16b',a,b,s*.34,s*.2);
    }
    if(selection)outline(selection,'#fffffa');
    if(cursor){
      const [i,j]=cursor;
      c.beginPath();c.arc((i+.5)*s,(j+.5)*s,s*.34,0,Math.PI*2);
      c.strokeStyle='#fff';c.lineWidth=2;c.fillStyle='#fb624e';c.fill();c.stroke();
    }
    c.restore();
  }

  return {tile,icon,board,overlay,firstPerson,colours,labels};
})();
