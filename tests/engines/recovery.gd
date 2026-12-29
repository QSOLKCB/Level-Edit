# Apache-2.0 · Exercise the unmodified save paths in disposable exported projects.
extends SceneTree

var game
var tactical: bool

func _initialize():
    call_deferred("run")

func save() -> bool:
    return game.checkpoint() if tactical else game.store_run()

func resume() -> bool:
    return game.resume_save() if tactical else game.restore_run()

func change():
    if tactical:
        for code in [KEY_N, KEY_ENTER]:
            var press := InputEventKey.new()
            press.keycode = code
            press.pressed = true
            game._unhandled_key_input(press)
    else:
        game.equip(1)

func original() -> bool:
    return game.game.complete() if tactical else game.state.weapon == 0

func run():
    game = load("res://main.tscn").instantiate()
    root.add_child(game)
    await physics_frame
    tactical = game.has_method("checkpoint")
    game.save_path = "res://saved.json"
    assert(original())
    match OS.get_cmdline_user_args()[0]:
        "first":
            assert(save())
        "interrupt":
            # Match the recovery path's deserialised numeric types.
            assert(resume() and original())
            change()
            assert(not original())
            save()
            assert(false, "Expected the OS to interrupt the save")
        "recover":
            change()
            assert(not original() and resume() and original())
            change()
            assert(save())
        "verify":
            assert(resume() and not original())
        _:
            assert(false)
    print("SAVE PASS")
    quit()
