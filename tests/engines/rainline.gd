extends SceneTree
const Layout = preload("res://layout.gd")
var g
func _initialize():
    run.call_deferred()

func run():
    var unique := {}
    var placements := ""
    for seed_value in 1000:
        var a = Layout.new().generate(seed_value)
        var b = Layout.new().generate(seed_value)
        assert(a==b)
        unique[JSON.stringify(a)]=true
        placements+=JSON.stringify(a)+"\n"
        for p in a:
            if p[0]!="exit": assert(abs(p[1])>2)
            if p[0] not in ["relay","tower"]: assert(abs(p[2])>2)
    assert(unique.size()==1000)
    assert(placements.sha256_text()=="49686f3a4dfb94fa0505a3e277ee0ddbcd302b3f77d3b902fd3f8260f501218b")
    print("1000 repeatable layouts, 1000 unique, central lane reserved")
    g=load("res://main.tscn").instantiate()
    root.add_child(g)
    g.save_path="user://rainline-3-test-"+str(OS.get_process_id())+".json"
    await physics_frame
    await physics_frame
    assert(g.art.size()==14)
    for key in g.state:
        for wrong in [null,"",[],{},-999,2.5]:
            var invalid=g.state.duplicate(true)
            invalid[key]=wrong
            assert(not g.valid(invalid))
    var wrong_route=g.state.duplicate(true)
    wrong_route.route=[{}]
    assert(not g.valid(wrong_route))
    if g.campaign.levels.size()>2:
        await branches()
        return
    await armoury()
    assert(g.bots.size()==3)
    var click=InputEventMouseButton.new()
    click.pressed=true
    click.button_index=MOUSE_BUTTON_LEFT
    g._unhandled_input(click)
    assert(g.active and not g.queued_shot)
    g.capture(false)
    if DisplayServer.get_name()!="headless":
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://landing.png")
        g.player.position=Vector3(-1,0,18)
        g.eye.look_at(Vector3(-8,2,10))
        await process_frame
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://shelter.png")
        g.eye.rotation=Vector3.ZERO
        g.equip(8)
        g.arsenal.select("swatches",9)
        g._process(0)
        g.set_process(false)
        g.arsenal.pose(true,0)
        g.eye.fov=g.arsenal.ZOOM[8]
        await process_frame
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://focus.png")
        g.set_process(true)
        g.equip(0)
    assert(g.ray(Vector3(0,1,24),Vector3(0,1,-26),1).is_empty())
    for h in g.land_huts:
        assert(g.ray(h+Vector3(0,1,4),h+Vector3(0,1,-4),1).is_empty())
        assert(not g.ray(h+Vector3(4,1,0),h+Vector3(0,1,0),1).is_empty())
    g.player.position=Vector3(0,0,-24)
    g.activate()
    assert(g.site_id()==0)
    var r=g.bots[0]
    g.player.position=Vector3(0,0,11)
    r.clock=0
    g.tick_bot(r,.1)
    assert(r.wind>0)
    g.player.position.z=13
    g.tick_bot(r,.8)
    assert(r.wind==0 and g.state.hp==100)
    g.player.position.z=11
    g.tick_bot(r,.1)
    g.tick_bot(r,.7)
    assert(g.state.hp==91)
    g.player.position.z=20
    g.eye.look_at(r.node.position)
    g.fire()
    assert(g.state.mag[0]==5 and g.state.enemies[0][0]==1)
    g.fire()
    assert(g.state.mag[0]==5)
    g.wait=0
    g.reload_mag()
    assert(g.state.mag[0]==6 and g.state.stock[0]==29)
    g.equip(1)
    g.arsenal.cycle(1)
    var paint=g.arsenal.build.swatches
    g.player.position=g.relay+Vector3(0,0,1)
    g.activate()
    assert(g.state.power[0])
    clear_bots()
    g.player.position=Vector3(0,0,-24)
    g.activate()
    assert(g.choosing)
    g.travel(0)
    assert(g.site_id()==1 and g.state.weapon==1 and g.state.hp==91 and g.state.stock[0]==29)
    assert(g.state.mag[1]==2 and g.arsenal.build.swatches==paint)
    await physics_frame
    g.player.position=g.cache
    g.activate()
    g.activate()
    assert(g.state.hp==100 and g.state.stock[0]==35)
    assert(g.store_run())
    g.restart()
    assert(g.restore_run() and g.site_id()==1 and g.state.weapon==1 and g.state.used[1])
    var f=FileAccess.open(g.save_path,FileAccess.WRITE)
    f.store_string("{}")
    f.close()
    assert(not g.restore_run() and g.site_id()==1)
    DirAccess.remove_absolute(g.save_path)
    var bad = g.state.duplicate(true)
    bad.seed+=1
    assert(not g.valid(bad))
    bad=g.state.duplicate(true)
    bad.enemies[0][0]=1
    assert(not g.valid(bad))
    await physics_frame
    await physics_frame
    g.player.position=g.relay+Vector3(0,0,1)
    g.activate()
    clear_bots()
    g.player.position=Vector3(0,0,-24)
    g.activate()
    assert(g.state.won)
    print("RAINLINE PASS / meshes, paths, runner retreat, hits, reload, status, cache, checkpoint and finish")
    quit(0)

func clear_bots():
    while not g.bots.is_empty():
        var bot = g.bots[0]
        g.player.position=bot.node.position+Vector3(0,0,5)
        g.player.position.y=0
        g.eye.look_at(bot.node.position)
        g.wait=0
        if g.state.mag[g.state.weapon]==0:
            g.reload_mag()
            g.wait=0
        var before=g.state.enemies[g.site_id()][bot.id]
        g.fire()
        assert(g.state.enemies[g.site_id()][bot.id]<before)


func branches():
    # Walk Black Current or its peaceful counterpart through the hub twice.
    assert(g.campaign.levels.size()==4)
    assert(g.site_id()==0)
    assert(g.bots.size()==2 or g.bots.is_empty())
    for step in [[2,0],[0,1],[0,0],[2,0],[1,2],[0,0],[2,3]]:
        await physics_frame
        await physics_frame
        g.player.position=g.relay+Vector3.FORWARD
        g.activate()
        clear_bots()
        g.player.position=g.ARCH
        g.activate()
        assert(g.choosing)
        g.travel(step[0])
        assert(g.site_id()==step[1])
        if g.choosing:
            assert(step==[2,0] and g.site_id()==0)
            g.choosing=false
        elif g.site_id()==0:
            assert(g.state.power[0] and g.bots.is_empty())
        assert(g.valid(g.state))
    assert(g.store_run() and g.restore_run())
    DirAccess.remove_absolute(g.save_path)
    var bad=g.state.duplicate(true)
    bad.route=[0,3]
    assert(not g.valid(bad))
    print("RAINLINE PASS / branches, pass locks and return")
    quit(0)

func press(code):
    var event=InputEventKey.new()
    event.pressed=true
    event.keycode=code
    g._unhandled_input(event)

func armoury():
    var a=g.arsenal
    var configs=0
    for i in a.NAMES.size():
        g.equip(i)
        var options=a.spec.choices
        for stock in options.get("stock",{"":""}):
            if stock!="": a.build.stock=stock
            for optic in options.optic:
                a.build.optic=optic
                for front in options.front:
                    a.build.front=front
                    for finish in a.finishes():
                        a.build.swatches=finish
                        g.equip(i)
                        assert(a.parts.size()==options.size()+a.spec.base.size())
                        for id in options: assert(a.parts.has(a.build[id]))
                        for part in a.parts.values():
                            assert(part.mesh.get_surface_count()>0)
                        var coat=a.materials[a.spec.roles[0]]
                        assert((coat.albedo_texture!=null)==a.library.skins.has(finish))
                        assert(g.valid(g.state))
                        a.pose(true,0)
                        assert(is_equal_approx(a.camera.position.y,a.spec.ads[optic]))
                        assert(a.camera.fov==40 and a.camera.position.x==0)
                        configs+=1
        var start=g.state.mag[i]
        g.wait=0
        g.eye.rotation.x=1
        g.fire()
        assert(g.state.mag[i]==start-1)
        press(KEY_C)
        g.fire()
        assert(g.state.mag[i]==start-1 and g.wait>0)
        g.wait=0
        g.reload_mag()
        assert(g.state.mag[i]==start and g.state.stock[i]==a.STOCK[i]-1)
    assert(configs==600 and a.textures.size()==10)
    # Orbit every family through the four cardinal views and oblique angles.
    g.toggle_rack()
    for i in a.NAMES.size():
        g.equip(i)
        for step in 16:
            a.yaw=step*TAU/16
            a.pose(false,0)
            for part in a.parts.values():
                for corner in 8:
                    var p=part.get_aabb().get_endpoint(corner)
                    var pixel=a.camera.unproject_position(p)+a.image.position
                    assert(Rect2(349,160,852,312).has_point(pixel))
    a.yaw=-.32
    g.toggle_rack()
    print("600 Foundry configurations, all nine magazines and cooldowns")
    g.restart()
    g.capture(true)
    g.queued_shot=true
    press(KEY_TAB)
    assert(a.open and not g.active and not g.queued_shot)
    press(KEY_3)
    press(KEY_B)
    press(KEY_F)
    press(KEY_O)
    press(KEY_LEFT)
    assert(a.slot==2 and a.build.stock=="PDW" and a.build.swatches=="Kintsugi")
    assert(a.parts.has("PDW") and a.parts.has("Sleeve") and a.parts.has("Irons"))
    await process_frame
    if DisplayServer.get_name()!="headless":
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://armoury.png")
    press(KEY_TAB)
    assert(not a.open and g.active)
    g.capture(false)
    assert(g.store_run())
    var expected=g.state.loadout.duplicate(true)
    g.restart()
    assert(g.restore_run() and g.state.weapon==2 and g.state.loadout==expected)
    assert(a.parts.has("PDW") and a.build.swatches=="Kintsugi")
    for value in [null,17,{},[],"Imaginary","Porcelain"]:
        for key in a.build:
            var bad=g.state.duplicate(true)
            bad.loadout[2][key]=value
            assert(not g.valid(bad))
    DirAccess.remove_absolute(g.save_path)
    var legacy=g.state.duplicate(true)
    legacy.format="rainline/2"
    legacy.erase("loadout")
    legacy.mag=[1,2]
    legacy.stock=[2,3]
    legacy.weapon=1
    var path=g.save_path.replace("rainline-3-","rainline-2-")
    var file=FileAccess.open(path,FileAccess.WRITE)
    file.store_string(JSON.stringify(legacy))
    file.close()
    assert(g.restore_run() and g.state.mag[0]==1 and g.state.stock[1]==3)
    assert(g.state.weapon==1 and g.state.mag.size()==9 and g.valid(g.state))
    DirAccess.remove_absolute(path)
    g.restart()
    await physics_frame
    await physics_frame
