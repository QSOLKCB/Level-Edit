// QSOL-IMC · Apache-2.0. Compile a proof using the editor's actual movement rules.
const Translator=(()=>{
  const engine=typeof module!=='undefined'?require('./engine.js'):Level;
  function phaseOne(source){
    const report=engine.check(source);
    if(!report.ok)throw Object.assign(new Error(report.issues[0].message),{issue:report.issues[0]});
    const map=engine.compile(source),g=engine.world(map),route=report.route;
    const spawn=[g.start%g.w*2000+1000,Math.floor(g.start/g.w)*2000+1000,route[0]];
    let pos=g.start,mask=0,edges='',events='';
    for(const dir of route){
      // One bit per traversable neighbour at departure, including the way back.
      let pass=0;
      for(let d=0;d<4;d++)if(engine.move(g,pos,mask,d))pass|=1<<d;
      edges+=pass.toString(16);
      const next=engine.move(g,pos,mask,engine.compass.indexOf(dir));
      const t=g.cells[next.pos];
      events+=next.mask!==mask||'ABE'.includes(t)?t:'.';
      ({pos,mask}=next);
    }
    return {format:'phaseone/1',name:map.name,rows:map.rows,rooms:map.rooms||[],
      cellMM:2000,clearanceMM:250,spawn,route,edges,events};
  }
  function fragment(data){
    const bytes=new TextEncoder().encode(JSON.stringify(data));
    let s='';
    for(const b of bytes)s+=String.fromCharCode(b);
    return '#le='+btoa(s);
  }
  return {phaseOne,fragment};
})();
if(typeof module!=='undefined')module.exports=Translator;
