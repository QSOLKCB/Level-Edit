# Apache-2.0 · Boot each actual project, compare all prefixes with World Builder.
extends SceneTree

var view
var count := 0

func _initialize():
    call_deferred("run")

func sample(g):
    var progress := []
    # World order is the editor's level array, independent of sorted JSON keys.
    var source = JSON.parse_string(FileAccess.get_file_as_string("res://world.json"))
    for level in source.levels:
        var session = g.sessions.get(level.id)
        progress.append([session.visits,session.mask,session.cleared] if session else [0,0,false])
    var row := [g.stage.id,g.cell.x,g.cell.y,g.complete(),progress]
    if g.combat:
        row.append_array([g.status,g.hp,g.slot,g.turns,g.spent,g.kills])
        for a in g.ammo:
            row.append_array([a.mag,a.reserve])
        var ids := []
        for b in g.targets():
            ids.append(b.id)
        row.append(ids)
        var bots := []
        for b in g.local.bots:
            bots.append([b.hp,null if b.at == null else [b.at.x,b.at.y],b.clock,b.charge,b.rest])
        row.append(bots)
    return JSON.parse_string(JSON.stringify(row))

func press(code):
    var e := InputEventKey.new()
    e.pressed = true
    e.keycode = code
    view._unhandled_key_input(e)

func capture(file):
    if DisplayServer.get_name() != "headless":
        await RenderingServer.frame_post_draw
        root.get_texture().get_image().save_png("res://"+file+".png")

func run():
    view = load("res://main.tscn").instantiate()
    root.add_child(view)
    await process_frame
    var runs = JSON.parse_string(FileAccess.get_file_as_string("res://reference.json"))
    assert(view.game.complete())
    assert(sample(view.game) == runs[0].back()[1])
    if view.data.name == "Black Current":
        var finished = view.game
        assert(finished.journey.legs.size() == 6 and finished.turns == 131 and finished.hp == 40)
        print("Black Current in Field Command · 6 visits, 131 turns, 40 HP")
    for run_data in runs:
        press(KEY_N)
        press(KEY_ENTER)
        var g = view.game
        for i in run_data.size():
            var row = run_data[i]
            var action: String = row[0]
            if i > 0:
                if action.begins_with("@"):
                    assert(g.travel(action.substr(1)))
                else:
                    assert(g.act(action) == "")
            var expected = row[1]
            if sample(g) != expected:
                printerr(count, " ", action, " expected ", expected, " got ",sample(g))
                quit(1)
                return
            count += 1
        assert(view.restore(g.journey))
        assert(sample(view.game) == sample(g))
    if FileAccess.file_exists("res://agents.json"):
        var samples = JSON.parse_string(FileAccess.get_file_as_string("res://agents.json"))
        assert(samples.size() == 1000)
        for row in samples:
            var g = view.Game.new(view.data)
            assert(g.replay(row[0]))
            assert(sample(g) == row[1])
        print("Matched ", samples.size(), " seeded outcomes")
    if view.data.name == "Black Current":
        press(KEY_N)
        press(KEY_ENTER)
        await capture("dock")
        press(KEY_F)
        press(KEY_F)
        press(KEY_R)
        press(KEY_2)
        assert(view.game.journey.legs[0].actions == "s0s0r2")
        view.save_path = "res://test-save.json"
        press(KEY_K)
        var state = sample(view.game)
        press(KEY_D)
        assert(sample(view.game) != state)
        press(KEY_L)
        assert(sample(view.game) == state)
        press(KEY_K)
        var original = view.game.journey
        for key in ["hp","base","links","ammo"]:
            var bad = original.duplicate(true)
            bad[key] = 999
            assert(not view.restore(bad))
        for actions in ["s","t0","s0s0s0","e","................E","x?","NNN","E".repeat(80001)]:
            var bad = original.duplicate(true)
            bad.legs[0].actions = actions
            assert(not view.restore(bad))
        assert(sample(view.game) == state)
        press(KEY_B)
        press(KEY_ENTER)
        assert(view.game.complete())
        var first = view.game.journey.duplicate(true)
        first.legs.resize(1)
        assert(view.restore(first))
        assert(not view.game.travel("vault"))
        await capture("links")
        press(KEY_1)
        assert(view.game.stage.id == "mill")
        assert(view.game.journey.legs.size() == 2)
        press(KEY_Z)
        await capture("mill")
    print("CAMPAIGN PASS ",count)
    quit()
