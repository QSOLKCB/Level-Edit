// Apache-2.0 · Carve a seeded room tree. Only add shortcuts within a gate's region.
const GeneratePlan=(()=>{
  const sizes={compact:[3,2],standard:[4,3],large:[6,4]};
  function generate(seed,size){
    if(!Object.hasOwn(sizes,size)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)
      throw Error('Invalid generator seed or size.');
    let state=seed;
    function pick(n){
      // Integer-only mixing keeps the same layout on all hosts, including seed zero.
      state=(state+0x9e3779b9)>>>0;
      let x=Math.imul(state^(state>>>16),0x21f0aaad);
      x=Math.imul(x^(x>>>15),0x735a2d97);
      return ((x^(x>>>15))>>>0)%n;
    }
    const [cols,rows]=sizes[size],n=cols*rows;
    const rooms=[],links=[],marks=[],points=[],checkpoints=[];
    for(let i=0;i<n;i++){
      const x=4+7*(i%cols),y=3+6*Math.floor(i/cols);
      const left=1+pick(2),top=1+pick(2);
      points.push([x,y]);
      rooms.push([x-left,y-top,left+2+pick(2),top+2+pick(2),'Bay '+(i+1)]);
    }
    const neighbours=i=>[i-cols,i+1,i+cols,i-1].filter(j=>j>=0&&j<n&&
      (Math.abs(i-j)===cols||Math.floor(j/cols)===Math.floor(i/cols)));
    const start=pick(n),parent=[],depth=[],order=[start],stack=[start];
    depth[start]=0;
    let exit=start;
    while(stack.length){
      const i=stack.at(-1),free=neighbours(i).filter(j=>depth[j]===undefined);
      if(!free.length){stack.pop();continue;}
      const j=free[pick(free.length)];
      parent[j]=i;depth[j]=depth[i]+1;
      if(depth[j]>depth[exit])exit=j;
      order.push(j);stack.push(j);
      links.push([...points[i],...points[j]]);
    }
    marks.push([...points[start],'S'],[...points[exit],'E']);
    const path=[];
    for(let i=exit;i!==start;i=parent[i])path.push(i);
    path.reverse();
    const gates=[path[Math.floor(path.length/3)],path[Math.floor(2*path.length/3)]];
    const region=[];
    region[start]=0;
    for(const i of order.slice(1)){
      const j=parent[i],gate=gates.indexOf(i);
      region[i]=region[j]+Number(gate>=0);
      if(gate>=0){
        const [x,y]=points[i],[u,v]=points[j];
        const at=x===u?[x,Math.min(y,v)+3]:[Math.min(x,u)+3,y];
        marks.push([...at,'AB'[gate]]);checkpoints.push(at);
      }
    }
    for(let k=0;k<2;k++){
      const candidates=order.filter(i=>region[i]===k);
      const i=candidates[pick(candidates.length)], [x,y]=points[i];
      marks.push([x+(pick(2)?1:-1),y+(pick(2)?1:-1),'ab'[k]]);
    }
    for(const i of order){
      for(const j of neighbours(i)){
        if(j>i&&parent[j]!==i&&parent[i]!==j&&region[i]===region[j]&&pick(3)===0)
          links.push([...points[i],...points[j]]);
      }
      // Keep the central cross and all connectors free.
      if(pick(3)===0){
        const [x,y,w,h]=rooms[i],u=x+pick(2)*(w-1),v=y+pick(2)*(h-1);
        if(!marks.some(([a,b])=>a===u&&b===v))marks.push([u,v,'~']);
      }
    }
    return {format:'plan/1',name:'Foundry '+seed,size:[7*cols+2,6*rows+1],
      rooms,links,marks,survey:{checkpoints}};
  }
  return generate;
})();
if(typeof module!=='undefined')module.exports=GeneratePlan;
