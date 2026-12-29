// QSOL-IMC · Apache-2.0 · Metres, Y up, east +X and south +Z.
// One description for glTF, the engine scenes and the editor preview.
const ExportGeometry=(()=>{
  const T=typeof module!=='undefined'?require('./translator.js'):Translator;
  const L=typeof module!=='undefined'?require('./engine.js'):Level;
  function trace(proof){
    let mask=0;
    return L.trace(L.world(proof),proof.route).map(([x,z],i)=>{
      if(i)mask|=L.bit(proof.events[i-1]);
      return {x,z,mask};
    });
  }
  const palette={
    deck:'#34465b',tile:'#52667a',wall:'#223448',rim:'#70879b',hazard:'#ef5428',
    door:'#132335',amber:'#ffad43',a:'#33caff',b:'#bd91ff',exit:'#69f4bf',spawn:'#f5fafc'
  };
  // Only merge static terrain. A moving shutter always owns its whole cell.
  function blocks(rows,emit){
    const taken=new Set(),w=rows[0].length;
    for(let z=0;z<rows.length;z++)for(let x=0;x<w;x++){
      const type=rows[z][x];
      if(!'#~'.includes(type)||taken.has(z*w+x))continue;
      const free=(u,v)=>rows[v]?.[u]===type&&!taken.has(v*w+u);
      let dx=1,dz=1;
      while(free(x+dx,z))dx++;
      outer:while(z+dz<rows.length){
        for(let i=0;i<dx;i++)if(!free(x+i,z+dz))break outer;
        dz++;
      }
      for(let i=0;i<dx;i++)for(let j=0;j<dz;j++)taken.add((z+j)*w+x+i);
      emit(type,2*x+dx,2*z+dz,2*dx,2*dz);
    }
  }
  function build(source){
    const proof=T.phaseOne(source),{rows,spawn}=proof,width=rows[0].length*2,depth=rows.length*2;
    const cells=rows.join(''),need=Number(cells.includes('a'))+2*Number(cells.includes('b'));
    const boxes=[];
    function box(material,x,y,z,w,h,d,solid=false,requires=0){
      boxes.push({material,center:[x,y,z],size:[w,h,d],solid,requires});
    }
    box('deck',width/2,-.125,depth/2,width,.25,depth,true);
    blocks(rows,(t,x,z,w,d)=>{
      if(t==='~'){
        box('hazard',x,.18,z,w,.36,d,true);
        box('amber',x,.365,z,w-.24,.01,d-.24);
      }else{
        box('wall',x,1.5,z,w,3,d,true);
        box('rim',x,3.04,z,w-.04,.08,d-.04);
      }
    });
    rows.forEach((row,j)=>[...row].forEach((t,i)=>{
      if('#~'.includes(t))return;
      const x=i*2+1,z=j*2+1;
      const color=({S:'spawn',a:'a',b:'b',E:'exit'})[t];
      box('tile',x,.005,z,1.96,.01,1.96);
      if(color){
        box('door',x,.025,z,1.52,.03,1.52);
        box(color,x,.055,z,1.32,.03,1.32);
        box('deck',x,.08,z,.99,.02,.99);
        if(t!=='S')box(color,x,.38,z,.36,.58,.36,false,t==='a'?1:t==='b'?2:0);
      }
      const lock=({A:1,B:2,E:need})[t];
      if(lock){
        const band=t==='E'?'exit':t.toLowerCase();
        box('door',x,1.5,z,2,3,2,true,lock);
        for(const y of [.24,1.48,2.68])box(band,x,y,z,2.02,.12,2.02,false,lock);
        box('amber',x,3.02,z,1.74,.04,1.74,false,lock);
      }
    }));
    const facing='NESW'.indexOf(spawn[2]);
    return {proof,need,width,depth,eye:[spawn[0]/1000,1.55,spawn[1]/1000],
      facing,palette,boxes};
  }

  // All boxes reuse one indexed, flat-shaded unit cube and vary by transform.
  function glb(scene){
    const {proof,eye,facing,boxes,palette}=scene;
    const positions=[],normals=[],indices=[];
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const first=positions.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const p=[0,0,0],n=[0,0,0];
        n[axis]=sign;p[axis]=sign/2;
        p[(axis+1)%3]=u/2;p[(axis+2)%3]=sign*v/2;
        positions.push(...p);normals.push(...n);
      }
      for(const i of [0,1,2,0,2,3])indices.push(first+i);
    }
    const keys=Object.keys(palette);
    const linear=n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
    const materials=keys.map(name=>{
      const rgb=palette[name].slice(1).match(/../g).map(x=>+linear(parseInt(x,16)/255).toFixed(6));
      return {name,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:.18,roughnessFactor:.68},
        ...(['amber','a','b','hazard','exit'].includes(name)?{emissiveFactor:rgb}:{})};
    });
    const meshes=keys.map((name,material)=>({name,primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material}]}));
    const k=.7071067811865476;
    const rotation=[[0,0,0,1],[0,-k,0,k],[0,1,0,0],[0,k,0,k]][facing];
    const nodes=[{name:'Spawn',camera:0,translation:eye,rotation},
      ...boxes.map(({material,center,size,solid,requires},i)=>({
        name:material+'_'+i,mesh:keys.indexOf(material),translation:center,scale:size,extras:{solid,requires}
      }))];
    const binary=new Uint8Array(648),view=new DataView(binary.buffer);
    [...positions,...normals].forEach((n,i)=>view.setFloat32(4*i,n,true));
    indices.forEach((n,i)=>view.setUint16(576+2*i,n,true));
    const json={asset:{version:'2.0',generator:'Level-Edit LE-019'},scene:0,
      scenes:[{name:proof.name,nodes:nodes.map((_,i)=>i),extras:{levelEdit:proof}}],
      nodes,meshes,materials,cameras:[{type:'perspective',perspective:{yfov:1.2,znear:.05,zfar:180}}],
      buffers:[{byteLength:binary.length}],
      bufferViews:[{buffer:0,byteLength:288,target:34962},{buffer:0,byteOffset:288,byteLength:288,target:34962},
        {buffer:0,byteOffset:576,byteLength:72,target:34963}],
      accessors:[{bufferView:0,componentType:5126,count:24,type:'VEC3',min:[-.5,-.5,-.5],max:[.5,.5,.5]},
        {bufferView:1,componentType:5126,count:24,type:'VEC3'},
        {bufferView:2,componentType:5123,count:36,type:'SCALAR',min:[0],max:[23]}]};
    const body=new TextEncoder().encode(JSON.stringify(json)),size=(body.length+3)&~3;
    const data=new Uint8Array(28+size+binary.length),out=new DataView(data.buffer);
    const word=(i,v)=>out.setUint32(i,v,true);
    word(0,0x46546c67);word(4,2);word(8,data.length);
    word(12,size);word(16,0x4e4f534a);
    data.fill(32,20,20+size);data.set(body,20);
    word(20+size,binary.length);word(24+size,0x004e4942);data.set(binary,28+size);
    return data;
  }
  return {build,glb,trace};
})();
if(typeof module!=='undefined')module.exports=ExportGeometry;
