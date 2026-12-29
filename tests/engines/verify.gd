# QSOL-IMC · Apache-2.0 · Load the actual exported scene in Godot 4.
extends SceneTree

var room
var proof
var checks := 0
var frames := []

func record(event):
    var frame := {"cell":[room.cell.x, room.cell.y], "mask":room.mask, "event":event}
    if not room.won:
        var edges := 0
        for d in 4:
            if not room.blocked(room.cell + room.DELTA[d]): edges |= 1 << d
        frame["edges"] = edges
    frames.append(frame)

func save_trace():
    var file = FileAccess.open("res://trace.json", FileAccess.WRITE)
    file.store_string(JSON.stringify(frames))
    file.close()

func _initialize():
    call_deferred("run")

func check(ok: bool, detail: String):
    if not ok:
        save_trace()
        printerr("FAIL ", detail)
        quit(1)
        return false
    checks += 1
    return true

func verify_solids(capture_grid := true):
    # Probe every cell against the running physics server, above the deck.
    await physics_frame
    await physics_frame
    var space = room.get_world_3d().direct_space_state
    var grid := []
    for j in proof.rows.size():
        var row := ""
        for i in proof.rows[j].length():
            var center := Vector3(2*i+1, 0.1, 2*j+1)
            var ray := PhysicsRayQueryParameters3D.create(center + Vector3.UP*3.5, center)
            var solid: bool = not space.intersect_ray(ray).is_empty()
            row += "#" if solid else "."
            if not check(solid == room.blocked(Vector2i(i,j)), "physics at %d, %d mask %d" % [i,j,room.mask]):
                return false
        grid.append(row)
    if capture_grid:
        frames.back()["grid"] = grid
    return true

func run():
    proof = JSON.parse_string(FileAccess.get_file_as_string("res://proof.json"))
    room = load("res://level.tscn").instantiate()
    root.add_child(room)
    var cam = room.get_node("Spawn")
    record(".")
    var origin := Vector3(proof.spawn[0]/1000.0,1.55,proof.spawn[1]/1000.0)
    if not check(cam.position.is_equal_approx(origin), "spawn"): return
    if not check(room.facing == "NESW".find(proof.spawn[2]), "heading"): return
    if not check(room.ROUTE == proof.route, "route"): return
    var dir = room.DELTA[room.facing]
    if not check((-cam.basis.z).is_equal_approx(Vector3(dir.x,0,dir.y)), "camera"): return
    if not await verify_solids(): return
    for n in proof.route.length():
        if not check(frames.back().edges == proof.edges[n].hex_to_int(), "edges at %d" % n): return
        var mask: int = room.mask
        if not check(room.step("NESW".find(proof.route[n])), "move %d" % n): return
        var tile = room.ROWS[room.cell.y][room.cell.x]
        var event = tile if mask != room.mask or tile in ["A", "B", "E"] else "."
        record(event)
        var eye := Vector3(2*room.cell.x+1, 1.55, 2*room.cell.y+1)
        if not check(cam.position.is_equal_approx(eye), "camera at step %d" % (n+1)): return
        if not check(event == proof.events[n], "event %d" % n): return
        if mask != room.mask and not await verify_solids(): return
    if not check(room.won and not room.step(0), "terminal exit"): return
    room.reset()
    if not check(not room.won and room.mask == 0 and cam.position.is_equal_approx(origin), "reset"): return
    if not await verify_solids(false): return
    save_trace()
    print("GODOT PASS ", proof.name, " ", checks, " checks")
    quit()
