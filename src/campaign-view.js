// Apache-2.0 · Packaged as view.gd. The 3D board has no authority over turns.
const GodotView=String.raw`extends Node3D
# Level-Edit · Field Command · Apache-2.0
@export var packet: String
const Game = preload("res://rules.gd")
const MINT = Color("67f6c4")
const ICE = Color("e2f3ff")
const DIM = Color("90a9c0")
const GOLD = Color("ffba59")
const RED = Color("ff6963")
const BLUE = Color("46d7ff")
const PURPLE = Color("c898ff")
const INK = Color("081320")
var data: Dictionary
var game
var selected := -1
var focus := false
var notice := ""
var pending := ""
var board := Node3D.new()
var actors := Node3D.new()
var hud := Control.new()
var meshes := {}
var map_key := ""
var save_path: String
@onready var camera: Camera3D = $Camera

func _ready():
    data = JSON.parse_string(Marshalls.base64_to_utf8(packet))
    save_path = "user://" + data.base + ".journey.json"
    add_child(board)
    add_child(actors)
    var layer := CanvasLayer.new()
    add_child(layer)
    layer.add_child(hud)
    hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    hud.draw.connect(paint)
    if not restore(data.journey):
        restore(Game.new(data).journey)
        notice = "Invalid starting journey / fresh start"

func restore(record) -> bool:
    var next = Game.new(data)
    if not next.replay(record):
        return false
    game = next
    selected = -1
    notice = ""
    pending = ""
    refresh()
    return true

func checkpoint() -> bool:
    var temp := save_path + ".tmp"
    var file := FileAccess.open(temp,FileAccess.WRITE)
    if not file:
        return false
    file.store_string(JSON.stringify(game.journey))
    file.flush()
    var ok := file.get_error() == OK
    file.close()
    return ok and DirAccess.rename_absolute(temp,save_path) == OK

func resume_save() -> bool:
    var file := FileAccess.open(save_path,FileAccess.READ)
    if not file or file.get_length() > 100000:
        return false
    return restore(JSON.parse_string(file.get_as_text()))

func remove_parts(group):
    for part in group.get_children():
        part.free()

func box(group, pos: Vector3, size: Vector3, tint: Color, lit := false):
    var key := tint.to_html() + str(lit)
    if not meshes.has(key):
        var mat := StandardMaterial3D.new()
        mat.albedo_color = tint
        mat.roughness = 0.65
        if lit:
            mat.emission_enabled = true
            mat.emission = tint
            mat.emission_energy_multiplier = 0.68
        var cube := BoxMesh.new()
        cube.material = mat
        meshes[key] = cube
    var obj := MeshInstance3D.new()
    obj.mesh = meshes[key]
    obj.scale = size
    obj.position = pos
    group.add_child(obj)

func center(p: Vector2i, y: float) -> Vector3:
    return Vector3(p.x*2+1,y,p.y*2+1)

func terrain():
    remove_parts(board)
    var rows = game.stage.rows
    var w: int = rows[0].length()
    var h: int = rows.size()
    box(board,Vector3(w,-0.32,h),Vector3(w*2,0.5,h*2),Color("101d2c"))
    for y in h:
        for x in w:
            var p := Vector2i(x,y)
            var t: String = rows[y][x]
            if t == "#":
                box(board,center(p,0.33),Vector3(2,0.8,2),Color("1b2c41"))
                box(board,center(p,0.76),Vector3(1.94,0.06,1.94),Color("2b425b"))
            elif t == "~":
                box(board,center(p,0),Vector3(1.96,0.2,1.96),Color("e94c21"),true)
                for k in [-1,0,1]:
                    box(board,center(p,0.11)+Vector3(k*0.5,0,0),Vector3(0.16,0.02,1.4),GOLD,true)
            else:
                box(board,center(p,0),Vector3(1.94,0.14,1.94),Color("52708b") if (x+y)%2 else Color("597995"))
                if t in "abEABS":
                    var tint := BLUE if t in "Aa" else (PURPLE if t in "Bb" else (MINT if t == "E" else ICE))
                    box(board,center(p,0.1),Vector3(1.7,0.06,1.7),tint,true)
                    box(board,center(p,0.15),Vector3(1.38,0.05,1.38),INK)
                    if game.blocked(p):
                        box(board,center(p,0.55),Vector3(1.9,0.91,1.9),INK)
                        for k in [-1,0,1]:
                            box(board,center(p,1.04)+Vector3(0,0,k*0.5),Vector3(1.8,0.08,0.22),tint,true)

func pawn(p: Vector2i, kind: String, tint: Color):
    var heavy := kind == "heavy"
    var size := 1.23 if heavy else (0.76 if kind == "runner" else 1.0)
    var at := center(p,0.6)
    box(actors,at,Vector3(size,0.76,size),INK)
    box(actors,at+Vector3.UP*0.44,Vector3(size*0.92,0.22,size*0.92),tint)
    for k in [-1,1]:
        var side := at + Vector3(k*size*0.62,0.09,0)
        box(actors,side,Vector3(0.28,0.64,size*1.21),Color("28384b"))
        box(actors,side+Vector3.UP*0.36,Vector3(0.26,0.1,size*0.7),tint,true)
    box(actors,at+Vector3.UP*0.6,Vector3(size*0.72,0.13,0.33),INK)
    box(actors,at+Vector3.UP*0.69,Vector3(size*0.47,0.08,0.14),ICE,true)
    if kind == "sentry" or heavy:
        box(actors,at+Vector3(0,0.3,0.6),Vector3(0.28,0.28,0.57),INK)

func aim_camera():
    var rows = game.stage.rows
    var w: int = rows[0].length()
    var h: int = rows.size()
    var span := maxf(14.0,maxf(w*2.0/1.12,h*2.0/0.72))
    camera.size = minf(span,21.0) if focus else span
    var look := center(game.cell,0) if focus else Vector3(w,0,h)
    look.x += camera.size * 0.193
    camera.position = look + Vector3(0,105,39)
    camera.look_at(look)

func refresh():
    var key: String = game.stage.id + "/" + str(game.local.mask)
    if key != map_key:
        map_key = key
        terrain()
    aim_camera()
    remove_parts(actors)
    pawn(game.cell,"player",MINT)
    var visible_ids := []
    for bot in game.targets():
        visible_ids.append(bot.id)
    if not selected in visible_ids:
        selected = visible_ids.front() if visible_ids else -1
    for bot in game.local.bots:
        if bot.hp and bot.at != null:
            pawn(bot.at,bot.kind,RED if bot.charge else GOLD)
    hud.queue_redraw()

func label_at(x,y,text,size:=16,tint:=ICE,width:=280):
    hud.draw_string(ThemeDB.fallback_font,Vector2(x,y),str(text),HORIZONTAL_ALIGNMENT_LEFT,width,size,tint)

func panel(x,y,w,h,tint):
    hud.draw_rect(Rect2(x,y,w,h),tint)

func mark(p, text, color, rise):
    var at := camera.unproject_position(center(p,rise))
    if at.x < 16 or at.x > 935 or at.y < 100 or at.y > 691:
        return
    panel(at.x-10,at.y-11,20,21,INK)
    label_at(at.x-6,at.y+6,text,15,color)

func paint():
    if not game:
        return
    var s = game.stage
    var done: bool = game.complete()
    var at_exit: bool = game.status == "won"
    panel(0,0,1280,76,INK)
    panel(24,18,5,44,MINT)
    label_at(44,31,"FIELD COMMAND     /     LE–020",14,MINT)
    label_at(44,60,data.name,22,ICE,480)
    label_at(562,32,"SECTOR   /   " + s.id.to_upper(),14,DIM,373)
    label_at(562,60,s.name,21,ICE,373)
    label_at(978,49,"TURN  %04d      /      VISIT  %02d" % [game.turns,game.journey.legs.size()],18)
    var rows = s.rows
    for y in rows.size():
        for x in rows[y].length():
            var p := Vector2i(x,y)
            var t: String = rows[y][x]
            if p == game.cell or game.occupied(p):
                continue
            if t == "E":
                mark(p,"E",MINT,1.1)
            elif (t in "Aa" and not (game.local.mask & 1)) or (t in "Bb" and not (game.local.mask & 2)):
                mark(p,t,BLUE if t in "Aa" else PURPLE,1.0)
    for bot in game.local.bots:
        if bot.hp and bot.at != null:
            var at := camera.unproject_position(center(bot.at,0.84))
            var tint := RED if bot.charge else GOLD
            if bot.id == selected or bot.charge:
                hud.draw_arc(at,clampf(750.0/camera.size,10,42),0,TAU,40,tint,2.5,true)
            if bot.id == selected:
                hud.draw_dashed_line(camera.unproject_position(center(game.cell,1.0)),at,GOLD,2,6)
            if bot.kind == "heavy" and bot.charge:
                hud.draw_circle(camera.unproject_position(center(bot.lock,0.4)),12,RED,false,2)
            mark(bot.at,str(bot.id+1),tint,1.75)
    var me := camera.unproject_position(center(game.cell,0.7))
    hud.draw_arc(me,clampf(780.0/camera.size,9,44),0,TAU,40,MINT,2.4,true)
    panel(952,76,328,636,Color("0e2032"))
    label_at(978,112,"01    /    OPERATOR",14,MINT)
    if game.combat:
        label_at(978,151,"%d HP" % game.hp,28,RED if game.hp < 30 else ICE)
        label_at(1150,148,"%02d DOWN" % game.kills,16,DIM)
        panel(978,166,274,7,INK)
        panel(978,166,2.74*game.hp,7,RED if game.hp < 30 else MINT)
        for i in 2:
            var a = game.ammo[i]
            var y := 188 + i*39
            panel(978,y,274,36,Color("204256") if i == game.slot else INK)
            label_at(988,y+24,"%d    %s" % [i+1,data.weapons[i].name],17,MINT if i == game.slot else DIM)
            label_at(1166,y+24,"%d  /  %d" % [a.mag,a.reserve],17)
        label_at(978,299,"02    /    TARGET      [ T ]   CYCLE",14,GOLD)
        if selected >= 0:
            var bot = game.local.bots[selected]
            var d := sqrt(float(game.distance2(bot)))
            label_at(978,331,"%02d   %s   /   %d HP" % [selected+1,bot.kind.to_upper(),bot.hp],19)
            var in_range: bool = d <= data.weapons[game.slot].range
            label_at(978,357,"%.1f m    /    %s" % [2*d,"IN RANGE" if in_range else "OUT OF RANGE"],15,MINT if in_range else GOLD)
        else:
            label_at(978,331,"No clear target",18,DIM)
        var threats := []
        for bot in game.local.bots:
            if bot.charge:
                threats.append("%s %d" % [bot.kind,bot.charge])
        label_at(978,387,"Incoming   " + " / ".join(threats) if threats else "No wind-ups",15,RED if threats else DIM)
    else:
        label_at(978,153,"Survey mode",24)
        label_at(978,189,"Find the blue and violet pads.",17,BLUE)
        label_at(978,218,"Cross their matching gates.",17,DIM)
        label_at(978,247,"The green exit awards a pass.",17,MINT)
    label_at(978,424,"03    /    ACCESS",14,MINT)
    var bits := []
    for i in 2:
        if int(s.need) & (1 << i):
            bits.append("AB"[i] + (" ONLINE" if game.local.mask & (1 << i) else " OFFLINE"))
    label_at(978,452,"   /   ".join(bits) if bits else "No relays required",16)
    var n := 0
    for id in data.maps:
        var earned: bool = game.sessions.has(id) and game.sessions[id].cleared
        label_at(978,481+n*27,("✓    " if earned else "–    ")+data.maps[id]["pass"],16,MINT if earned else DIM)
        n += 1
    if game.status != "live" or pending:
        var options = game.exits() if at_exit and not pending else []
        var h: int = 138 + 57*options.size()
        var y: float = 394 - h*0.5
        panel(143,y,672,h,INK)
        panel(143,y,5,h,MINT if at_exit else GOLD)
        var title := "Campaign complete" if done else ("Select a connection" if at_exit else ("Operator down" if game.status == "lost" else "Turn limit"))
        label_at(175,y+43,pending if pending else title,28,ICE,610)
        var hint := "N  Restart    /    L  Load checkpoint"
        if pending:
            hint = "Enter to confirm    /    Esc to cancel"
        elif options:
            hint = "Press a number to travel    /    Pass earned  ·  " + s["pass"]
        label_at(175,y+77,hint,17,MINT,608)
        for i in options.size():
            var link = options[i]
            var missing = link.missing
            var top: float = y+96+i*57
            label_at(175,top+16,"[%d]     %s   /   %s" % [i+1,link.to,data.maps[link.to].name],18,DIM if missing else ICE,608)
            label_at(225,top+38,"Requires " + ", ".join(missing) if missing else "Open",15,GOLD if missing else MINT,562)
    panel(0,712,1280,88,INK)
    var info := "   /   ".join(game.events)
    label_at(26,741,notice if notice else (info if info else "Reach E   /   Activate each relay and avoid magma"),17,MINT,905)
    label_at(978,741,"X %02d   Y %02d     /     Z  Zoom" % [game.cell.x,game.cell.y],16,DIM)
    var keys := "WASD   Move       "
    if game.combat:
        keys += "1/2   Switch      F   Fire      R   Reload      X   Pulse      Space   Wait       "
    label_at(26,778,keys + "K   Save      L   Load      N   New      B   Original",16,ICE,1234)

func _unhandled_key_input(event: InputEvent):
    if not event is InputEventKey or not event.pressed or event.echo:
        return
    var key = event.keycode
    notice = ""
    if pending:
        if key == KEY_ENTER:
            restore(data.journey if pending == "Restore exported journey?" else Game.new(data).journey)
        pending = ""
    elif key == KEY_N or key == KEY_B:
        pending = "Start new campaign?" if key == KEY_N else "Restore exported journey?"
    elif key == KEY_K:
        notice = "Journey saved   /   P prints location" if checkpoint() else "Save failed"
    elif key == KEY_L:
        notice = "Checkpoint restored" if resume_save() else "Missing or invalid checkpoint"
    elif key == KEY_P:
        print(ProjectSettings.globalize_path(save_path))
        notice = "Journey path printed to console"
    elif key == KEY_Z:
        focus = not focus
        aim_camera()
    elif game.status == "won" and key >= KEY_1 and key <= KEY_7:
        var i: int = key - KEY_1
        var options = game.exits()
        if i < options.size() and game.travel(options[i].to):
            selected = -1
            refresh()
        else:
            notice = "Connection locked or unavailable"
    elif game.status == "live":
        var cmd := ""
        match key:
            KEY_W,KEY_UP: cmd = "N"
            KEY_D,KEY_RIGHT: cmd = "E"
            KEY_S,KEY_DOWN: cmd = "S"
            KEY_A,KEY_LEFT: cmd = "W"
        if game.combat:
            match key:
                KEY_1: cmd = "1"
                KEY_2: cmd = "2"
                KEY_SPACE: cmd = "."
                KEY_R: cmd = "rq"[game.slot]
                KEY_T:
                    var ids := []
                    for bot in game.targets():
                        ids.append(bot.id)
                    if ids:
                        selected = ids[(ids.find(selected)+1)%ids.size()]
                KEY_F,KEY_X:
                    if selected >= 0:
                        cmd = ("x" if key == KEY_X else "st"[game.slot]) + Game.IDS[selected]
                    else:
                        notice = "No clear target"
        if cmd:
            notice = game.act(cmd)
            if not notice:
                refresh()
    hud.queue_redraw()
    get_viewport().set_input_as_handled()
`;
if(typeof module!=='undefined')module.exports=GodotView;
