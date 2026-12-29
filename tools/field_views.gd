# Compare the actual transparent weapon viewport under identical Rainline
# lighting, lens and pose. No terrain, reticle or UI pixels enter the masks.
extends SceneTree

var a
var views := ["side","hip","focus"]
var levels := ["Pinned","Close","World","Distant"]

func _initialize():
    run.call_deferred()

func measure(image:Image, reference:Image):
    var p=image.get_data()
    var r=reference.get_data()
    var count := 0
    var diff := 0
    var changed := 0
    var nearest := 1000000
    for i in range(0,p.size(),4):
        var on: bool = p[i+3]>=128
        if on!=(r[i+3]>=128): diff+=1
        if not on: continue
        count+=1
        var x:int=(i/4)%1280-640
        var y:int=(i/4)/1280-360
        nearest=mini(nearest,x*x+y*y)
        if r[i+3]>=128 and (absi(p[i]-r[i])>8 or absi(p[i+1]-r[i+1])>8 or absi(p[i+2]-r[i+2])>8):
            changed+=1
    assert(count>100)
    return {"pixels":count,"xor":diff,"rgb":changed,"clearance":floori(sqrt(nearest))}

func run():
    var g=load("res://main.tscn").instantiate()
    root.add_child(g)
    g.set_process(false)
    g.land.hide()
    g.rain.hide()
    a=g.arsenal
    var pinned=a.library
    var geometry=a.binary
    var results := {}
    for slot in a.NAMES.size():
        var family:String=a.NAMES[slot]
        var baseline := {}
        results[family]={}
        for detail in levels:
            if detail=="Pinned":
                a.library=pinned
                a.binary=geometry
            else:
                var raw=FileAccess.get_file_as_bytes("res://"+family+detail+".bin")
                var at=4+raw.decode_u32(0)
                a.library=JSON.parse_string(raw.slice(4,at).get_string_from_utf8())
                a.binary=raw.slice(at)
            a.meshes.clear()
            var spec=pinned.models[family]
            a.equip(slot,spec.defaults)
            var report := {}
            for view in views:
                a.pose(view=="focus",0)
                var offset:Vector2i=a.image.position
                if view=="side":
                    offset=Vector2i.ZERO
                    var centre=Vector3(0,spec.pivot,spec.low+spec.span*.5)
                    a.camera.position=centre+Vector3.LEFT*spec.span*1.25
                    a.camera.look_at(centre)
                    a.camera.fov=40
                for i in 2: await RenderingServer.frame_post_draw
                var source:Image=a.image.texture.get_image()
                source.convert(Image.FORMAT_RGBA8)
                var image=Image.create(1280,720,false,Image.FORMAT_RGBA8)
                image.blit_rect(source,Rect2i(Vector2i.ZERO,source.get_size()),offset)
                if detail=="Pinned": baseline[view]=image
                report[view]=measure(image,baseline[view])
                if slot<2: image.save_png("res://%s-%s-%s.png"%[family,detail,view])
            results[family][detail]=report
        print("VIEWS ",family," ",results[family].Pinned)
    var file=FileAccess.open("res://views.json",FileAccess.WRITE)
    file.store_string(JSON.stringify(results))
    file.close()
    quit()
