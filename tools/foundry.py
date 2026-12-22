"""Import the published Foundry GLBs and WMF-003A indexed panels offline.

Run python3 tools/foundry.py ../WEAPON-MODEL-FOUNDRY, then tools/rainline.py.
Input revision 4b53549ec576ed1c095efe66a33c7982f807aa0e. No source is executed.
"""
import base64
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
import zlib

ROOT = Path(__file__).resolve().parents[1]
PINS = {
    "index.html": "8bd2d39b5bb850779554ca20f65bf23044aff8f32c5a8db470c0187bb9da7783",
    "art/skins.json": "57a9b0e33a22a6ea88b7745bc596de9b9203b39b364828513bee3b6aa8b818a8",
    "app.js": "289fd80891533927f47ece7d892a2924641135d402e0a60c647e592215a49ba0",
}

def source(folder, name):
    raw = (folder / name).read_bytes()
    if hashlib.sha256(raw).hexdigest() != PINS[name]:
        raise ValueError(f"Unexpected Foundry revision for {name}")
    return raw.decode()

def catalogue(script):
    # Read the two pinned object literals as data. Expand the shared colours.
    shared, models = re.findall(r"const (?:shared|catalogue)=(\{.*?\n\});", script, re.S)
    data = models.replace("...shared", shared[1:-1]).replace("'", '"')
    data = re.sub(r'(\w+):', r'"\1":', data)
    return json.loads(re.sub(r'(?<!\d)\.(\d)', r'0.\1', data))

def compile_model(model, blob, stream):
    size = struct.unpack_from("<I", blob, 12)[0]
    doc = json.loads(blob[20:20+size])

    def read(index):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        offset = 28 + size + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        fmt = {5126:"<fff", 5123:"<H", 5125:"<I", 5121:"<B"}[acc["componentType"]]
        end = offset + acc["count"] * struct.calcsize(fmt)
        return list(struct.iter_unpack(fmt, blob[offset:end]))

    model["materials"] = []
    for mat in doc["materials"]:
        pbr = mat["pbrMetallicRoughness"]
        model["materials"].append([mat["name"], *pbr.get("baseColorFactor", [1]*4)[:3],
                                   pbr["roughnessFactor"], pbr["metallicFactor"]])
    parts = {}
    count = 0
    bounds = []
    for node in doc["nodes"]:
        surfaces = parts[node["name"]] = []
        for p in doc["meshes"][node["mesh"]]["primitives"]:
            coords = read(p["attributes"]["POSITION"])
            bounds.extend(v[2] for v in coords)
            # Weld coincident corners. Rebuild flat normals per face in Godot.
            table = {}
            indices = []
            for i, in read(p["indices"]):
                key = tuple(round(x * 50000) for x in coords[i])
                indices.append(table.setdefault(key, len(table)))
            count += len(indices)//3
            surfaces.append([p["material"], len(stream), len(table), len(indices)])
            for xyz in table:
                stream.extend(struct.pack("<hhh", *xyz))
            # Delta indices exploit the locality of Blender's triangle order.
            prev = 0
            for i in indices:
                delta = i - prev
                if -127 <= delta <= 127:
                    stream.extend(struct.pack("<b", delta))
                else:
                    stream.extend(struct.pack("<BH", 128, i))
                prev = i
    model.update(parts=parts, low=min(bounds), span=max(bounds)-min(bounds))
    return count

def build(folder):
    models = catalogue(source(folder, "app.js"))
    skins = json.loads(source(folder, "art/skins.json"))["skins"]
    glbs = dict(re.findall(r"([A-Za-z]{3,14}):Uint8Array.from\(atob\('([^']+)'", source(folder, "index.html")))
    stream = bytearray()
    triangles = sum(compile_model(spec, base64.b64decode(glbs[name]), stream)
                    for name, spec in models.items())
    header = json.dumps(dict(models=models, skins={s['name']:s for s in skins}),
                        separators=(',', ':')).encode()
    return struct.pack('<I', len(header)) + header + stream, triangles

if __name__ == "__main__":
    payload, total = build(Path(sys.argv[1]))
    print(total, "triangles", len(payload), "bytes")
    target = ROOT / "rainline/foundry.bin"
    if "--check" in sys.argv:
        if zlib.decompress(target.read_bytes()) != payload:
            raise ValueError("Stale Foundry data")
    else:
        target.write_bytes(zlib.compress(payload, 9))
