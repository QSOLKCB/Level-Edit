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

# A Watershed packet stores one shared, north-first height grid in millimetres.
# Each quadrant samples the same neighbours, including across the two axes.
var field: Dictionary
const WIDTH = 49
const HALF = 24

func height(i:int,j:int) -> float:
    if i<0 or i>=WIDTH or j<0 or j>=WIDTH: return 0.
    return field.heights[j*WIDTH+i]*.001

func ground(x:float,z:float) -> float:
    if field.is_empty(): return 0.
    var u := x*.5+HALF
    var v := z*.5+HALF
    var i := floori(u)
    var j := floori(v)
    u-=i
    v-=j
    var b := height(i+1,j)
    var c := height(i,j+1)
    # Interpolate the same two triangles as the physics mesh.
    if u+v<=1: return height(i,j)*(1-u-v)+b*u+c*v
    return height(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u)

func patch(left:int,top:int) -> ArrayMesh:
    var vertices := PackedVector3Array()
    var normals := PackedVector3Array()
    var colors := PackedColorArray()
    var indices := PackedInt32Array()
    # Extend only the outer, unplayable border to the horizon.
    const STRIDE = HALF+2
    for z in STRIDE:
        for x in STRIDE:
            var i := left+x-int(left==0)
            var j := top+z-int(top==0)
            var h := height(i,j)
            var dx := (height(i+1,j)-height(i-1,j))*.25
            var dz := (height(i,j+1)-height(i,j-1))*.25
            var bank := absf((i-HALF)*2-field.channel[clampi(j,0,WIDTH-1)])
            var px := (i-HALF)*2
            var pz := (j-HALF)*2
            vertices.append(Vector3(px if absi(px)<=48 else signi(px)*190,h,pz if absi(pz)<=48 else signi(pz)*190))
            normals.append(Vector3(-dx,1,-dz).normalized())
            colors.append(Color(1-smoothstep(1.,3.5,bank),clampf(.4+h*.15,0,1),minf(1,Vector2(dx,dz).length()*2)))
            if x<STRIDE-1 and z<STRIDE-1:
                var a := z*STRIDE+x
                var c := a+STRIDE
                indices.append_array(PackedInt32Array([a,a+1,c,a+1,c+1,c]))
    var arrays := []
    arrays.resize(Mesh.ARRAY_MAX)
    arrays[Mesh.ARRAY_VERTEX]=vertices
    arrays[Mesh.ARRAY_NORMAL]=normals
    arrays[Mesh.ARRAY_COLOR]=colors
    arrays[Mesh.ARRAY_INDEX]=indices
    var mesh := ArrayMesh.new()
    mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
    return mesh
