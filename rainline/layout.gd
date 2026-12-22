# Rainline / integer placement. Local origin at the clearing centre.
extends RefCounted

var state: int

func roll(n: int) -> int:
    state = (1664525 * state + 1013904223) & 0xffffffff
    return state % n

func generate(seed_value: int) -> Array:
    state = seed_value & 0xffffffff
    var mirror := 1 if roll(2) else -1
    var rows := [["hut",mirror*8,10],["hut",-mirror*8,-10],
        ["tower",-mirror*18,0],["tower",mirror*18,-20],
        ["relay",mirror*6,0],["cache",-mirror*4,16],["exit",0,-24]]
    # Reserve a north-south lane, a crossing at z = 0 and both hut doorways.
    # Each remaining 8 m site has a 2 m minimum walk gap to the next.
    var candidates := ["basalt","split","scree","log","fir"]
    for x in [-24,-16,-8,8,16,24]:
        for z in [-22,-14,-6,6,14,22]:
            var available := true
            for p in rows:
                if absi(p[1]-x)<8 and absi(p[2]-z)<8:
                    available = false
            if available:
                rows.append([candidates[roll(5)],x,z])
    for i in 65:
        var x := roll(57)-28
        var z := roll(57)-28
        if absi(x)>2 and absi(z)>2 and absi(absi(x)-8)>3:
            rows.append(["rush",x,z])
    return rows
