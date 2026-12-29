"""Inspect the imported GLB with Blender's actual glTF importer."""
import json
from pathlib import Path

import bpy
from mathutils import Vector

proof = json.loads(Path('proof.json').read_text())
data = Path('level.glb').read_bytes()
doc = json.loads(data[20:20+int.from_bytes(data[12:16], 'little')])
assert doc['scenes'][doc['scene']]['extras']['levelEdit'] == proof
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('level.glb').resolve()))
cam = bpy.data.objects['Spawn']
x, z, heading = proof['spawn']
expected = Vector((x/1000, -z/1000, 1.55))
assert (cam.location - expected).length < 1e-5, ('spawn', expected, cam.location)
forward = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
assert (forward - Vector(dict(N=(0,1,0), E=(1,0,0), S=(0,-1,0), W=(-1,0,0))[heading])).length < 1e-5
bounds, locks = [], {}
nodes = [n for n in doc['nodes'] if 'mesh' in n]
assert len(nodes) == sum(p.type == 'MESH' for p in bpy.data.objects)
for node in nodes:
    part = bpy.data.objects[node['name']]
    assert part.type == 'MESH'
    for key in ('solid', 'requires'):
        assert part[key] == node['extras'][key], (part.name, key, part[key], node['extras'][key])
    # Check the imported world-space bounds, including the floor and non-solid bands.
    points = [part.matrix_world @ Vector(p) for p in part.bound_box]
    x, y, z = node['translation']
    w, h, d = node['scale']
    for axis, (center, size) in enumerate(((x, w), (-z, d), (y, h))):
        coords = [p[axis] for p in points]
        assert abs(min(coords) - (center-size/2)) < 1e-5, (part.name, axis, 'min')
        assert abs(max(coords) - (center+size/2)) < 1e-5, (part.name, axis, 'max')
    if not part['solid']:
        continue
    if max(p.z for p in points) < .1:
        continue
    if part['requires']:
        cell = (int(x//2), int(z//2))
        assert cell not in locks and (w, h, d) == (2, 3, 2), cell
        locks[cell] = part['requires']
    bounds.append((min(p.x for p in points), max(p.x for p in points),
                   min(-p.y for p in points), max(-p.y for p in points), part['requires']))
rows = proof['rows']
need = int('a' in ''.join(rows)) + 2 * int('b' in ''.join(rows))
for mask in range(4):
    for j, row in enumerate(rows):
        for i, tile in enumerate(row):
            required = {'A':1, 'B':2, 'E':need}.get(tile, 0)
            assert locks.get((i, j), 0) == required, (i, j, 'requires', required, locks.get((i, j)))
            expected = tile in '#~' or mask & required != required
            actual = any(x0 < i*2+1 < x1 and z0 < j*2+1 < z1 and (not r or mask & r != r)
                         for x0, x1, z0, z1, r in bounds)
            assert actual == expected, (i, j, mask)
print('BLENDER PASS', bpy.app.version_string, proof['name'], len(nodes), 'transforms',
      len(bounds), 'barriers', len(locks), 'locks, 4 masks')
