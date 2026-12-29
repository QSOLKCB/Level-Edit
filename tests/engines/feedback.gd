# Exercise field feedback on the exported project. Scripted positions here
# isolate the triggers. Continuous play still runs separately in traverse.gd.
extends SceneTree
var g
var field
var counts := [0,0,0]

func _initialize():
    run.call_deferred()

func press(code):
    var key=InputEventKey.new()
    key.keycode=code
    key.pressed=true
    g._unhandled_input(key)

func clearance():
    # All 40 base silhouettes in the rendered, transparent weapon viewport.
    # The reticle is drawn separately at (640,360) on the main canvas.
    var a=g.arsenal
    var checked := 0
    g.set_process(false)
    g.land.hide()
    for i in a.NAMES.size():
        g.equip(i)
        var options=a.spec.choices
        for stock in options.get("stock",{"":""}):
            if stock!="": a.build.stock=stock
            for optic in options.optic:
                a.build.optic=optic
                for front in options.front:
                    a.build.front=front
                    g.equip(i)
                    for pose in [[false,0.],[true,0.],[true,.09]]:
                        a.pose(pose[0],pose[1])
                        await RenderingServer.frame_post_draw
                        var image=a.image.texture.get_image()
                        assert(image.get_used_rect().get_area()>1000)
                        var centre=Vector2i(640,360)-Vector2i(a.image.position)
                        for y in range(-8,9):
                            for x in range(-8,9):
                                assert(image.get_pixel(centre.x+x,centre.y+y).a==0,
                                    str([i,stock,optic,front,pose,x,y]))
                        checked+=1
    assert(checked==120)
    print("CLEARANCE PASS · 40 silhouettes in Hip, focus and peak recoil")

func run():
    g=load("res://main.tscn").instantiate()
    root.add_child(g)
    await physics_frame
    await physics_frame
    assert("field" in g, "Missing Field Kit")
    field=g.field
    assert(not field.sound and not field.reduced)
    field.played.connect(func(id): counts[id]+=1)
    g.capture(true)
    g.player.position=g.relay+Vector3(0,0,1)
    press(KEY_E)
    assert(field.live>0 and counts==[0,0,0])
    var snapshot=JSON.stringify(g.state)
    press(KEY_M)
    press(KEY_V)
    assert(field.sound and field.reduced and not g.rain.visible)
    assert(snapshot==JSON.stringify(g.state))
    press(KEY_E)
    assert(counts==[0,0,0])
    g.restart()
    g.capture(true)
    assert(field.live==0 and field.sound and field.reduced)
    g.player.position=g.relay+Vector3(0,0,1)
    press(KEY_E)
    press(KEY_E)
    assert(field.live>0 and counts==[1,0,0])
    g.eye.rotation.x=1.2
    g.state.mag[0]=1
    g.fire()
    assert(g.state.mag[0]==0 and field.empty and counts==[1,1,0])
    var cooldown=g.wait
    press(KEY_2)
    g.fire()
    assert(not field.empty and g.state.mag[1]==4 and g.wait==cooldown)
    press(KEY_1)
    g.wait=0
    g.fire()
    assert(field.empty and counts==[1,2,0])
    g.player.position=Vector3(0,g.ground_at(0,11),11)
    var runner=g.bots[0]
    g.eye.rotation.x=0
    runner.clock=0
    g.tick_bot(runner,.01)
    g.tick_bot(runner,.01)
    g._process(0)
    assert(field.threat=="RUNNER" and counts==[1,2,1])
    assert(g.arsenal.gun.position.z==0 and g.flash>0)
    g.set_physics_process(false)
    if DisplayServer.get_name()!="headless":
        for i in 2: await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://field.png")
    press(KEY_M)
    for audio in field.players: assert(not audio.playing)
    g.player.position.z=15
    g.tick_bot(runner,.1)
    g._process(0)
    assert(field.threat.is_empty())
    g.reload_mag()
    assert(not field.empty)
    press(KEY_2)
    g.fire()
    assert(g.wait==.9 and g.state.mag[1]==4)
    press(KEY_TAB)
    assert(not field.visible)
    press(KEY_TAB)
    assert(field.visible and g.wait==.9)
    g._process(4)
    assert(field.live==0)
    g.wait=0
    g.state.mag[1]=1
    g.state.stock[1]=0
    g.fire()
    assert(field.empty and not field.reserve and counts==[1,2,1])
    g.damage=.3
    g._process(0)
    assert(g.hud.modulate==Color.WHITE)
    press(KEY_V)
    assert(g.rain.visible)
    press(KEY_P)
    press(KEY_V)
    press(KEY_V)
    assert(not g.rain.visible)
    g.restart()
    assert(not field.sound and field.threat.is_empty() and not field.empty)
    # A swap must leave the previous slot's cooldown in force for all families.
    for i in 9:
        g.equip(i)
        g.wait=0
        g.fire()
        var delay=g.wait
        g.equip((i+1)%9)
        var ammo=g.state.mag.duplicate()
        g.fire()
        g.reload_mag()
        assert(g.state.mag==ammo and delay==g.Armoury.DELAY[i] and g.wait==delay)
    for i in 3:
        var stream=field.players[i].stream
        assert(stream.data==field.sample(i).data)
        assert(stream.save_to_wav("res://cue%d.wav"%i)==OK)
    if DisplayServer.get_name()!="headless" and not g.watershed:
        await clearance()
    print("FIELD PASS · relay, last round, dry fire, incoming, cooldown, mute and reduced motion")
    quit()
