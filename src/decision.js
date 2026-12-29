// QSOL-IMC · Apache-2.0. Compare replays, never the character offsets of their logs.
const Decision=(()=>{
  const cjs=typeof module!=='undefined';
  const B=cjs?require('./debrief.js'):Debrief;
  const D=cjs?require('./director.js'):Director;
  const L=cjs?require('./engine.js'):Level;
  const player=['hp','at','status','mask','ammo','shots','kills'];
  const drone=['at','hp','charge','rest','lock','clock'];
  const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);

  // Static differences at spawn (e.g. a heavy's extra HP) must not count as
  // another response on every subsequent turn. Compare by unit number.
  function change(a,b,prevA,prevB){
    function fields(keys,left,right,oldLeft,oldRight,unit){
      for(const key of keys){
        const x=left?.[key],y=right?.[key];
        if(equal(x,y))continue;
        if(prevA&&equal(x,oldLeft?.[key])&&equal(y,oldRight?.[key]))continue;
        return {turn:a.turn,key,left:x,right:y,unit};
      }
    }
    const person=fields(player,a,b,prevA,prevB);
    if(person)return person;
    const trigger=fields(['triggers'],a,b,prevA,prevB);
    if(trigger)return trigger;
    const units=new Set([...a.drones,...b.drones].map(d=>d.unit));
    for(const unit of units){
      const at=f=>f?.drones.find(d=>d.unit===unit);
      const diff=fields(drone,at(a),at(b),at(prevA),at(prevB),unit);
      if(diff)return diff;
    }
  }

  // Use the actual post-turn patrol positions, cover and relay mask. A clear
  // ray beyond sensor range cannot start an attack. A runner also needs contact.
  function scene(g,review,t){
    const frame=review.frames[Math.min(t,review.summary.turns)],{at,mask}=frame;
    const cover=[];
    for(const [dx,dy] of L.directions){
      const x=at[0]+dx,y=at[1]+dy;
      if(L.blocked(g.cells[y*g.w+x],mask,g.need))cover.push([x,y]);
    }
    const rays=frame.drones.map(({unit,at:from,charge})=>{
      const {kind}=review.file.layout.units[unit-1],range=D.roles[kind].range;
      const distance2=(from[0]-at[0])**2+(from[1]-at[1])**2;
      let block=null;
      const clear=D.clear(g,from,at,mask,(x,y)=>{block=[x,y];});
      const seen=clear&&distance2<=range*range;
      const damage=frame.hits.find(h=>h.unit===unit)?.damage||0;
      return {unit,kind,from,range,distance2,block,seen,charge,damage};
    });
    return {frame,held:t>frame.turn,cover,rays};
  }

  function compare(kit,files){
    const pair=files.map(file=>B.inspect(kit,file));
    const [a,b]=pair.map(r=>r.frames),end=Math.max(a.length,b.length)-1;
    let state=null,response=null,impact=null,command=null;
    for(let t=0;t<=end;t++){
      const x=a[t],y=b[t];
      // A missing turn is different from an accepted wait. Never compare
      // against a repeated final frame after one of the recordings stops.
      if(!command&&x?.action!==y?.action)
        command={turn:t,left:x?.action??null,right:y?.action??null};
      if(!x||!y)break;
      if(!impact&&player.some(k=>!equal(x[k],y[k])))impact=change(x,y);
      if(!state)state=change(x,y)||null;
      if(t&&!response)response=change(x,y,a[t-1],b[t-1])||null;
    }
    function seek(t){
      if(!Number.isInteger(t)||t<0||t>end)throw RangeError('Choose a turn on the timeline.');
      return pair.map(r=>scene(kit.g,r,t));
    }
    function branch(side,t){
      // prefix checks the real turn, rejecting held, terminal and invalid frames.
      return structuredClone(pair[side].prefix(t));
    }
    return {pair,end,state,response,impact,command,seek,branch};
  }
  return {compare};
})();
if(typeof module!=='undefined')module.exports=Decision;
