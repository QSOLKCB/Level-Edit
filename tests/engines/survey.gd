# Scripted render survey, never a movement test. Positions use the same XZ,
# eye clearance and viewing angle on every site. No timing enters the export.
extends SceneTree
var g
var camera := Camera3D.new()

func _initialize():
    run.call_deferred()

func height(x,z):
    return g.ground_at(x,z) if g.has_method("ground_at") else 0.

# Count pixels changing by more than 8 levels in any colour channel.
func difference(a:Image,b:Image):
    var pixels := 0
    assert(a.get_size()==b.get_size())
    if a.get_data()==b.get_data(): return 0
    for y in a.get_height():
        for x in a.get_width():
            var c=a.get_pixel(x,y)-b.get_pixel(x,y)
            if maxf(absf(c.r),maxf(absf(c.g),absf(c.b)))>8./255: pixels+=1
    return pixels

func run():
    assert(DisplayServer.get_name()!="headless")
    g=load("res://main.tscn").instantiate()
    root.add_child(g)
    g.add_child(camera)
    camera.fov=76
    camera.environment=g.eye.environment
    camera.current=true
    # Disable weather animation and weapon sway between repeated measurements.
    g.set_process(false)
    g.rain.hide()
    var path := []
    for z in range(24,-24,-4): path.append([0,z,0])
    for x in [-14,14]:
        path.append([x,18,sign(x)*35])
        path.append([x,-18,180-sign(x)*35])
    for site in 2:
        if site:
            g.state.route.append(site)
            g.load_site()
        await physics_frame
        await physics_frame
        var label: String = g.campaign.levels[site].name
        var patches := []
        var control
        if g.campaign.get("terrain")=="watershed":
            for z in [0,24]:
                for x in [0,24]: patches.append(g.land.get_node("Patch%d_%d"%[x,z]))
            control=load("res://borders.gd").check(patches)
            g.land.add_child(control)
        var targets := {}
        var owners := {}
        for item in g.land.get_children():
            if not item is MeshInstance3D: continue
            for key in ["tower","relay","exit","cache"]:
                if item.mesh!=g.art[key]: continue
                var name := str(key)
                if key=="tower": name+=" W" if item.position.x<0 else " E"
                owners[name]=item
                targets[name]=item.position+Vector3.UP*{"tower":9.9,"relay":2.05,"exit":3.15,"cache":.62}[key]
        assert(targets.size()==5)
        var results := []
        for pose in path:
            camera.position=Vector3(pose[0],height(pose[0],pose[1])+1.62,pose[1])
            camera.rotation_degrees=Vector3(0,pose[2],0)
            for i in 2: await RenderingServer.frame_post_draw
            var seen := {}
            for key in targets:
                var at: Vector3 = targets[key]
                if not camera.is_position_in_frustum(at):
                    seen[key]="outside"
                    continue
                var hit=g.ray(camera.position,at,1)
                seen[key]="clear" if hit.is_empty() or hit.collider.get_parent()==owners[key] else "blocked"
            var calls := []
            var frames := []
            var last := Time.get_ticks_usec()
            for i in 3:
                await RenderingServer.frame_post_draw
                var now := Time.get_ticks_usec()
                frames.append(now-last)
                last=now
                calls.append(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
            results.append({"pose":pose,"targets":seen,"draws":calls,"frame_us":frames})
            if pose[1] in [24,4,-12] and pose[0]==0:
                var image=root.get_texture().get_image()
                image.save_png("res://%s-%d.png"%[label,pose[1]])
                if control:
                    for patch in patches: patch.hide()
                    control.show()
                    for i in 2: await RenderingServer.frame_post_draw
                    results[-1].changed_pixels=difference(image,root.get_texture().get_image())
                    control.hide()
                    for patch in patches: patch.show()
        var f=FileAccess.open("res://"+label+".json",FileAccess.WRITE)
        f.store_string(JSON.stringify(results))
        f.close()
        print("SURVEY PASS ",label," ",path.size()," scripted poses")
    quit()
