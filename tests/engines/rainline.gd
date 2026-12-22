extends SceneTree
const Layout = preload("res://layout.gd")
var g
func _initialize():
    run.call_deferred()

func run():
    var unique := {}
    for seed_value in 1000:
        var a = Layout.new().generate(seed_value)
        var b = Layout.new().generate(seed_value)
        assert(a==b)
        unique[JSON.stringify(a)]=true
        for p in a:
            if p[0]!="exit": assert(abs(p[1])>2)
            if p[0] not in ["relay","tower"]: assert(abs(p[2])>2)
    assert(unique.size()==1000)
    print("1000 repeatable layouts, 1000 unique, central lane reserved")
    g=load("res://main.tscn").instantiate()
    root.add_child(g)
    g.save_path="user://rainline-test-"+str(OS.get_process_id())+".json"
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
    g.player.position=g.relay+Vector3(0,0,1)
    g.activate()
    assert(g.state.power[0])
    clear_bots()
    g.player.position=Vector3(0,0,-24)
    g.activate()
    assert(g.choosing)
    g.travel(0)
    assert(g.site_id()==1 and g.state.weapon==1 and g.state.hp==91 and g.state.stock[0]==29)
    assert(g.state.mag[1]==2)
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
