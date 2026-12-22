"""Inspect the imported GLB with Blender's actual glTF importer."""
import json
from pathlib import Path

import bpy
from mathutils import Vector

proof = json.loads(Path('proof.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('level.glb').resolve()))
cam = bpy.data.objects['Spawn']
x, z, heading = proof['spawn']
assert (cam.location - Vector((x/1000, -z/1000, 1.55))).length < 1e-5
forward = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
assert (forward - Vector(dict(N=(0,1,0), E=(1,0,0), S=(0,-1,0), W=(-1,0,0))[heading])).length < 1e-5
bounds = []
for part in bpy.data.objects:
    if part.type != 'MESH' or not part['solid']:
        continue
    points = [part.matrix_world @ Vector(p) for p in part.bound_box]
    if max(p.z for p in points) < .1:
        continue
    bounds.append((min(p.x for p in points), max(p.x for p in points),
                   min(-p.y for p in points), max(-p.y for p in points), part['requires']))
rows = proof['rows']
need = int('a' in ''.join(rows)) + 2 * int('b' in ''.join(rows))
for mask in range(4):
    for j, row in enumerate(rows):
        for i, tile in enumerate(row):
            required = {'A':1, 'B':2, 'E':need}.get(tile, 0)
            expected = tile in '#~' or mask & required != required
            actual = any(x0 < i*2+1 < x1 and z0 < j*2+1 < z1 and (not r or mask & r != r)
                         for x0, x1, z0, z1, r in bounds)
            assert actual == expected, (i, j, mask)
print('BLENDER PASS', bpy.app.version_string, proof['name'], len(bounds), 'barriers')
