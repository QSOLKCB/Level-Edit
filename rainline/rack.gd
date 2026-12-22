# LE-022 · fixed 1280 × 720 Rainline canvas, beneath the window stretch.
extends Control

const INK = Color("edf6f4")
const QUIET = Color("92aebc")
const SEA = Color("65ead5")
const DARK = Color("071820")
const TILE = Color("19313e")
var targets := []
var drag := false

func _ready():
    size=Vector2(1280,720)
    visibility_changed.connect(func(): drag=false)

func text(x,y,caption,height:=18,colour:=INK):
    draw_string(ThemeDB.fallback_font,Vector2(x,y),caption,HORIZONTAL_ALIGNMENT_LEFT,-1,height,colour)

func button(rect:Rect2, key:String, value, selected:bool):
    targets.append([rect,key,value])
    draw_rect(rect,SEA if selected else TILE)
    if rect.has_point(get_local_mouse_position()): draw_rect(rect,INK,false,2)

func _draw():
    var a=get_parent()
    targets.clear()
    text(42,47,"RAINLINE    /    FIELD ARMOURY",22,SEA)
    text(420,47,"WEAPON MODEL FOUNDRY     ·     09 MODELS    /    15 FINISHES",16,QUIET)
    button(Rect2(1053,18,184,44),"close",0,true)
    text(1074,47,"TAB   /   RETURN",17,DARK)
    draw_line(Vector2(42,78),Vector2(1237,78),TILE,2)
    for i in a.NAMES.size():
        var y=102+51*i
        var selected=i==a.slot
        button(Rect2(42,y,246,44),"slot",i,selected)
        text(58,y+29,"0"+str(i+1),16,DARK if selected else QUIET)
        text(101,y+29,a.title(i).to_upper(),18,DARK if selected else INK)
    text(335,118,a.title(a.slot).to_upper(),27)
    text(335,146,a.spec.category.get_slice(" / ",1).to_upper(),15,QUIET)
    text(825,117,"%d MAG     /     %d DMG     /     %d M     /     %.2f S"%[
        a.CAPS[a.slot],a.POWER[a.slot],a.REACH[a.slot],a.DELAY[a.slot]],17,SEA)
    text(335,470,"DRAG TO ORBIT",14,QUIET)
    var x=335
    for key in a.spec.choices:
        button(Rect2(x,491,281,44),key,0,false)
        var hot={"stock":"B","optic":"O","front":"F"}[key]
        text(x+14,519,hot+"    "+key.to_upper(),16,SEA)
        text(x+132,519,a.spec.choices[key][a.build[key]].to_upper(),17)
        x+=300
    text(42,586,"FINISH    /    "+a.build.swatches.to_upper(),20)
    text(953,586,"←  →    PAINT      ↑  ↓    MODEL",16,QUIET)
    x=42
    var n=0
    for id in a.finishes():
        var rect=Rect2(x,604,71,67)
        button(rect,"swatches",n,id==a.build.swatches)
        if a.library.skins.has(id):
            draw_texture_rect(a.texture(id),rect.grow(-5),false)
        else:
            var pair=a.spec.finishes[id]
            draw_rect(rect.grow(-5),Color(pair[0]))
            draw_rect(Rect2(x+5,649,61,17),Color(pair[1]))
        n+=1
        x+=80

func _gui_input(event):
    var a=get_parent()
    if event is InputEventMouseMotion:
        if drag: a.yaw+=event.relative.x*.012
        queue_redraw()
    if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT:
        drag=false
        if event.pressed:
            for target in targets:
                if target[0].has_point(event.position):
                    a.select(target[1],target[2])
                    return
            drag=true

func key(code:int):
    var a=get_parent()
    match code:
        KEY_TAB, KEY_ESCAPE: a.closed.emit()
        KEY_O: a.select("optic",0)
        KEY_B: a.select("stock",0)
        KEY_F: a.select("front",0)
        KEY_LEFT: a.cycle(-1)
        KEY_RIGHT, KEY_C: a.cycle(1)
        KEY_UP: a.select("slot",a.slot-1)
        KEY_DOWN: a.select("slot",a.slot+1)
        _:
            if code>=KEY_1 and code<=KEY_9: a.select("slot",code-KEY_1)
