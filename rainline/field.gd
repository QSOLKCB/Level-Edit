# Field Kit · Apache-2.0. Per-session presentation only, outside the run.
extends Control

enum { RELAY, EMPTY, INCOMING }
const COLOURS = [Color("63efdb"),Color("ffd16d"),Color("ff907b")]
const TITLES = ["RELAY LIVE","MAG EMPTY","INCOMING"]
const RATE = 24000
signal played(id:int)

var sound := false
var reduced := false
var live := 0.
var empty := false
var reserve := false
var threat := ""
var players := []

func _ready():
    mouse_filter=MOUSE_FILTER_IGNORE
    position=Vector2(936,22)
    size=Vector2(316,232)
    for id in 3:
        var player := AudioStreamPlayer.new()
        add_child(player)
        players.append(player)

# Three short effects. Squared attack and release with silent endpoints,
# a deterministic contact transient and one bounded voice per event type.
func sample(id:int) -> AudioStreamWAV:
    var pcm := PackedByteArray()
    var count:int=[7200,2160,6000][id]
    pcm.resize(2*count)
    var seed_value := 21021
    for i in count:
        var t := float(i)/RATE
        var gain := minf(1.,minf(i/96.,(count-1-i)/480.))
        var wave := 0.
        match id:
            RELAY:
                wave=sin(TAU*t*(490+950*t))
            EMPTY:
                seed_value=(1664525*seed_value+1013904223)&0xffffffff
                wave=(.55*(seed_value/2147483648.-1.)+.45*sin(TAU*160*t))*exp(-36*t)
            INCOMING:
                wave=sin(TAU*t*(390-480*t))*(.65+.35*cos(TAU*12*t))
        pcm.encode_s16(2*i,roundi(6200*gain*gain*wave))
    var wav := AudioStreamWAV.new()
    wav.format=AudioStreamWAV.FORMAT_16_BITS
    wav.mix_rate=RATE
    wav.data=pcm
    return wav

func toggle_sound():
    sound=not sound
    for i in players.size():
        if not sound: players[i].stop()
        elif not players[i].stream: players[i].stream=sample(i)
    queue_redraw()

func cue(id:int):
    if id==RELAY:
        live=2.6
        queue_redraw()
    if sound:
        players[id].play()
        played.emit(id)

func clear():
    for player in players: player.stop()
    live=0
    threat=""
    empty=false
    queue_redraw()

func magazine(rounds:int,stock:int):
    if empty!=(rounds==0) or reserve!=(stock>0):
        empty=rounds==0
        reserve=stock>0
        queue_redraw()

func update_alerts(dt:float,warning:String):
    if live>0:
        live=maxf(0.,live-dt)
        if live==0: queue_redraw()
    if threat!=warning:
        threat=warning
        queue_redraw()

func text_at(x,y,caption,height,colour):
    draw_string(ThemeDB.fallback_font,Vector2(x,y),caption,HORIZONTAL_ALIGNMENT_LEFT,-1,height,colour)

func badge(id:int,y:int,detail:String):
    var colour:Color=COLOURS[id]
    draw_rect(Rect2(0,y,316,56),Color("081925ee"))
    draw_rect(Rect2(0,y,4,56),colour)
    var centre := Vector2(34,y+28)
    match id:
        RELAY:
            draw_circle(centre,13,colour,false,2,true)
            draw_polyline([centre+Vector2(-7,0),centre+Vector2(-2,5),centre+Vector2(8,-5)],colour,3,true)
        EMPTY:
            draw_rect(Rect2(centre-Vector2(11,12),Vector2(22,24)),colour,false,2)
            draw_line(centre-Vector2(6,0),centre+Vector2(6,0),colour,3)
        INCOMING:
            draw_polyline([centre+Vector2(-14,10),centre+Vector2(0,-14),centre+Vector2(14,10),centre+Vector2(-14,10)],colour,2,true)
            text_at(31,y+35,"!",15,colour)
    text_at(64,y+23,TITLES[id],17,colour)
    text_at(64,y+43,detail,14,Color("e1edf3"))

func _draw():
    draw_rect(Rect2(0,0,316,34),Color("081925e8"))
    text_at(12,22,"M   "+("SOUND ON" if sound else "MUTED"),14,Color("85ead7"))
    text_at(142,22,"V   "+("LOW MOTION" if reduced else "FULL MOTION"),14,Color("d8e6ee"))
    if not threat.is_empty():
        var action := "Take cover"
        if threat.begins_with("RUNNER"): action="Back away"
        if threat.begins_with("HEAVY"): action="Step aside"
        badge(INCOMING,40,threat+"   /   "+action)
    if empty: badge(EMPTY,102,"R   Reload    ·    X   Pulse" if reserve else "Swap weapon    ·    X   Pulse")
    if live>0: badge(RELAY,164,"Link established")
