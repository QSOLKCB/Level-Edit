# LE-022 · Rainline · World Builder real-time campaign · Apache-2.0
extends Node3D

const Layout = preload("res://layout.gd")
const Armoury = preload("res://armoury.gd")
const Field = preload("res://field.gd")
const CAPS = Armoury.CAPS
@export var foundry: String
@export var foundry_size: int
const KINDS = ["runner","sentry","heavy"]
const ARMOUR = [2,3,5]
const ARCH = Vector3(0,0,-24)
# Always embedded by the exporter. Labels and geometry are data only.
@export var packet: String
@export var meshes: String
@export var unpacked: int
var campaign: Dictionary
var layout := Layout.new()
var watershed := false
var arch: Vector3
var landing: Vector3
var save_path: String
var choosing := false
var routes := Label.new()
var queued_shot := false
var queued_pulse := false
var damage := 0.0
var hit_mark := 0.0
var reticle := Label.new()
var land_huts := []
var art := {}
var land := Node3D.new()
var player := CharacterBody3D.new()
var eye := Camera3D.new()
var arsenal := Armoury.new()
var resume_after_rack := false
var rain := MultiMeshInstance3D.new()
var hud := Label.new()
var hint := Label.new()
var state: Dictionary
var bots := []
var relay: Vector3
var cache: Vector3
var note := ""
var notice := 0.0
var wait := 0.0
var flash := 0.0
var weather := 0.0
var drops := PackedVector3Array()
var active := false
var field := Field.new()
var rain_enabled := true

func _ready():
    campaign = JSON.parse_string(Marshalls.base64_to_utf8(packet))
    watershed = campaign.terrain=="watershed"
    save_path = "user://rainline-%d-%s-%d.json" % [4 if watershed else 3,campaign.base,campaign.seed]
    var raw := Marshalls.base64_to_raw(meshes).decompress(unpacked,FileAccess.COMPRESSION_DEFLATE)
    var data = JSON.parse_string(raw.get_string_from_utf8())
    for id in data.meshes:
        var surfaces := {}
        var mesh := ArrayMesh.new()
        for face in data.meshes[id]:
            var is_lamp:bool = face[0] in ["gold","red","acid","ice"]
            if not surfaces.has(is_lamp):
                surfaces[is_lamp]=SurfaceTool.new()
                surfaces[is_lamp].begin(Mesh.PRIMITIVE_TRIANGLES)
            var st:SurfaceTool = surfaces[is_lamp]
            st.set_color(Color(data.palette[face[0]]))
            var v := []
            for i in [1,2,3]:
                var p = face[i]
                v.append(Vector3(p[0],p[1],p[2])*0.001)
            st.set_normal((v[1]-v[0]).cross(v[2]-v[0]).normalized())
            for i in [0,2,1]:
                st.add_vertex(v[i])
        for is_lamp in surfaces:
            var mat := StandardMaterial3D.new()
            mat.vertex_color_use_as_albedo = true
            mat.vertex_color_is_srgb = true
            mat.cull_mode = BaseMaterial3D.CULL_DISABLED
            mat.roughness = 0.64
            if is_lamp: mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
            surfaces[is_lamp].set_material(mat)
            surfaces[is_lamp].commit(mesh)
        art[id] = mesh
    add_child(land)
    add_child(player)
    if watershed:
        player.floor_snap_length=.28
        player.floor_constant_speed=true
    else:
        player.motion_mode=CharacterBody3D.MOTION_MODE_FLOATING
    player.collision_layer = 4
    player.collision_mask = 1
    var cap := CapsuleShape3D.new()
    cap.radius = 0.32
    cap.height = 1.8
    var collision := CollisionShape3D.new()
    collision.shape = cap
    collision.position.y = 0.9
    player.add_child(collision)
    player.add_child(eye)
    eye.position.y = 1.62
    eye.near = 0.035
    add_child(arsenal)
    arsenal.setup(foundry,foundry_size)
    arsenal.changed.connect(equip)
    arsenal.closed.connect(toggle_rack)
    atmosphere()
    var layer := CanvasLayer.new()
    add_child(layer)
    for l in [hud,hint,routes]:
        layer.add_child(l)
        l.add_theme_font_size_override("font_size",19)
        l.add_theme_color_override("font_outline_color",Color("0c1b27"))
        l.add_theme_constant_override("outline_size",7)
    for l in [hud,hint]:
        var plate := StyleBoxFlat.new()
        plate.bg_color=Color("081925bc")
        plate.border_width_left=3
        plate.border_color=Color("6ae6d7")
        plate.content_margin_left=15
        plate.content_margin_right=15
        plate.content_margin_top=9
        plate.content_margin_bottom=9
        l.add_theme_stylebox_override("normal",plate)
        l.add_theme_font_size_override("font_size",17)
    layer.add_child(field)
    hud.position = Vector2(28,22)
    hud.size.x=884
    hud.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    hint.position = Vector2(28,625)
    routes.position = Vector2(52,210)
    routes.add_theme_font_size_override("font_size",23)
    var shade := StyleBoxFlat.new()
    shade.bg_color = Color("091822ec")
    shade.set_content_margin_all(20)
    routes.add_theme_stylebox_override("normal",shade)
    reticle.add_theme_font_size_override("font_size",24)
    reticle.add_theme_constant_override("outline_size",4)
    reticle.add_theme_color_override("font_outline_color",Color("081421"))
    layer.add_child(reticle)
    reticle.text = "+"
    reticle.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
    restart()

func restart():
    state = {"format":"rainline/4" if watershed else "rainline/3","base":campaign.base,"seed":campaign.seed,
        "route":[int(campaign.start)],"hp":100,"weapon":0,"mag":CAPS.duplicate(),"stock":Armoury.STOCK.duplicate(),
        "loadout":arsenal.defaults(),
        "power":[],"used":[],"enemies":[],"won":false}
    for level in campaign.levels:
        state.power.append(false)
        state.used.append(false)
        var hp := []
        for role in level.roles:
            hp.append(ARMOUR[int(role)])
        state.enemies.append(hp)
    load_site()

func site_id() -> int:
    return int(state.route.back())

func site_seed() -> int:
    return (int(campaign.seed) + site_id()) & 0xffffffff

func block(parent:Node3D,pos:Vector3,size:Vector3,col:String):
    var mesh := BoxMesh.new()
    mesh.size = size
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color(col)
    mesh.material = mat
    var m := MeshInstance3D.new()
    m.mesh = mesh
    m.position = pos
    parent.add_child(m)

func collider(parent:Node3D,pos:Vector3,size:Vector3,layer:=1):
    var body := StaticBody3D.new()
    var shape := CollisionShape3D.new()
    var box := BoxShape3D.new()
    box.size = size
    shape.shape = box
    body.collision_layer = layer
    body.position = pos
    parent.add_child(body)
    body.add_child(shape)
    return body

func place(id:String,pos:Vector3):
    var obj := MeshInstance3D.new()
    obj.mesh = art[id]
    obj.position = pos
    land.add_child(obj)
    match id:
        "hut":
            for s in [-1,1]:
                collider(obj,Vector3(2.9*s,1.4,0),Vector3(.2,2.8,5))
                for t in [-1,1]:
                    collider(obj,Vector3(2*s,1.4,2.4*t),Vector3(2,2.8,.2))
                collider(obj,Vector3(0,2.65,2.4*s),Vector3(2,.3,.2))
            collider(obj,Vector3(0,2.95,0),Vector3(6.58,.3,5.57))
        "exit":
            for s in [-1,1]:
                collider(obj,Vector3(1.6*s,1.8,0),Vector3(.42,3.6,.96))
            collider(obj,Vector3(0,3.62,0),Vector3(3.6,.25,.86))
        "relay","cache":
            if id == "relay":
                relay = pos
                collider(obj,Vector3(0,.9,0),Vector3(.9,1.8,.9))
            else:
                cache = pos
        "rush","runner","sentry","heavy":
            pass
        _:
            var size: Vector3 = {"tower":Vector3(2.45,9.5,2.45),"basalt":Vector3(2.3,2.1,2),
                "split":Vector3(2.3,2.1,2),"scree":Vector3(1.8,.85,1.4),"log":Vector3(4,.84,.8),
                "fir":Vector3(.45,8,.45)}[id]
            collider(obj,Vector3.UP*size.y/2,size)
    return obj

func ground_at(x:float,z:float) -> float:
    return layout.ground(x,z)

func load_site():
    field.clear()
    for child in land.get_children(): child.free()
    bots.clear()
    var site := site_id()
    land_huts.clear()
    layout.field=campaign.levels[site].field if watershed else {}
    var rows = layout.field.rows if watershed else layout.generate(site_seed())
    arch=ARCH+Vector3.UP*ground_at(0,-24)
    landing=Vector3(0,ground_at(0,24),24)
    wet_ground()
    if not watershed: collider(land,Vector3(0,-.15,0),Vector3(380,.3,380))
    var brush := []
    for p in rows:
        var at := Vector3(p[1],ground_at(p[1],p[2]),p[2])
        if p[0]=="hut": land_huts.append(at)
        if p[0]=="cache" and state.used[site]: cache=at
        elif watershed and p[0]=="rush": brush.append(Transform3D(Basis.IDENTITY,at))
        else: place(p[0],at)
    # Batch the short banks. Leave distant trees and hills independently
    # culled, since most are behind the camera at any given time.
    if not brush.is_empty(): reeds(brush)
    for i in 22:
        var angle := TAU*i/22
        var pt := Vector3(sin(angle),0,cos(angle))*(51+i%11)
        var hill := MeshInstance3D.new()
        hill.mesh = art.basalt
        hill.position = pt
        land.add_child(hill)
        hill.scale = Vector3.ONE*(2+i%5)
    for i in 90:
        var angle := TAU*(i*37%101)/101
        if i%9 in [0,1]: continue
        var tree := MeshInstance3D.new()
        tree.mesh=art.fir
        tree.position=Vector3(sin(angle),0,cos(angle))*(42+(i*7)%13)
        tree.position.y=ground_at(tree.position.x,tree.position.z)
        tree.scale=Vector3.ONE*(.56+(i%8)*.105)
        land.add_child(tree)
    # The central strip stays free of static cover. Slots are unique even
    # for a full Director roster with repeated roles.
    var slots := [Vector2(0,10),Vector2(-2,-3),Vector2(1,-15),Vector2(3,6),
        Vector2(-3,5),Vector2(3,-4),Vector2(-3,-10),Vector2(3,-10),
        Vector2(-3,-16),Vector2(0,2),Vector2(0,-7),Vector2(0,-20)]
    for i in state.enemies[site].size():
        if state.enemies[site][i]<=0: continue
        var role := int(campaign.levels[site].roles[i])
        var pos := Vector3(slots[i].x,[.65,1.5,1.25][role],slots[i].y)
        pos.y+=ground_at(pos.x,pos.z)
        var obj = place(KINDS[role],pos)
        var hit = collider(obj,Vector3.ZERO,Vector3([1.02,1.24,1.6][role],.88,.9),2)
        hit.set_meta("unit",i)
        bots.append({"node":obj,"id":i,"i":role,"clock":1.0+i*.15,"wind":0.0,"aim":Vector3.ZERO})
    choosing = false
    routes.hide()
    queued_pulse = false
    damage = 0.0
    hit_mark = 0.0
    player.position = landing
    player.velocity = Vector3.ZERO
    player.rotation = Vector3.ZERO
    eye.rotation = Vector3.ZERO
    queued_shot = false
    wait = 0
    flash = 0
    equip(state.weapon)
    tell("Return to the lime arch" if state.power[site] else "E at the cyan relay  /  gold cache restores health and reserves")

func reeds(transforms:Array):
    var batch := MultiMeshInstance3D.new()
    var m := MultiMesh.new()
    m.transform_format=MultiMesh.TRANSFORM_3D
    m.mesh=art.rush
    m.instance_count=transforms.size()
    for i in transforms.size(): m.set_instance_transform(i,transforms[i])
    batch.multimesh=m
    land.add_child(batch)

# Fine gravel gives the player a sense of speed. The low tracks lead north.
func wet_ground():
    var shader := Shader.new()
    shader.code="""
shader_type spatial;
varying vec2 pos;
uniform float offset;
uniform bool upland;
void vertex() { pos = VERTEX.xz; }
float hash2(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
}
float ground_noise(vec2 p){
    vec2 i=floor(p), a=fract(p);
    a=a*a*(3.0-2.0*a);
    return mix(mix(hash2(i),hash2(i+vec2(1,0)),a.x),
               mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),a.x),a.y);
}
void fragment(){
    vec2 p=pos+offset;
    float turf=ground_noise(p*.52)*.62+ground_noise(p*2.3)*.26+ground_noise(p*13.0)*.12;
    float path=1.0-smoothstep(1.35,2.8,abs(pos.x)+turf*.6);
    float track=1.0-smoothstep(.09,.29,abs(abs(pos.x)-.93));
    float puddle=smoothstep(.61,.67,turf+track*.12);
    vec3 peat=mix(vec3(.018,.038,.032),vec3(.102,.142,.086),turf);
    vec3 gravel=mix(vec3(.08,.079,.067),vec3(.19,.174,.136),turf);
    vec3 base=mix(peat,gravel,path)*(1.0-.29*track);
    if(upland){
        vec3 heath=mix(vec3(.035,.081,.055),vec3(.26,.21,.105),COLOR.g);
        base=mix(base,heath*(.55+turf),.72*(1.0-path));
        base=mix(base,vec3(.16,.17,.18)*(.5+turf),smoothstep(.32,.82,COLOR.b));
        float channel=smoothstep(.58,.84,COLOR.r+turf*.2);
        puddle=max(puddle*.35,channel);
        base=mix(base,vec3(.12,.28,.26),channel);
    }
    float speck=hash2(floor(p*41.0));
    ALBEDO=mix(base*(.72+.45*speck),vec3(.045,.093,.113),puddle);
    ROUGHNESS=mix(.89,.13,puddle);
    SPECULAR=.48;
}
"""
    var material := ShaderMaterial.new()
    material.shader=shader
    material.set_shader_parameter("offset",float(site_seed()%997))
    material.set_shader_parameter("upland",watershed)
    if not watershed:
        var ground := MeshInstance3D.new()
        var plane := PlaneMesh.new()
        plane.size=Vector2(380,380)
        ground.mesh=plane
        ground.material_override=material
        land.add_child(ground)
        return
    var faces := PackedVector3Array()
    for z in [0,Layout.HALF]:
        for x in [0,Layout.HALF]:
            var chunk := MeshInstance3D.new()
            chunk.name="Patch%d_%d"%[x,z]
            chunk.mesh=layout.patch(x,z)
            chunk.material_override=material
            faces.append_array(chunk.mesh.get_faces())
            land.add_child(chunk)
    var body := StaticBody3D.new()
    var collision := CollisionShape3D.new()
    var shape := ConcavePolygonShape3D.new()
    shape.set_faces(faces)
    collision.shape=shape
    body.add_child(collision)
    land.add_child(body)

func atmosphere():
    var env := Environment.new()
    var sky := ProceduralSkyMaterial.new()
    sky.sky_top_color = Color("172c43")
    sky.sky_horizon_color = Color("99afbd")
    sky.sky_curve = .32
    sky.ground_horizon_color = sky.sky_horizon_color
    sky.sun_angle_max = 1.0
    env.background_mode = Environment.BG_SKY
    env.sky = Sky.new()
    env.sky.sky_material = sky
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("d1e3f0")
    env.ambient_light_energy = .54
    env.fog_enabled = true
    env.fog_density = .015
    env.fog_light_color = Color("85a6bc")
    eye.environment = env
    var sun := DirectionalLight3D.new()
    sun.rotation_degrees = Vector3(-37,-34,0)
    sun.light_color = Color("ffe1bb")
    sun.light_energy = .85
    sun.shadow_enabled = true
    add_child(sun)
    var m := MultiMesh.new()
    m.transform_format = MultiMesh.TRANSFORM_3D
    var drop := BoxMesh.new()
    drop.size = Vector3(.009,.28,.009)
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color("afd5e57a")
    mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
    drop.material = mat
    m.mesh = drop
    m.instance_count = 520
    var random := Layout.new()
    random.state = int(campaign.seed)
    for i in m.instance_count:
        drops.append(Vector3(random.roll(23999)*.001,random.roll(10999)*.001,random.roll(23999)*.001))
    rain.multimesh = m
    rain.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(rain)

func equip(i:int):
    state.weapon=i
    arsenal.equip(i,state.loadout[i])
    field.magazine(state.mag[i],state.stock[i])

func toggle_rack():
    if choosing or state.hp<=0 or state.won: return
    if not arsenal.open: resume_after_rack=active
    arsenal.display(not arsenal.open)
    field.visible=not arsenal.open
    hud.visible=not arsenal.open
    hint.visible=not arsenal.open
    reticle.visible=not arsenal.open
    queued_shot=false
    queued_pulse=false
    capture(resume_after_rack and not arsenal.open)

func tell(s:String):
    note = s
    notice = 2.6

func exits() -> Array:
    return campaign.levels[site_id()].exits

func cleared(record:Dictionary,index:int) -> bool:
    return record.power[index] and record.enemies[index].all(func(v): return v==0)

func missing(link:Dictionary,passes:Array) -> Array:
    var result := []
    for j in link.requires:
        if not passes.has(int(j)): result.append(campaign.levels[int(j)]["pass"])
    return result

func activate():
    var site := site_id()
    var pt := player.position
    if pt.distance_to(relay)<2.6:
        if not state.power[site]: field.cue(Field.RELAY)
        state.power[site] = true
        tell("Relay live  /  "+("clear the drones" if bots.size() else "proceed to the arch"))
    elif pt.distance_to(cache)<2.6 and not state.used[site]:
        state.used[site] = true
        state.hp = mini(100,state.hp+25)
        for w in CAPS.size(): state.stock[w] += CAPS[w]
        for obj in land.get_children():
            if obj is MeshInstance3D and obj.mesh==art.cache: obj.visible=false
        field.magazine(state.mag[state.weapon],state.stock[state.weapon])
        tell("Cache recovered")
    elif pt.distance_to(arch)<2.8:
        if not cleared(state,site):
            tell("Activate the relay and clear all drones first")
        elif site==int(campaign.finish):
            state.won = true
            capture(false)
        else:
            choosing = true
            routes.text="PASS   /   "+campaign.levels[site]["pass"]+"     ·     SELECT A LINK"
            for i in exits().size():
                var link = exits()[i]
                var need = missing(link,state.route)
                routes.text+="\n%d     %s"%[i+1,campaign.levels[int(link.to)].name]
                if need.size(): routes.text+="    ·    requires "+", ".join(need)
            routes.text+="\nE   cancel"
            routes.show()

func travel(i:int):
    if not choosing or i<0 or i>=exits().size(): return
    var link = exits()[i]
    if missing(link,state.route).size():
        tell("Collect the required passes first")
        return
    state.route.append(int(link.to))
    load_site()

func ray(a:Vector3,b:Vector3,mask:int):
    return get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(a,b,mask))

func fire(pulse:=false):
    var w:int = state.weapon
    if wait>0: return
    if pulse:
        wait=.65
    else:
        if state.mag[w]<=0:
            field.cue(Field.EMPTY)
            tell("R   reload    /    X   short-range pulse" if state.stock[w]>0 else "No reserves    /    swap or use X   pulse")
            return
        state.mag[w]-=1
        field.magazine(state.mag[w],state.stock[w])
        if state.mag[w]==0: field.cue(Field.EMPTY)
        wait=Armoury.DELAY[w]
    flash=.09
    var reach:float = 3.5 if pulse else Armoury.REACH[w]
    var hit = ray(eye.global_position,eye.global_position-eye.global_basis.z*reach,3)
    if hit.is_empty() or not hit.collider.has_meta("unit"): return
    var id:int = hit.collider.get_meta("unit")
    var health = state.enemies[site_id()]
    health[id] = maxi(0,health[id]-(1 if pulse else Armoury.POWER[w]))
    hit_mark=.14
    for b in bots:
        if b.id!=id: continue
        tell(KINDS[b.i].to_upper()+"   /   "+str(int(health[id]))+" HP")
        if health[id]==0:
            b.node.free()
            bots.erase(b)
        break

func reload_mag():
    var i:int = state.weapon
    if wait>0: return
    var n := mini(CAPS[i]-state.mag[i],state.stock[i])
    if n>0:
        state.stock[i]-=n
        state.mag[i]+=n
        field.magazine(state.mag[i],state.stock[i])
        wait=.9

func tick_bot(bot,dt):
    var unit:Node3D = bot.node
    var delta := player.position-unit.position
    delta.y = 0
    var distance := delta.length()
    if distance>.01: unit.rotation.y=atan2(delta.x,delta.z)
    bot.clock = maxf(0,bot.clock-dt)
    var sees := distance<22 and ray(unit.position,eye.global_position,1).is_empty()
    if not sees or (bot.i==0 and distance>1.65):
        bot.wind=0.0
        if sees and bot.i==0:
            var to: Vector3 = unit.position+delta.normalized()*dt*2.8
            to.y=ground_at(to.x,to.z)+.65
            if ray(unit.position,to+delta.normalized()*.5,1).is_empty(): unit.position=to
        return
    if bot.wind>0:
        bot.wind -= dt
        if bot.wind<=0:
            if bot.i!=2 or player.position.distance_to(bot.aim)<1.9:
                state.hp=maxi(0,state.hp-[9,7,17][bot.i])
                damage=.35
                tell("Hit by "+KINDS[bot.i])
            bot.clock=[1.4,2.1,3.2][bot.i]
    elif bot.clock<=0:
        bot.wind=[.58,.78,1.25][bot.i]
        bot.aim=player.position
        field.cue(Field.INCOMING)

func capture(value:bool):
    active=value
    Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if value else Input.MOUSE_MODE_VISIBLE

func store_run():
    var payload := JSON.stringify(state)
    if payload.to_utf8_buffer().size()>100000: return false
    var tmp := save_path + ".tmp"
    var file=FileAccess.open(tmp,FileAccess.WRITE)
    if not file: return false
    file.store_string(payload)
    file.flush()
    var ok := file.get_error()==OK
    file.close()
    return ok and DirAccess.rename_absolute(tmp,save_path)==OK

func number(v,limit:int) -> bool:
    return (v is float or v is int) and v>=0 and v<=limit and v==int(v)

func valid(d) -> bool:
    if not d is Dictionary or d.size()!=state.size(): return false
    for key in state:
        if not d.has(key): return false
    if not d.format is String or not d.base is String or not number(d.seed,4294967295): return false
    if d.format!=("rainline/4" if watershed else "rainline/3") or d.base!=campaign.base or d.seed!=campaign.seed: return false
    if not number(d.hp,100) or d.hp<1 or not number(d.weapon,CAPS.size()-1) or not d.won is bool: return false
    if not arsenal.valid(d.loadout): return false
    var n:int = campaign.levels.size()
    for key in ["power","used","enemies","mag","stock"]:
        if not d[key] is Array or d[key].size()!=(CAPS.size() if key in ["mag","stock"] else n): return false
    for j in n:
        if not d.used[j] is bool or not d.power[j] is bool: return false
        var roles = campaign.levels[j].roles
        if not d.enemies[j] is Array or d.enemies[j].size()!=roles.size(): return false
        for i in roles.size():
            if not number(d.enemies[j][i],ARMOUR[int(roles[i])]): return false
    for i in CAPS.size():
        if not number(d.mag[i],CAPS[i]) or not number(d.stock[i],Armoury.STOCK[i]+d.used.count(true)*CAPS[i]): return false
    if not d.route is Array or d.route.is_empty(): return false
    if not number(d.route[0],n-1) or d.route[0]!=campaign.start: return false
    var prev := -1
    var visited := []
    for visit in d.route:
        if not number(visit,n-1): return false
        var j := int(visit)
        if prev>=0:
            if not cleared(d,prev): return false
            var legal := false
            for link in campaign.levels[prev].exits:
                if link.to==j and missing(link,visited).is_empty(): legal=true
            if not legal: return false
        if not visited.has(j): visited.append(j)
        prev=j
    for j in n:
        if visited.has(j): continue
        if d.used[j] or d.power[j]: return false
        for i in d.enemies[j].size():
            if d.enemies[j][i]!=ARMOUR[int(campaign.levels[j].roles[i])]: return false
    return not d.won or (prev==campaign.finish and cleared(d,prev))

func restore_run():
    var legacy := not watershed and not FileAccess.file_exists(save_path)
    var path := save_path.replace("rainline-3-","rainline-2-") if legacy else save_path
    var file=FileAccess.open(path,FileAccess.READ)
    if not file or file.get_length()>100000: return false
    var decoder := JSON.new()
    if decoder.parse(file.get_as_text())!=OK: return false
    var d=decoder.data
    if legacy:
        if not d is Dictionary or d.get("format")!="rainline/2" or d.has("loadout"): return false
        if not number(d.get("weapon"),1): return false
        for key in ["mag","stock"]:
            if not d.get(key) is Array or d[key].size()!=2: return false
        d.mag.append_array(CAPS.slice(2))
        d.stock.append_array(Armoury.STOCK.slice(2))
        d.loadout=arsenal.defaults()
        d.format="rainline/3"
    if not valid(d): return false
    # Godot decodes JSON numbers as floats. Pass lookup uses integer IDs.
    d.route=d.route.map(func(v): return int(v))
    d.hp=int(d.hp)
    d.weapon=int(d.weapon)
    state=d
    load_site()
    return true

func _unhandled_input(event):
    if arsenal.open:
        if event is InputEventKey and event.pressed and not event.echo: arsenal.rack.key(event.keycode)
        return
    if event is InputEventMouseButton and event.pressed and active and not choosing:
        if event.button_index==MOUSE_BUTTON_WHEEL_UP: arsenal.select("slot",state.weapon-1)
        if event.button_index==MOUSE_BUTTON_WHEEL_DOWN: arsenal.select("slot",state.weapon+1)
    if event is InputEventMouseMotion and active and not choosing:
        player.rotate_y(-event.relative.x*.0023)
        eye.rotation.x=clampf(eye.rotation.x-event.relative.y*.0023,-1.42,1.42)
    if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
        if state.won or state.hp<=0: return
        if not active: capture(true)
        elif not choosing: queued_shot=true
    if event is InputEventKey and event.pressed and not event.echo:
        match event.keycode:
            KEY_TAB: toggle_rack()
            KEY_ESCAPE: capture(false)
            KEY_N: restart()
            KEY_L: tell("Checkpoint loaded" if restore_run() else "No valid checkpoint")
            KEY_M: field.toggle_sound()
            KEY_V:
                field.reduced=not field.reduced
                field.queue_redraw()
                rain.visible=rain_enabled and not field.reduced
            KEY_P:
                rain_enabled=not rain_enabled
                rain.visible=rain_enabled and not field.reduced
                if field.reduced: tell("Rain hidden in low motion    /    V   restore motion")
            _:
                if not active or state.won or state.hp<=0: return
                if choosing:
                    if event.keycode==KEY_E:
                        choosing=false
                        routes.hide()
                    elif event.keycode>=KEY_1 and event.keycode<=KEY_7:
                        travel(event.keycode-KEY_1)
                    return
                if event.keycode>=KEY_1 and event.keycode<=KEY_9:
                    equip(event.keycode-KEY_1)
                    return
                match event.keycode:
                    KEY_K: tell("Checkpoint written" if store_run() else "Write failed")
                    KEY_C: arsenal.cycle(1)
                    KEY_R: reload_mag()
                    KEY_X: queued_pulse=true
                    KEY_E: activate()

func _physics_process(dt):
    if not active or choosing or state.won or state.hp<=0:
        queued_pulse=false
        queued_shot=false
        return
    wait=maxf(0,wait-dt)
    flash=maxf(0,flash-dt)
    if queued_pulse: fire(true)
    elif queued_shot: fire()
    queued_pulse=false
    queued_shot=false
    var dir := Vector3(float(Input.is_key_pressed(KEY_D))-float(Input.is_key_pressed(KEY_A)),0,float(Input.is_key_pressed(KEY_S))-float(Input.is_key_pressed(KEY_W)))
    player.velocity=player.basis*dir.normalized()*6
    if watershed and not player.is_on_floor(): player.velocity.y=-2.
    player.move_and_slide()
    if Vector2(player.position.x,player.position.z).length()>39:
        player.position = landing
        tell("Storm perimeter / returned to landing")
    for b in bots: tick_bot(b,dt)
    if state.hp<=0: capture(false)

func _process(dt):
    notice-=dt
    hit_mark=maxf(0,hit_mark-dt)
    damage=maxf(0,damage-dt)
    reticle.text="×" if hit_mark>0 else "+"
    reticle.modulate=Color("ffbf63") if hit_mark>0 else Color.WHITE
    hud.modulate=Color("ff8070") if damage>0 and not field.reduced else Color.WHITE
    var aim := active and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
    eye.fov = Armoury.ZOOM[state.weapon] if aim else 76
    arsenal.pose(aim,0 if field.reduced else flash)
    if rain.visible:
        weather+=dt
        rain.position=player.position
        var tilt:=Basis(Vector3.FORWARD,.16)
        for i in rain.multimesh.instance_count:
            var base := drops[i]
            var p:=Vector3(fposmod(base.x-weather*2,24)-12,fposmod(base.y-weather*14,11),base.z-12)
            if p.x*p.x+p.z*p.z<1.6: p.y+=11
            var w:=p+player.position
            for c in land_huts:
                if absf(w.x-c.x)<3.25 and absf(w.z-c.z)<2.75 and w.y<c.y+3.15: p.y+=11
            rain.multimesh.set_instance_transform(i,Transform3D(tilt,p))
    var k:int = state.weapon
    var lead: String = "RAINLINE   /   "+campaign.terrain.to_upper()+"    •    "+campaign.levels[site_id()].name+"    /    "+str(site_seed())
    var threats := []
    for b in bots:
        if b.wind>0: threats.append(KINDS[b.i].to_upper())
    var warning:String=threats[0] if threats.size() else ""
    if threats.size()>1: warning+=" +%d"%(threats.size()-1)
    field.update_alerts(dt,warning)
    hud.text=lead+"\n%d HP    /    %s   %d + %d    /    %d DRONES    /    RELAY %s"%[state.hp,arsenal.title(k).to_upper()+"   ·   "+arsenal.build.swatches.to_upper(),state.mag[k],state.stock[k],bots.size(),"ON" if state.power[site_id()] else "OFF"]
    if threats.size()>1: hud.text+="\n! "+"    ".join(threats)
    var target := relay if not state.power[site_id()] else arch
    var label := "RELAY" if not state.power[site_id()] else "ARCH"
    if state.power[site_id()] and not bots.is_empty():
        target=bots[0].node.position
        label=KINDS[bots[0].i].to_upper()
    var local := player.to_local(target)
    var turn := rad_to_deg(atan2(local.x,-local.z))
    var direction := "ahead" if absf(turn)<9 else ("right" if turn>0 else "left")
    var status = note if notice>0 else ("%s   /   %d m   /   %s   %d°"%[label,local.length(),direction,absf(turn)])
    if notice<=0:
        if player.position.distance_to(relay)<2.6 and not state.power[site_id()]: status="E   activate relay"
        elif player.position.distance_to(cache)<2.6 and not state.used[site_id()]: status="E   recover supplies"
        elif player.position.distance_to(arch)<2.8 and cleared(state,site_id()): status="E   use arch"
    if Vector2(player.position.x,player.position.z).length()>34: status="Storm edge    /    turn back"
    if not active: status="CLICK TO ENTER    /    TAB   armoury    /    N   restart    /    P   rain    /    L   load"
    if state.hp<=0: status="SIGNAL LOST    /    N   restart    /    L   load"
    if state.won: status="CAMPAIGN COMPLETE    /    N   restart"
    hint.text=status+"\nWASD   move     LMB   fire     RMB   focus     1–9   equip     Tab   armoury     R   reload     X   pulse     E   use     K / L   save / load     Esc   pause"
