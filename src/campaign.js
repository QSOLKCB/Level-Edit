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
  return {asset};
})();
if(typeof module!=='undefined')module.exports=GodotCampaign;
