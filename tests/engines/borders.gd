# Inspect the rendered surfaces, independent of the field generator. Compare
# each shared edge in order so a missing vertex or reversed edge fails too.
extends RefCounted

const STRIDE = 26
const CHANNELS = [Mesh.ARRAY_VERTEX,Mesh.ARRAY_NORMAL,Mesh.ARRAY_COLOR]

static func mismatch(a,b,horizontal):
    for i in STRIDE:
        var k := i if horizontal else i*STRIDE
        var l := k+(STRIDE-1)*(STRIDE if horizontal else 1)
        for key in CHANNELS:
            if a[key][l]!=b[key][k]: return [i,key]
    return []

static func check(patches):
    var rows := []
    for item in patches:
        var data=item.mesh.surface_get_arrays(0)
        assert(data[Mesh.ARRAY_VERTEX].size()==STRIDE*STRIDE)
        rows.append(data)
    for pair in [[0,1,false],[2,3,false],[0,2,true],[1,3,true]]:
        var error=mismatch(rows[pair[0]],rows[pair[1]],pair[2])
        assert(error.is_empty(),"Border %s first mismatch %s"%[pair,error])
    for key in CHANNELS:
        var altered=rows[1].duplicate(true)
        altered[key][STRIDE*7][1]+=.125
        assert(mismatch(rows[0],altered,false)==[7,key])

    # Render a single, welded surface as a visual control for the four patches.
    var joined := []
    joined.resize(Mesh.ARRAY_MAX)
    var ids := {}
    var indices := PackedInt32Array()
    for key in CHANNELS: joined[key]=rows[0][key].slice(0,0)
    for data in rows:
        for i in data[Mesh.ARRAY_INDEX]:
            var vertex=data[Mesh.ARRAY_VERTEX][i]
            if not ids.has(vertex):
                ids[vertex]=ids.size()
                for key in CHANNELS: joined[key].append(data[key][i])
            indices.append(ids[vertex])
    assert(ids.size()==51*51)
    joined[Mesh.ARRAY_INDEX]=indices
    var mesh := ArrayMesh.new()
    mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,joined)
    var control := MeshInstance3D.new()
    control.mesh=mesh
    control.material_override=patches[0].material_override
    control.hide()
    return control
