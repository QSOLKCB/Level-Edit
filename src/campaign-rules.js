// Apache-2.0 · Packaged as rules.gd, also used by the engine parity tests.
const GodotRules=String.raw`extends RefCounted
# Level-Edit · LE-020 · Apache-2.0
# All mutable state belongs to one playthrough. The only portable state is a
# journey of validated inputs. Instantiate a fresh game for each load attempt.
const DIR = [Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT]
const IDS = "0123456789ab"
var data: Dictionary
var combat: bool
var journey: Dictionary
var sessions := {}
var stage: Dictionary
var local: Dictionary
var cell: Vector2i
var status := "live"
var hp := 100
var ammo := []
var slot := 0
var kills := 0
var spent := 0
var turns := 0
var visit_turn := 0
var length_used := 0
var events := []

func _init(packet: Dictionary):
    data = packet
    combat = data.combat
    journey = {"format": "le-journey/2" if combat else "le-journey/1", "base": data.base, "legs": []}
    for gun in data.weapons:
        ammo.append({"mag": int(gun.size), "reserve": int(gun.stock)})
    enter(data.start)

func point(pair) -> Vector2i:
    return Vector2i(int(pair[0]), int(pair[1]))

func enter(id: String):
    stage = data.maps[id]
    cell = point(stage.spawn)
    visit_turn = 0
    status = "live"
    events = []
    if not sessions.has(id):
        var bots := []
        for unit in stage.units:
            var at = null if unit.has("wake") else point(unit.path[0])
            bots.append({"id": bots.size(), "kind": unit.kind, "hp": int(data.types[unit.kind].hp),
                "at": at, "clock": 0, "charge": 0, "rest": 0, "lock": null})
        sessions[id] = {"mask": 0, "cleared": false, "bots": bots, "awake": {}, "visits": 0}
    local = sessions[id]
    local.visits += 1
    journey.legs.append({"level": id, "actions": ""} if combat else {"level": id, "walk": ""})

func complete() -> bool:
    return status == "won" and stage.id == data.finish

func exits() -> Array:
    var options := []
    for link in data.links:
        if link.from != stage.id:
            continue
        var missing := []
        for id in link.requires:
            if not sessions.has(id) or not sessions[id].cleared:
                missing.append(data.maps[id]["pass"])
        options.append({"to": link.to, "missing": missing})
    return options

func travel(id: String) -> bool:
    if status != "won" or journey.legs.size() >= 256:
        return false
    for option in exits():
        if option.to == id and option.missing.is_empty():
            enter(id)
            return true
    return false

func tile(p: Vector2i) -> String:
    if p.x < 0 or p.y < 0 or p.y >= stage.rows.size() or p.x >= stage.rows[0].length():
        return "#"
    return stage.rows[p.y][p.x]

func blocked(p: Vector2i) -> bool:
    var t := tile(p)
    return t in ["#", "~"] or (t == "A" and not (local.mask & 1)) or (t == "B" and not (local.mask & 2)) or (t == "E" and local.mask != stage.need)

func occupied(p: Vector2i) -> bool:
    for bot in local.bots:
        if bot.hp and bot.at == p:
            return true
    return false

# Integer supercover, including both neighbours on corner touches (Director).
func clear_ray(dest: Vector2i) -> bool:
    var p := cell
    var delta := (dest - p).abs()
    var step_dir := (dest - p).sign()
    var a := 1
    var b := 1
    while p != dest:
        var d := a * delta.y - b * delta.x
        if d == 0 and (blocked(p + Vector2i(step_dir.x,0)) or blocked(p + Vector2i(0,step_dir.y))):
            return false
        if d <= 0:
            p.x += step_dir.x
            a += 2
        if d >= 0:
            p.y += step_dir.y
            b += 2
        if blocked(p):
            return false
    return true

func distance2(bot) -> int:
    return (cell - bot.at).length_squared()

func target_order(a, b) -> bool:
    if distance2(a) == distance2(b):
        return a.id < b.id
    return distance2(a) < distance2(b)

func targets() -> Array:
    var result := []
    for bot in local.bots:
        if bot.hp and bot.at != null and clear_ray(bot.at):
            result.append(bot)
    result.sort_custom(target_order)
    return result

func pose(unit, clock: int) -> Vector2i:
    var last: int = unit.path.size() - 1
    if last == 0:
        return point(unit.path[0])
    var i := floori(float(clock) / data.roles[unit.kind].period) % (2 * last)
    return point(unit.path[last - absi(last - i)])

# Strictly improving distance keeps the first NESW tie. Never occupy spawn.
func pursue(bot, best: int):
    var next: Vector2i = bot.at
    for delta in DIR:
        var p: Vector2i = bot.at + delta
        var dist := cell.distance_squared_to(p)
        if dist < best and not blocked(p) and not tile(p) in ["E","S"] and not occupied(p):
            next = p
            best = dist
    bot.at = next

func enemies():
    for i in stage.zones.size():
        var z = stage.zones[i]
        if Rect2i(int(z[0]),int(z[1]),int(z[2]),int(z[3])).has_point(cell):
            local.awake[i+1] = true
    for bot in local.bots:
        if not bot.hp:
            continue
        var unit = stage.units[bot.id]
        var spec = data.types[bot.kind]
        if bot.at == null:
            var start := point(unit.path[0])
            if local.awake.has(int(unit.wake)) and start != cell and not occupied(start):
                bot.at = start
                events.append("Ambush / " + bot.kind)
            continue
        var d := distance2(bot)
        var radius := int(data.roles[bot.kind].range)
        var sees := d <= radius * radius and clear_ray(bot.at)
        var attack: bool = sees and (bot.kind != "runner" or d == 1)
        if bot.charge:
            if not attack:
                bot.charge = 0
                continue
            bot.charge -= 1
            if not bot.charge:
                if bot.kind != "heavy" or bot.lock == cell:
                    hp = maxi(0, hp - int(spec.damage))
                    events.append("%s  -%d HP" % [bot.kind, spec.damage])
                    if not hp:
                        status = "lost"
                        return
                else:
                    events.append("Heavy dodged")
                bot.rest = int(spec.rest)
        elif bot.rest:
            bot.rest -= 1
        elif sees:
            if attack:
                bot.charge = int(spec.delay)
                bot.lock = cell
            else:
                pursue(bot,d)
        elif bot.kind != "runner" or bot.at == pose(unit,bot.clock):
            var p := pose(unit,bot.clock+1)
            if p == bot.at or not occupied(p):
                bot.at = p
                bot.clock += 1

# Returns an empty string on success. Invalid input never costs a turn.
func act(cmd: String) -> String:
    if status != "live":
        return "Encounter ended"
    if cmd.is_empty() or length_used + cmd.length() > 80000:
        return "Journey limit"
    var c := cmd[0]
    var pair := c in ["s","t","x"]
    if cmd.length() != (2 if pair else 1):
        return "Invalid action"
    var leg = journey.legs.back()
    var event := "Hold"
    if c in "NESW":
        var p: Vector2i = cell + DIR["NESW".find(c)]
        if blocked(p) or occupied(p):
            return "Drone blocking route" if occupied(p) else "Path blocked"
        cell = p
        var t := tile(p)
        var bit := 1 if t == "a" else (2 if t == "b" else 0)
        event = ""
        if bit and not (local.mask & bit):
            local.mask |= bit
            event = "Relay online"
            if combat:
                hp = mini(100,hp+25)
                for i in ammo.size():
                    ammo[i].reserve += int(data.weapons[i].size)
                event += " / repair + supply"
        if t == "E":
            status = "won"
            local.cleared = true
    elif not combat:
        return "Movement only"
    elif c in "12":
        slot = int(c)-1
        leg.actions += c
        length_used += 1
        return ""
    elif c in "rq":
        if c != "rq"[slot]:
            return "Switch weapons first"
        var a = ammo[slot]
        var count := mini(int(data.weapons[slot].size) - a.mag,a.reserve)
        if count <= 0:
            return "Full magazine or empty reserve"
        a.mag += count
        a.reserve -= count
        event = "Reloaded"
    elif pair:
        if c != "x" and c != "st"[slot]:
            return "Switch weapons first"
        var i := IDS.find(cmd[1])
        if i < 0 or i >= local.bots.size():
            return "Unknown target"
        var bot = local.bots[i]
        if not bot.hp or bot.at == null or not clear_ray(bot.at):
            return "No clear target"
        var gun = data.weapons[slot]
        var radius := 1 if c == "x" else int(gun.range)
        if distance2(bot) > radius * radius:
            return "Out of range"
        if c != "x":
            if not ammo[slot].mag:
                return "Empty / reload or switch"
            ammo[slot].mag -= 1
            spent += 1
        bot.hp = maxi(0,bot.hp - (20 if c == "x" else int(gun.damage)))
        event = bot.kind + " hit"
        if not bot.hp:
            bot.charge = 0
            kills += 1
            event = bot.kind + " down"
    elif c != ".":
        return "Unknown command"
    if combat:
        leg.actions += cmd
    else:
        leg.walk += cmd
    length_used += cmd.length()
    turns += 1
    visit_turn += 1
    events = [] if event.is_empty() else [event]
    if combat and status == "live":
        enemies()
        if visit_turn >= 8192 and status == "live":
            status = "limit"
    return ""

func replay(save) -> bool:
    if not save is Dictionary or save.size() != 3 or not save.get("base") is String or not save.get("format") is String:
        return false
    if save.base != data.base or save.format != journey.format:
        return false
    var legs = save.get("legs")
    if not legs is Array or legs.is_empty() or legs.size() > 256:
        return false
    for i in legs.size():
        var leg = legs[i]
        if not leg is Dictionary or leg.size() != 2 or not leg.get("level") is String:
            return false
        if (leg.level != stage.id if i == 0 else not travel(leg.level)):
            return false
        var log_text = leg.get("actions" if combat else "walk")
        if not log_text is String or length_used + log_text.length() > 80000:
            return false
        var j := 0
        while j < log_text.length():
            var n := 2 if log_text[j] in "stx" else 1
            if not act(log_text.substr(j,n)).is_empty():
                return false
            j += n
    return true
`;
if(typeof module!=='undefined')module.exports=GodotRules;
