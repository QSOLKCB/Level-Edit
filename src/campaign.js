// QSOL-IMC · Apache-2.0 · Fixed project paths, data-only campaign payload.
const GodotCampaign=(()=>{
  const node=typeof module!=='undefined';
  const L=node?require('./engine.js'):Level;
  const A=node?require('./architect.js'):Architect;
  const D=node?require('./director.js'):Director;
  const C=node?require('./combat.js'):Combat;
  const E=node?require('./exporter.js'):Exporter;
  const utf8=text=>new TextEncoder().encode(text);

  // ZIP32, stored entries, fixed DOS epoch. Generate identical projects in
  // workers, offline browsers and the CLI without a compression dependency.
  function archive(files){
    const entries=[],directory=[];
    let offset=0;
    function header(size,...fields){
      const view=new DataView(new ArrayBuffer(size));
      for(const [at,value,wide] of fields)
        view[wide?'setUint32':'setUint16'](at,value,true);
      return new Uint8Array(view.buffer);
    }
    for(const [path,text] of Object.entries(files)){
      const name=utf8(path),data=utf8(text);
      let crc=-1;
      for(const b of data){
        crc^=b;
        for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
      }
      const shared=header(26,[0,20],[8,33],[10,~crc,1],[14,data.length,1],[18,data.length,1],[22,name.length]);
      entries.push(header(4,[0,0x04034b50,1]),shared,name,data);
      directory.push(header(6,[0,0x02014b50,1],[4,20]),shared,header(14,[10,offset,1]),name);
      offset+=30+name.length+data.length;
    }
    const count=Object.keys(files).length,size=directory.reduce((n,b)=>n+b.length,0);
    const end=header(22,[0,0x06054b50,1],[8,count],[10,count],[12,size,1],[16,offset,1]);
    const bytes=new Uint8Array(offset+size+end.length);
    let pos=0;
    for(const part of [...entries,...directory,end]){bytes.set(part,pos);pos+=part.length;}
    return bytes;
  }

  const project=`config_version=5

[application]
config/name="Level-Edit Campaign"
run/main_scene="res://main.tscn"

[display]
window/size/viewport_width=1280
window/size/viewport_height=800
window/stretch/mode="viewport"
window/stretch/aspect="keep"

[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
environment/defaults/default_clear_color=Color(0.026, 0.052, 0.085, 1)
`;
  const guide=`LEVEL-EDIT  /  020    FIELD COMMAND

Import project.godot into Godot 4 and press F5. The project opens at the
exported journey. N starts over, B restores the original export.
Use WASD or arrows to move one square. Z toggles tactical zoom.
Collect blue A and violet B on the deck to open the matching gates.
Green E is the exit. Earn passes and press the numbered key for an open link.
Cleared stages retain their relays and patrols. Return trips begin at spawn.

Combat is turn based. 1 Swift, 2 Tern, T cycle visible targets, F fire,
R reload, X adjacent pulse, Space wait. Red rings warn of incoming fire.
Step away from runners, break sight with sentries and leave a heavy's marked
square. Each new relay heals up to 25 HP and adds a magazine to each reserve.

K in the game saves a portable journey. L loads it after replay validation.
Use the Godot Project menu to open the user data folder, or press P in
the game to print the path. Saves are named by world revision. To transfer,
import world.json then the matching journey in Level-Edit or PhaseOne.
A fresh game does not erase a checkpoint. Only an explicit save replaces it.
A tactical simulation uses a fixed grid. Movement-only campaigns omit combat.

QSOL-IMC / Level-Edit runtime / Apache-2.0
`;
  function asset(world,report){
    const maps=Object.create(null);
    for(const {id,map,pass,layout} of world.levels){
      const {rows,name}=L.compile(map),g=L.world({rows});
      maps[id]={id,name,pass,rows,need:g.need,spawn:[g.start%g.w,Math.floor(g.start/g.w)],
        units:layout?.units||[],zones:layout?.zones||[]};
    }
    const data={maps,name:world.name,start:world.start,finish:world.finish,links:world.links,
      base:report.base,combat:world.format==='le-world/2',journey:report.journey,
      weapons:C.weapons,types:C.types,roles:D.roles};
    // Embed the payload in a scene property so Godot's PCK includes it even
    // when non-resource files are filtered out. Labels never become code.
    const packet=E.encode(utf8(A.canonical(data)));
    const scene=`[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://view.gd" id="1"]

[node name="FieldCommand" type="Node3D"]
script = ExtResource("1")
packet = "${packet}"

[node name="Camera" type="Camera3D" parent="."]
projection = 1
current = true

[node name="Sun" type="DirectionalLight3D" parent="."]
rotation_degrees = Vector3(-58, -32, 0)
light_energy = 1.25
shadow_enabled = true

[node name="Fill" type="DirectionalLight3D" parent="."]
rotation_degrees = Vector3(-30, 135, 0)
light_energy = 0.65
`;
    const bytes=archive({'project.godot':project,'main.tscn':scene,
      'rules.gd':node?require('./campaign-rules.js'):GodotRules,
      'view.gd':node?require('./campaign-view.js'):GodotView,
      'world.json':A.canonical(world),'journey.json':A.canonical(report.journey),'PLAY.txt':guide});
    return E.receipt('godot-campaign','zip','application/zip',bytes,true);
  }
  // Project world connectivity and Director rosters onto seeded outdoor sites.
  // A real-time run has its own clock and checkpoints, independent of the grid.
  function rainline(world,report,seed=21021,terrain='classic',preview=false){
    const T=node?require('./terrain.js'):RainlineTerrain;
    if(preview)return T.preview(world,report.base,seed,terrain);
    const library=node?require('./rainline-data.js'):RainlineData;
    const number=id=>world.levels.findIndex(level=>level.id===id);
    const levels=world.levels.map(({id,map,pass,layout})=>({
      name:map.name,pass,roles:(layout?.units||[]).map(u=>['runner','sentry','heavy'].indexOf(u.kind)),
      exits:world.links.filter(l=>l.from===id).map(l=>({to:number(l.to),requires:l.requires.map(number)}))
    }));
    const data={base:report.base,seed,terrain,levels,start:number(world.start),finish:number(world.finish)};
    if(terrain==='watershed')levels.forEach((level,i)=>level.field=T.site((seed+i)>>>0,terrain));
    const scene=`[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://range.gd" id="1"]

[node name="Rainline" type="Node3D"]
script = ExtResource("1")
packet = "${E.encode(utf8(A.canonical(data)))}"
foundry = "${library.foundry}"
foundry_size = ${library.foundrySize}
meshes = "${library.meshes}"
unpacked = ${library.size}
`;
    const play=`RAINLINE  /  ${terrain.toUpperCase()}     Seed ${seed}
Classic loads older checkpoints. Watershed uses its own save slot.
Import project.godot into Godot 4, press F5 and click once to enter.
WASD move, mouse look, left fire, right focus, R reload, 1–9 or wheel equip.
Tab opens the Field Armoury. Click a model, part or swatch. Drag to orbit.
Arrows cycle models and paint. O/F/B change optic, front and optional stock.
Tab returns. C cycles paint in play. K saves the entire loadout with the run.
X sends a short pulse without ammo. P toggles rain. Esc pauses.
M toggles local sound effects (initially muted). V toggles low motion.
Low motion hides rain, recoil and the damage flash. Labels stay visible.
Circle = link live, square = magazine empty, triangle = incoming attack.
These options last for the session. Close the armoury before changing them.
Use E at the cyan relay and collect the gold case for ammo and health.
Clear every drone. Break contact with runners, take cover from sentries,
and step out of a heavy's lock. Stay inside the storm perimeter.
Use E at the lime arch, then choose a numbered link. E cancels.
K saves, L restores at the landing, N starts over. Checkpoints are local
to this world revision and seed. Positions and attack timers reset.
The outdoor campaign uses world links, passes and drone types. It starts
fresh and does not replay tactical tile actions, patrols or ambush zones.

QSOL-IMC / Level-Edit and Weapon Model Foundry / Apache-2.0
Adapted Blender meshes and WMF-003A panels, Foundry 4b53549.
`;
    const bytes=archive({'project.godot':project.replace('Level-Edit Campaign','Level-Edit Rainline')
      .replace('viewport_height=800','viewport_height=720'),'main.tscn':scene,
      ...library.files,'world.json':A.canonical(world),'PLAY.txt':play});
    return E.receipt('godot-rainline','zip','application/zip',bytes,true);
  }
  return {asset,rainline};
})();
if(typeof module!=='undefined')module.exports=GodotCampaign;
