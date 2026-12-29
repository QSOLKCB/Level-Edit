# Exercise the exported controller at 60 physics ticks/s. No player transforms,
# bot edits, skipped cooldowns or manual changes to checkpoint state.
extends SceneTree

var g
var ticks := 0
var stuck := 0
var distance := 0.0
var key := 0

func _initialize():
    run.call_deferred()

func steer(next: int):
    if key == next: return
    for code in [key, next]:
        if code:
            var input := InputEventKey.new()
            input.keycode = code
            input.pressed = code == next
            Input.parse_input_event(input)
    Input.flush_buffered_events()
    key = next

func walk(axis: int, goal: float):
    while absf(g.player.position[axis]-goal) > .07:
        var start: Vector3 = g.player.position
        var positive := goal > start[axis]
        steer((KEY_D if positive else KEY_A) if axis == 0 else (KEY_S if positive else KEY_W))
        await physics_frame
        var step: float = start.distance_to(g.player.position)
        if g.campaign.get("terrain")=="watershed":
            assert(g.player.is_on_floor() and absf(g.player.position.y-g.ground_at(g.player.position.x,g.player.position.z))<.01)
        if absf(g.player.position[axis]-start[axis]) < .001:
            stuck += 1
            assert(stuck < 3, "Stuck at "+str(start))
        assert(step < .16 and g.state.hp > 0, "Jump or death at "+str(start))
        ticks += 1
        distance += step
        assert(ticks < 1600)
    steer(0)

func check_floor():
    # Cast inside both triangles of every playable cell, skipping solid cover.
    var count := 0
    for x in range(-40,40,2):
        for z in range(-40,40,2):
            for offset in [.5,1.5]:
                var p := Vector3(x+offset,0,z+offset)
                if p.length()>39: continue
                var hit=g.ray(p+Vector3.UP*16,p-Vector3.UP*12,1)
                assert(not hit.is_empty())
                if hit.collider.get_parent()!=g.land: continue
                assert(absf(hit.position.y-g.ground_at(p.x,p.z))<.001)
                count+=1
    assert(count>2100)
    print("FLOOR ",count," ground hits within 1 mm")

func run():
    g=load("res://main.tscn").instantiate()
    root.add_child(g)
    await physics_frame
    await physics_frame
    var args := OS.get_cmdline_user_args()
    var laps := 1 if args.is_empty() else int(args[0])
    assert(laps > 0)
    var start := Time.get_ticks_msec()
    var path: String = g.save_path
    for i in laps:
        if i:
            g.restart()
            g.save_path = path
            await physics_frame
            await physics_frame
        ticks = 0
        stuck = 0
        distance = 0
        await traverse()
        if laps > 1:
            print("LAP ",i+1," ms ",Time.get_ticks_msec()-start," frames ",Engine.get_frames_drawn(),
                " physics ",Engine.get_physics_frames()," nodes ",get_node_count()," bytes ",OS.get_static_memory_usage())
    if DisplayServer.get_name() != "headless":
        await RenderingServer.frame_post_draw
        assert(root.get_texture().get_image().save_png("res://finish.png") == OK)
    # Fixed FPS can run ahead of the dummy mixer. Let the final voice stop.
    if g.watershed: OS.delay_msec(160)
    print("TRAVERSAL PASS · cache, relay, arch and live combat on both sites")
    quit()

func traverse():
    g.capture(true)
    if g.watershed and not g.field.reduced:
        for code in [KEY_M,KEY_V]:
            var event := InputEventKey.new()
            event.keycode=code
            event.pressed=true
            g._unhandled_input(event)
    g.equip(4)
    for site in 2:
        assert(g.field.sound==g.watershed and g.field.reduced==g.watershed)
        assert(g.site_id()==site and g.player.collision_mask==1 and g.bots.size()==3)
        if g.campaign.get("terrain")=="watershed": check_floor()
        # Fire along the actual camera ray at the nearest live drone.
        var elapsed := 0
        while not g.bots.is_empty():
            var target = g.bots[0].node
            g.eye.look_at(target.global_position)
            if g.wait <= 0:
                if g.state.mag[4] == 0: g.reload_mag()
                else: g.queued_shot = true
            await physics_frame
            elapsed += 1
            assert(elapsed < 600 and g.state.hp > 0, "Could not clear drone "+str(g.bots.size()))
        g.eye.rotation=Vector3.ZERO
        await walk(2,16)
        await walk(0,g.cache.x)
        g.activate()
        assert(g.state.used[site])
        await walk(0,0)
        await walk(2,0)
        await walk(0,g.relay.x*2/3)
        g.activate()
        assert(g.state.power[site])
        await walk(0,0)
        await walk(2,-24)
        g.activate()
        print("WALK ",g.campaign.levels[site].name," · cumulative ",ticks," ticks, ",snapped(distance,.01)," m, stuck ",stuck," HP ",g.state.hp)
        if site==0:
            assert(g.choosing)
            g.travel(0)
            await physics_frame
            await physics_frame
    assert(g.state.won and stuck==0 and g.valid(g.state))
    assert(ticks==1280 and g.state.hp==100)
    # Only after the finish, round-trip this checkpoint and reject the other mode.
    var wet: bool = g.campaign.get("terrain","classic")=="watershed"
    assert(g.save_path.begins_with("user://rainline-4-" if wet else "user://rainline-3-"))
    assert(g.state.format==("rainline/4" if wet else "rainline/3"))
    var other = g.state.duplicate(true)
    other.format="rainline/3" if wet else "rainline/4"
    assert(not g.valid(other))
    g.save_path="user://traversal-%d.json"%OS.get_process_id()
    assert(g.store_run())
    g.restart()
    assert(g.restore_run() and g.state.won and g.site_id()==1)
    assert(g.field.sound==wet and g.field.reduced==wet)
    DirAccess.remove_absolute(g.save_path)
