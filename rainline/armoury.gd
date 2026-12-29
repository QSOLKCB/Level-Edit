# LE-022 · Weapon Model Foundry · Apache-2.0
extends CanvasLayer

# Slots are stable checkpoint indices. Stats belong to Rainline, never to paint.
const NAMES = ["Swift","Tern","Kestrel","Heron","Osprey","Puffin","Kingfisher","Ibis","Peregrine"]
const CAPS = [6,4,12,5,8,10,7,9,3]
const STOCK = [30,16,36,15,24,30,21,27,9]
const DELAY = [.22,.46,.16,.52,.32,.18,.38,.24,.95]
const REACH = [32,19,36,24,48,21,39,43,85]
const POWER = [1,2,1,2,1,1,2,1,4]
const ZOOM = [52,52,48,50,38,55,45,42,26]
const Rack = preload("res://rack.gd")

var library: Dictionary
var binary: PackedByteArray
var textures := {}
var meshes := {}
var materials := {}
var parts := {}
var camera := Camera3D.new()
var gun := Node3D.new()
var image := TextureRect.new()
var rack := Rack.new()
var slot := 0
var spec: Dictionary
var build: Dictionary
var open := false
var yaw := -.32
signal changed(index:int)
signal closed

func setup(encoded:String, size:int):
    var raw := Marshalls.base64_to_raw(encoded).decompress(size,FileAccess.COMPRESSION_DEFLATE)
    var offset := 4 + raw.decode_u32(0)
    library = JSON.parse_string(raw.slice(4,offset).get_string_from_utf8())
    binary = raw.slice(offset)
    # Independent depth and lens keep sights clear against walls and under roofs.
    var viewport := SubViewport.new()
    viewport.size = Vector2i(1280,720)
    viewport.own_world_3d = true
    viewport.transparent_bg = true
    viewport.msaa_3d = Viewport.MSAA_2X
    add_child(viewport)
    var backdrop := ColorRect.new()
    backdrop.color = Color("091923f7")
    backdrop.size = viewport.size
    add_child(backdrop)
    backdrop.hide()
    image.texture = viewport.get_texture()
    image.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(image)
    viewport.add_child(camera)
    viewport.add_child(gun)
    camera.near = .002
    camera.far = 12
    camera.environment = Environment.new()
    camera.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    camera.environment.ambient_light_color = Color("d7e9f7")
    camera.environment.ambient_light_energy = .52
    for setup_light in [[Vector3(-1,1,.4),"fff2d9",1.65],[Vector3(.9,.8,-.4),"ace3ff",2.2],[Vector3(-.4,.25,1),"e5f3ff",.72]]:
        var light := DirectionalLight3D.new()
        viewport.add_child(light)
        light.look_at(-setup_light[0])
        light.light_color = Color(setup_light[1])
        light.light_energy = setup_light[2]
    add_child(rack)
    rack.visibility_changed.connect(func(): backdrop.visible=rack.visible)
    rack.hide()

func defaults() -> Array:
    var result := []
    for family in NAMES:
        result.append(library.models[family].defaults.duplicate())
    result[0].swatches="Breakwater"
    result[1].swatches="Crucible"
    return result

func valid(items) -> bool:
    if not items is Array or items.size()!=NAMES.size(): return false
    for i in NAMES.size():
        var model = library.models[NAMES[i]]
        var item = items[i]
        if not item is Dictionary or item.size()!=model.defaults.size(): return false
        for key in model.defaults:
            if not item.get(key) is String: return false
            if key=="swatches":
                if not (model.finishes.has(item[key]) or library.skins.has(item[key])): return false
            elif not model.choices[key].has(item[key]): return false
    return true

func finishes() -> Array:
    return spec.finishes.keys()+library.skins.keys()

func title(i:int) -> String:
    return NAMES[i]+" "+library.models[NAMES[i]].series

# WMF-003A raster. Keep the artist's indexed panel and deterministic grain.
func texture(id:String) -> Texture2D:
    if textures.has(id): return textures[id]
    var skin = library.skins[id]
    var grain := int(skin.grain)
    var inks := []
    for ink in skin.inks:
        var c := Color(ink)
        inks.append([c.r8,c.g8,c.b8])
    var pixels := PackedByteArray()
    pixels.resize(256*128*3)
    var j := 0
    for v in 128:
        for u in 256:
            var d:int = ((u*31337+v*8191+u*v*277)^(u*73+v*631))%(2*grain+1)-grain
            for channel in inks[skin.rows[v].unicode_at(u)-48]:
                pixels[j]=clampi(channel+d,0,255)
                j+=1
    var panel := Image.create_from_data(256,128,false,Image.FORMAT_RGB8,pixels)
    panel.generate_mipmaps()
    textures[id]=ImageTexture.create_from_image(panel)
    return textures[id]

func decode_part(surfaces:Array) -> ArrayMesh:
    var result := ArrayMesh.new()
    for row in surfaces:
        var at := int(row[1])
        var vertices := PackedVector3Array()
        var uv := PackedVector2Array()
        for i in int(row[2]):
            var p := Vector3(binary.decode_s16(at),binary.decode_s16(at+2),binary.decode_s16(at+4))/50000.0
            vertices.append(p)
            uv.append(Vector2((p.z-spec.low)/spec.span,.5+(.7*absf(p.x)-2*(p.y-spec.pivot))/spec.span))
            at+=6
        var tool := SurfaceTool.new()
        tool.begin(Mesh.PRIMITIVE_TRIANGLES)
        var indices := [0,0,0]
        var index := 0
        for face in int(row[3])/3:
            for k in 3:
                var delta := binary.decode_s8(at)
                at+=1
                if delta==-128:
                    index=binary.decode_u16(at)
                    at+=2
                else: index+=delta
                indices[k]=index
            var a := vertices[indices[0]]
            var normal := (vertices[indices[1]]-a).cross(vertices[indices[2]]-a)
            if normal.length_squared()==0: continue
            tool.set_normal(normal.normalized())
            for k in [0,2,1]:
                tool.set_uv(uv[indices[k]])
                tool.add_vertex(vertices[indices[k]])
        tool.commit(result)
    return result

func equip(i:int, data:Dictionary):
    slot=i
    spec=library.models[NAMES[i]]
    build=data
    for child in gun.get_children(): child.free()
    parts.clear()
    materials.clear()
    if not meshes.has(i): meshes[i]={}
    for row in spec.materials:
        var mat := StandardMaterial3D.new()
        mat.albedo_color=Color(row[1],row[2],row[3]).linear_to_srgb()
        mat.roughness=row[4]
        mat.metallic=row[5]
        mat.texture_repeat=false
        materials[row[0]]=mat
    var skin=library.skins.get(build.swatches)
    if skin:
        var coat = materials[spec.roles[0]]
        coat.albedo_color=Color.WHITE
        coat.albedo_texture=texture(build.swatches)
        coat.roughness=skin.roughness/100.0
        coat.metallic=skin.metalness/100.0
        materials[spec.roles[1]].albedo_color=Color(skin.trim)
    elif build.swatches!="Porcelain":
        for k in 2:
            materials[spec.roles[k]].albedo_color=Color(spec.finishes[build.swatches][k])
    var selected:Array=spec.base.duplicate()
    for key in spec.choices: selected.append(build[key])
    for id in selected:
        var surfaces=spec.parts[id]
        if not meshes[i].has(id): meshes[i][id]=decode_part(surfaces)
        var part := MeshInstance3D.new()
        part.mesh=meshes[i][id]
        for n in surfaces.size():
            var row=spec.materials[int(surfaces[n][0])]
            part.set_surface_override_material(n,materials[row[0]])
        gun.add_child(part)
        parts[id]=part
    pose(false,0)
    if open: rack.queue_redraw()

func pose(aim:bool, flash:float):
    camera.rotation=Vector3.ZERO
    gun.position.z=0
    if open:
        var centre := Vector3(0,spec.pivot,spec.low+spec.span*.5)
        camera.position=centre+Vector3(-cos(yaw),.16,sin(yaw))*spec.span*1.6
        camera.look_at(centre)
        fit_preview()
        return
    image.position=Vector2.ZERO if aim else Vector2(95,70)
    # The two open posts reach the crosshair at the pinned lens. Lower
    # only their transparent overlay, keeping the world ray and lens fixed.
    if aim and build.optic in ["Low","Irons"]: image.position.y=12
    gun.position.z=flash*.25
    if aim:
        camera.fov=40
        camera.position=Vector3(0,spec.ads[build.optic],spec.eye)
    else:
        camera.fov=58
        camera.position=Vector3(spec.hip[0][0],spec.hip[0][1],spec.hip[0][2])
        camera.look_at(Vector3(spec.hip[1][0],spec.hip[1][1],spec.hip[1][2]))

# Fit all eight projected corners per active part between the controls.
# Shift the transparent layer in pixels to preserve the lens and centre ray.
func fit_preview():
    var view := camera.transform.affine_inverse()
    var bounds := Rect2(Vector2.ZERO,Vector2.ZERO)
    for part in parts.values():
        var box:AABB=part.get_aabb()
        for i in 8:
            var p:Vector3=view*box.get_endpoint(i)
            bounds=bounds.expand(Vector2(-p.x,p.y)/p.z)
    var pixels := minf(844/bounds.size.x,304/bounds.size.y)
    camera.fov=rad_to_deg(2*atan(360/pixels))
    image.position=(Vector2(775,316)-Vector2(640,360)-bounds.get_center()*pixels).round()

func select(key:String, value):
    if key=="close":
        closed.emit()
        return
    if key=="slot":
        changed.emit(posmod(value,NAMES.size()))
        return
    if key=="swatches":
        var ids := finishes()
        build.swatches=ids[posmod(value,ids.size())]
    elif key in spec.choices:
        var options:Array=spec.choices[key].keys()
        build[key]=options[1-options.find(build[key])]
    changed.emit(slot)

func cycle(step:int):
    select("swatches",finishes().find(build.swatches)+step)

func display(value:bool):
    open=value
    rack.visible=value
    pose(false,0)
