// QSOL-IMC · Apache-2.0 · Standalone engine adapters for checked tile maps.
const Exporter=(()=>{
  const G=typeof module!=='undefined'?require('./geometry.js'):ExportGeometry;
  const formats={
    godot:['tscn','text/plain'],
    three:['mjs','text/javascript'],
    glb:['glb','model/gltf-binary']
  };
  // Keep the report separate so a preview never changes the exported bytes.
  const targets={
    phaseone:{
      label:'PhaseOne',collision:'Relay Lab checks four edges per step.',
      locks:'The player verifies one route and applies relay changes on entry.',
      loss:'The file carries a movement proof. Keep the player separately.'
    },
    godot:{
      label:'Godot 4',collision:'Grid movement with static bodies and box shapes.',
      locks:'Open shutters hide and their collision shapes switch off.',
      loss:'The scene includes a controller. Supply a Godot 4 project.'
    },
    three:{
      label:'Three.js',collision:'Grid checks and visible collider meshes. No physics solver.',
      locks:'Open shutters leave the collider list. Read it again after moving.',
      loss:'Supply Three.js and a host page to run the module.'
    },
    glb:{
      label:'Blender / glTF',collision:'Mesh extras mark solid parts. No active colliders.',
      locks:'The host must read the requires mask to open shutters.',
      loss:'Static geometry and proof only. No controller or playable campaign.'
    }
  };
  function summary(source,target){
    const {proof,need,eye}=G.build(source),{rows,spawn,route}=proof;
    const mm=target==='phaseone',cells=rows.join('');
    const points=G.trace(proof),cell=[points[0].x,points[0].z];
    const gates={A:cells.split('A').length-1,B:cells.split('B').length-1,exitMask:need};
    const events=[];
    for(const [i,tile] of [...proof.events].entries()){
      if(tile==='.')continue;
      const {x,z,mask}=points[i+1];
      events.push({step:i+1,cell:[x,z],tile,mask});
    }
    const rule=['Exit open at spawn.','Exit needs a.','Exit needs b.','Exit needs a + b.'][need];
    const locks=need?['a opens A (1)','b opens B (2)'].filter((_,i)=>need&(1<<i)).join(', ')+'. '+
      rule+' '+targets[target].locks:rule;
    const unsupported=[],losses=[];
    if(source.format==='plan/1'){
      unsupported.push('size','links','marks');
      losses.push('Room carving, links and marks become tiles.');
    }
    if(source.survey){
      unsupported.push('survey');
      losses.push('Survey checked and omitted.');
    }
    if(target==='godot'){
      unsupported.push('name');
      if(source.rooms)unsupported.push('rooms');
      losses.push('Map and room names are omitted.');
    }
    losses.push(targets[target].loss,'No Director layout, inventory, world links, passes or saved journey.');
    return {format:'le-interchange/1',target,label:targets[target].label,playable:target!=='glb',
      name:proof.name,size:[rows[0].length,rows.length],steps:route.length,
      units:mm?'mm':'m',cellSize:mm?proof.cellMM:proof.cellMM/1000,
      axes:{east:'+X',south:'+Z',...(mm?{}:{up:'+Y'})},
      spawn:{cell,position:mm?spawn.slice(0,2):eye,heading:spawn[2]},
      ...(target==='glb'?{blender:{east:'+X',south:'-Y',up:'+Z',spawn:[eye[0],-eye[2],eye[1]]}}:{}),
      collision:'Walls and magma block movement. '+targets[target].collision+
        (mm?' Half-width '+proof.clearanceMM+' mm.':''),
      locks,gates,events,unsupported,losses};
  }
  // Only validated tile symbols and numeric coordinates enter the GDScript.
  // User labels and room names never become script or resource paths.
  function godot({proof,eye,facing,need,boxes,palette}){
    const code=`extends Node3D
# Level-Edit LE-019 / Apache-2.0
const ROWS = ${JSON.stringify(proof.rows)}
const ROUTE = "${proof.route}"
const NEED = ${need}
const DELTA = [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]
var cell: Vector2i
var facing: int
var mask: int
var won: bool
var shutters: Array[Node3D] = []

func _ready():
    for part in get_children():
        if part.has_meta("requires"):
            shutters.append(part)
    reset()

func reset():
    cell = Vector2i(${(eye[0]-1)/2}, ${(eye[2]-1)/2})
    facing = ${facing}
    mask = 0
    won = false
    sync_view()

func blocked(at: Vector2i) -> bool:
    if at.x < 0 or at.y < 0 or at.y >= ROWS.size() or at.x >= ROWS[0].length():
        return true
    var tile: String = ROWS[at.y][at.x]
    return tile in ["#", "~"] or (tile == "A" and not (mask & 1)) or (tile == "B" and not (mask & 2)) or (tile == "E" and mask != NEED)

func step(direction: int) -> bool:
    if won or direction < 0 or direction > 3:
        return false
    var target: Vector2i = cell + DELTA[direction]
    if blocked(target):
        return false
    cell = target
    var tile: String = ROWS[cell.y][cell.x]
    if tile == "a":
        mask |= 1
    if tile == "b":
        mask |= 2
    won = tile == "E"
    sync_view()
    return true

func sync_view():
    $Spawn.position = Vector3(2 * cell.x + 1, 1.55, 2 * cell.y + 1)
    $Spawn.rotation.y = -facing * PI / 2.0
    for part in shutters:
        var required: int = part.get_meta("requires")
        var opened := (mask & required) == required
        part.visible = not opened
        if part.has_node("Shape"):
            part.get_node("Shape").disabled = opened
    var status := "EXIT REACHED" if won else "Facing " + "NESW"[facing]
    $HUD/Readout.text = "  LE–019    /    " + status + "    /    Relays " + ("A" if mask & 1 else "–") + ("B" if mask & 2 else "–") + "    /    WASD move    Q E turn    R restart  "

func _unhandled_key_input(event: InputEvent):
    if not event is InputEventKey or not event.pressed or event.echo:
        return
    match event.keycode:
        KEY_R: reset()
        KEY_Q, KEY_LEFT:
            facing = (facing + 3) % 4
            sync_view()
        KEY_E, KEY_RIGHT:
            facing = (facing + 1) % 4
            sync_view()
        KEY_W, KEY_UP: step(facing)
        KEY_S, KEY_DOWN: step((facing + 2) % 4)
        KEY_A: step((facing + 3) % 4)
        KEY_D: step((facing + 1) % 4)
        _: return
    get_viewport().set_input_as_handled()
`;
    const vec=a=>'Vector3('+a.join(', ')+')';
    const resources=['[gd_scene format=3]', '[sub_resource type="GDScript" id="Script"]\nscript/source = '+JSON.stringify(code)];
    const nodes=[`[node name="Level" type="Node3D"]
script = SubResource("Script")

[node name="Spawn" type="Camera3D" parent="."]
position = ${vec(eye)}
rotation_degrees = Vector3(0, ${-90*facing}, 0)
current = true
fov = 72.0

[node name="Torch" type="OmniLight3D" parent="Spawn"]
light_energy = 1.8
omni_range = 12.0

[node name="Sun" type="DirectionalLight3D" parent="."]
rotation_degrees = Vector3(-55, -35, 0)
light_energy = 1.4
shadow_enabled = true

[node name="World" type="WorldEnvironment" parent="."]
environment = SubResource("Sky")

[node name="HUD" type="CanvasLayer" parent="."]

[node name="Readout" type="Label" parent="HUD"]
offset_left = 14.0
offset_top = 14.0
theme_override_colors/font_shadow_color = Color(0, 0, 0, 1)
theme_override_constants/shadow_offset_x = 2
theme_override_constants/shadow_offset_y = 2`];
    resources.push(`[sub_resource type="Environment" id="Sky"]
background_mode = 1
background_color = Color(0.06, 0.12, 0.20, 1)
ambient_light_source = 3
ambient_light_color = Color(0.72, 0.83, 1, 1)
ambient_light_energy = 0.65
fog_enabled = true
fog_light_color = Color(0.16, 0.29, 0.43, 1)
fog_density = 0.014`);
    for(const [name,hex] of Object.entries(palette)){
      const color='Color('+hex.slice(1).match(/../g).map(v=>(parseInt(v,16)/255).toFixed(5)).join(', ')+', 1)';
      const lit=['amber','a','b','exit','hazard'].includes(name);
      resources.push(`[sub_resource type="StandardMaterial3D" id="Mat_${name}"]
albedo_color = ${color}${lit?'\nemission_enabled = true\nemission = '+color:''}`);
    }
    const meshes=new Map(),shapes=new Map();
    for(const [i,b] of boxes.entries()){
      const {material,size,solid,center,requires}=b,name=material+'_'+i;
      const key=material+':'+size;
      if(!meshes.has(key)){
        meshes.set(key,'Mesh_'+i);
        resources.push(`[sub_resource type="BoxMesh" id="Mesh_${i}"]
size = ${vec(size)}
material = SubResource("Mat_${material}")`);
      }
      const props='position = '+vec(center)+(requires?'\nmetadata/requires = '+requires:'');
      const mesh='mesh = SubResource("'+meshes.get(key)+'")';
      if(!solid){
        nodes.push(`[node name="${name}" type="MeshInstance3D" parent="."]
${props}
${mesh}`);
        continue;
      }
      const shape=size.join(',');
      if(!shapes.has(shape)){
        shapes.set(shape,'Shape_'+i);
        resources.push(`[sub_resource type="BoxShape3D" id="Shape_${i}"]
size = ${vec(size)}`);
      }
      nodes.push(`[node name="${name}" type="StaticBody3D" parent="."]
${props}

[node name="Visual" type="MeshInstance3D" parent="${name}"]
${mesh}

[node name="Shape" type="CollisionShape3D" parent="${name}"]
shape = SubResource("${shapes.get(shape)}")`);
    }
    return [...resources,...nodes].join('\n\n')+'\n';
  }

  function three(scene){
    // Static template keeps exported source identical across JS engines.
    const json=JSON.stringify(scene).replaceAll('<','\\u003c');
    return `// Level-Edit LE-019 · Apache-2.0. Supply the host application's THREE module.
const scene=${json};
export function createLevel(THREE){
  const {proof,eye,facing,boxes,need,palette}=scene;
  const root=new THREE.Group(),camera=new THREE.PerspectiveCamera(72,1,.05,180);
  const geometry=new THREE.BoxGeometry(1,1,1),materials={},solids=[],shutters=[];
  for(const [key,color] of Object.entries(palette)){
    const lit=['a','b','amber','exit','hazard'].includes(key);
    materials[key]=new THREE.MeshStandardMaterial({color,emissive:lit?color:0,emissiveIntensity:.65});
  }
  for(const [i,b] of boxes.entries()){
    const mesh=new THREE.Mesh(geometry,materials[b.material]);
    mesh.name=b.material+'_'+i;
    mesh.position.set(...b.center);
    mesh.scale.set(...b.size);
    mesh.userData={solid:b.solid,requires:b.requires};
    root.add(mesh);
    if(b.solid)solids.push(mesh);
    if(b.requires)shutters.push(mesh);
  }
  const delta=[[0,-1],[1,0],[0,1],[-1,0]];
  let x,z,dir,mask,won;
  function blocked(u,v){
    const t=proof.rows[v]?.[u];
    return !Number.isInteger(u)||!Number.isInteger(v)||!t||t==='#'||t==='~'||
      t==='A'&&!(mask&1)||t==='B'&&!(mask&2)||t==='E'&&mask!==need;
  }
  function sync(){
    camera.position.set(2*x+1,eye[1],2*z+1);
    camera.rotation.y=-dir*Math.PI/2;
    for(const m of shutters){
      const n=m.userData.requires;
      m.visible=(mask&n)!==n;
    }
  }
  function reset(){
    x=(eye[0]-1)/2;z=(eye[2]-1)/2;dir=facing;mask=0;won=false;sync();
  }
  function step(d){
    if(won||!Number.isInteger(d)||d<0||d>3)return false;
    const u=x+delta[d][0],v=z+delta[d][1];
    if(blocked(u,v))return false;
    x=u;z=v;
    const t=proof.rows[z][x];
    mask|=t==='a'?1:t==='b'?2:0;
    won=t==='E';sync();
    return true;
  }
  function key(k){
    const code=k.toLowerCase();
    if(code==='r')reset();
    else if(code==='q'||code==='arrowleft'){dir=(dir+3)%4;sync();}
    else if(code==='e'||code==='arrowright'){dir=(dir+1)%4;sync();}
    else {
      const offset={w:0,arrowup:0,d:1,s:2,arrowdown:2,a:3}[code];
      if(!Number.isInteger(offset))return false;
      step((dir+offset)%4);
    }
    return true;
  }
  function dispose(){
    root.removeFromParent();geometry.dispose();
    for(const m of Object.values(materials))m.dispose();
  }
  reset();
  return {root,camera,step,key,reset,blocked,dispose,route:proof.route,
    get state(){return {x,z,dir,mask,won};},
    get colliders(){return solids.filter(m=>m.visible);}};
}

// Optional standalone viewer. Renders on input and resize, with no animation loop.
export function mount(THREE,canvas,onChange=()=>{}){
  const level=createLevel(THREE),renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  const world=new THREE.Scene(),sun=new THREE.DirectionalLight(0xffecd4,2.1);
  sun.position.set(5,10,3);
  world.background=new THREE.Color(0x132438);
  world.fog=new THREE.FogExp2(0x253953,.03);
  world.add(level.root,sun,new THREE.HemisphereLight(0xe2efff,0x8497ba,1.7));
  function draw(){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
    renderer.setSize(w,h,false);
    level.camera.aspect=w/h;level.camera.updateProjectionMatrix();
    renderer.render(world,level.camera);onChange(level.state);
  }
  function press(event){
    if(!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.repeat&&level.key(event.key)){
      event.preventDefault();draw();
    }
  }
  const observer=new ResizeObserver(draw);
  observer.observe(canvas);
  canvas.tabIndex=0;canvas.addEventListener('keydown',press);canvas.focus();draw();
  return {level,draw,dispose(){
    observer.disconnect();canvas.removeEventListener('keydown',press);level.dispose();renderer.dispose();
  }};
}
`;
  }

  function encode(bytes){
    let text='';
    for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(text);
  }
  async function asset(source,target){
    if(!Object.hasOwn(formats,target))throw Error('Unknown export target');
    const scene=G.build(source),[extension,mime]=formats[target];
    const binary=target==='glb',content=binary?G.glb(scene):target==='godot'?godot(scene):three(scene);
    const bytes=binary?content:new TextEncoder().encode(content);
    return receipt(target,extension,mime,bytes,binary);
  }
  async function receipt(target,extension,mime,bytes,binary){
    if(!globalThis.crypto?.subtle)throw Object.assign(Error(),{issue:{code:'CRYPTO',message:'Use HTTPS, localhost or the standalone editor.'}});
    const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    const sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    return {format:'le-asset/1',target,extension,mime,bytes:bytes.length,sha256,
      encoding:binary?'base64':'utf8',content:binary?encode(bytes):new TextDecoder().decode(bytes)};
  }
  return {asset,receipt,encode,summary};
})();
if(typeof module!=='undefined')module.exports=Exporter;
