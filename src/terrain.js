// QSOL-IMC · Apache-2.0 · Shared by the field preview and the Godot packet.
// Metres in X,Z. Vertex heights are signed integer millimetres, north row first.
const RainlineTerrain=(()=>{
  const radius=48,spacing=2,width=49;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  function site(seed,terrain){
    const wet=terrain==='watershed';
    let state=seed;
    function roll(n){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      return state%n;
    }
    // Keep the full Classic draw order, including rejected brush positions.
    const side=roll(2)?1:-1;
    let rows=[['hut',side*8,10],['hut',-side*8,-10],['tower',-side*18,0],
      ['tower',side*18,-20],['relay',side*6,0],['cache',-side*4,16],['exit',0,-24]];
    const rocks=['basalt','split','scree','log','fir'];
    for(const x of [-24,-16,-8,8,16,24])for(const z of [-22,-14,-6,6,14,22]){
      if(!rows.some(p=>Math.abs(p[1]-x)<8&&Math.abs(p[2]-z)<8))rows.push([rocks[roll(5)],x,z]);
    }
    for(let i=0;i<65;i++){
      const x=roll(57)-28,z=roll(57)-28;
      if(Math.abs(x)>2&&Math.abs(z)>2&&Math.abs(Math.abs(x)-8)>3)rows.push(['rush',x,z]);
    }
    const heights=[],channel=[];
    if(wet){
      // The channel falls south. Even at a bend the nearest 2 m sample
      // stays within the flat bottom, one metre either side of the centre.
      const phase=roll(32),crest=23+roll(6),hill=roll(33)-16,rise=2200+roll(1401);
      for(let z=-radius;z<=radius;z+=spacing){
        const stream=side*(13+Math.abs((z+radius+phase)%32-16)/8);
        channel.push(stream);
        for(let x=-radius;x<=radius;x+=spacing){
          const bank=Math.abs(x-stream);
          let h=-42*z-680*(1-smooth((bank-1)/3));
          // Fade the crest before it reaches the north hut's level pad.
          const apron=smooth((Math.max(Math.abs(x+side*8),Math.abs(z+10))-4)/8);
          h+=rise*apron*smooth(1-((x+side*crest)/15)**2-((z-hill)/19)**2);
          h+=1750*smooth(1-((x-side*29)/11)**2-((z+hill)/17)**2);
          // Level the two hut pads, doorways and the arch foundations.
          for(const [cx,cz,r] of [[side*8,10,4],[-side*8,-10,4],[0,-24,2],[0,24,2]]){
            const blend=1-smooth((Math.max(Math.abs(x-cx),Math.abs(z-cz))-r)/2);
            h+=(-42*cz-h)*blend;
          }
          heights.push(Math.round(h*smooth((radius-Math.max(Math.abs(x),Math.abs(z)))/8)));
        }
      }
      // Keep the watercourse open and grow reeds along both banks.
      rows=rows.filter(([kind,x],i)=>i<7||kind!=='rush'&&x!==side*16);
      for(let z=-30;z<=30;z+=2){
        if(Math.abs(z)<=2)continue;
        const stream=channel[(z+radius)/spacing];
        for(const offset of [-1,1]){
          const x=stream+offset*(1+roll(7)/8);
          if(!rows.some(([kind,u,v])=>kind!=='rush'&&Math.abs(x-u)<3&&Math.abs(z-v)<4))
            rows.push(['rush',x,z]);
        }
      }
    }
    return {seed,terrain,rows,heights,channel};
  }
  function preview(world,base,seed,terrain){
    return {format:'le-terrain/1',base,seed,terrain,radius,spacing,width,
      sites:world.levels.map(({id,map},i)=>({id,name:map.name,...site((seed+i)>>>0,terrain)}))};
  }
  return {site,preview,radius,spacing,width};
})();
if(typeof module!=='undefined')module.exports=RainlineTerrain;
