"""Offline Foundry comparison. Run against a trusted checkout of e3315bce.
Build one candidate family at a time, never changing the committed library.
"""
import base64
import copy
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile
import zlib

from foundry import compile_model
from rainline import encode

ROOT = Path(__file__).resolve().parents[1]
LEVELS = ['Close', 'World', 'Distant']
REVISION = 'e3315bce5b0077db4ba7c55536117efca69b0ee3'
SDK = ['index.html', *('workbench/'+m+'.mjs' for m in
       'engine sdk blender inspect request errors sheet topology'.split()),
       'examples/src/asset.js', 'examples/profiles.mjs']


def digest(data):
    return hashlib.sha256(data).hexdigest()


def export(folder, dest, models):
    # Run only this reviewed SDK and its embedded module. Isolate it from
    # unrelated checkout files and write GLBs exclusively to scratch space.
    inputs = {name:(folder/name).read_bytes() for name in SDK}
    if digest(b''.join(inputs.values()))!='c9e6dce7fb7aa597c107f622e1503ff6b1b968a69f4da7aed411b7261d261cdd':
        raise ValueError('Use Foundry '+REVISION)
    for name, data in inputs.items():
        (dest/name).parent.mkdir(parents=True, exist_ok=True)
        (dest/name).write_bytes(data)
    (dest/'SHA256SUMS').write_text(digest(inputs['index.html'])+'  index.html\n')
    # Two opposite builds contain every interchangeable part exactly once.
    items = [dict(id=name.lower()+str(i), family=name, levels=LEVELS,
                  parts={k:list(v)[i] for k,v in m['choices'].items()})
             for name, m in models.items() for i in range(2)]
    (dest/'request.json').write_bytes(encode(dict(format='wmf-workbench/1',command='batch',items=items)))
    subprocess.run(['bun','-e',"""
import {run} from './workbench/sdk.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const {result,files}=run(readFileSync('request.json','utf8'));
for(const item of result.items)for(const level of item.levels)
  writeFileSync(item.id+level.detail+'.glb',files.get(level.models[0].path));
"""], cwd=dest,check=True)


def unpack(payload):
    n = 4+struct.unpack_from('<I',payload)[0]
    return json.loads(payload[4:n]),payload[n:]


def parts(model, stream):
    records = [row for rows in model['parts'].values() for row in rows]
    ends = [row[1] for row in records[1:]]+[len(stream)]
    return {row[1]:stream[row[1]:end] for row,end in zip(records,ends)}


def candidate(folder, header, original, family, detail):
    updated = copy.deepcopy(header)
    model = updated['models'][family]
    inputs, pieces = [], {}
    for i in range(2):
        blob = (folder/(family.lower()+str(i)+detail+'.glb')).read_bytes()
        inputs.append(digest(blob))
        sub, stream = {}, bytearray()
        compile_model(sub,blob,stream)
        data = parts(sub,stream)
        materials = sub['materials']
        if i and model['materials']!=materials:
            raise ValueError('Material order changed between variants')
        model['materials'] = materials
        for name, rows in sub['parts'].items():
            surfaces = [(mat,n,k,data[at]) for mat,at,n,k in rows]
            if pieces.setdefault(name,surfaces)!=surfaces:
                raise ValueError('Non-modular part '+name)
    if pieces.keys()!=model['parts'].keys():
        raise ValueError('Part IDs changed for '+family)
    # Keep the pinned lens, UV bounds, material roles and loadout IDs.
    order = list(updated['models'])
    index = order.index(family)
    start = next(iter(model['parts'].values()))[0][1]
    end = (next(iter(updated['models'][order[index+1]]['parts'].values()))[0][1]
           if index+1<len(order) else len(original))
    packed = bytearray(original[:start])
    for name in model['parts']:
        rows = model['parts'][name] = []
        for mat,n,k,data in pieces[name]:
            rows.append([mat,len(packed),n,k])
            packed.extend(data)
    same = original[start:end]==packed[start:] and model['parts']==header['models'][family]['parts']
    delta = len(packed)-end
    packed.extend(original[end:])
    for other in order[index+1:]:
        for rows in updated['models'][other]['parts'].values():
            for row in rows:
                row[1]+=delta
    meta = encode(updated)
    payload = struct.pack('<I',len(meta))+meta+packed
    before = header['models'][family]['materials']
    if [m[0] for m in before]!=[m[0] for m in materials]:
        raise ValueError('Material IDs changed')
    return payload,dict(glbSHA256=inputs, sameGeometry=same,
        changedMaterials=[m[0] for m,n in zip(before,materials) if m!=n],
        triangles=sum(r[3]//3 for rows in model['parts'].values() for r in rows))


def measure(folder, bundle, packed):
    prefix, source = bundle.split('const RainlineData=',1)
    obj, end = json.JSONDecoder().raw_decode(source)
    obj.update(foundry=base64.b64encode(packed).decode(),foundrySize=len(zlib.decompress(packed)))
    (folder/'src/rainline-data.js').write_text(prefix+'const RainlineData='+encode(obj).decode()+source[end:])
    result = subprocess.check_output([sys.executable,'tools/pack.py','--samples'],cwd=folder)
    project = subprocess.check_output(['bun','cli/level-edit.cjs','world','examples/rainline.world.json',
                                       '--format','rainline','--asset'],cwd=folder)
    return dict(library=len(packed),project=len(project),exporter=int(result.split()[1])), project


def main(foundry):
    raw = (ROOT/'rainline/foundry.bin').read_bytes()
    payload = zlib.decompress(raw)
    header, stream = unpack(payload)
    models = header['models']
    report = dict(revision=REVISION, workshopSHA256=digest((foundry/'index.html').read_bytes()),
                  pinnedRevision='4b53549ec576ed1c095efe66a33c7982f807aa0e', pinnedSHA256=digest(raw),
                  zlib=zlib.ZLIB_RUNTIME_VERSION, families={})
    out = ROOT/'build'
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        for name in ['tools','cli','src','examples','schemas','sdk']:
            shutil.copytree(ROOT/name,folder/name)
        for path in [ROOT/'level-edit',ROOT/'index.html',ROOT/'LICENSE',*ROOT.glob('*.md')]:
            shutil.copyfile(path, folder/path.name)
        export(foundry,folder/'workshop',models)
        bundle = (folder/'src/rainline-data.js').read_text()
        report['control'], project = measure(folder,bundle,raw)
        scene = folder/'play'
        with zipfile.ZipFile(io.BytesIO(project)) as z:
            z.extractall(scene)
        shutil.copyfile(ROOT/'tools/field_views.gd',scene/'views.gd')
        for family in ['Swift','Tern',*(m for m in models if m not in ('Swift','Tern'))]:
            variants = report['families'][family] = {}
            for level in LEVELS:
                data, row = candidate(folder/'workshop',header,stream,family,level)
                sizes,_ = measure(folder,bundle,zlib.compress(data,9))
                row.update(sizes)
                variants[level] = row
                (scene/(family+level+'.bin')).write_bytes(data)
                print(family,level,row['triangles'],row['sameGeometry'],row['exporter'],flush=True)
        result = subprocess.run([os.getenv('GODOT','godot'),'--audio-driver','Dummy','--script','views.gd'],
                                cwd=scene,check=True,timeout=240,stderr=subprocess.PIPE,text=True)
        if 'ERROR:' in result.stderr:
            raise RuntimeError(result.stderr)
        views = json.loads((scene/'views.json').read_bytes())
        for family, variants in report['families'].items():
            variants['Pinned'] = dict(triangles=sum(r[3]//3 for rows in models[family]['parts'].values() for r in rows))
            for key,row in variants.items():
                row['views'] = views[family][key]
        for path in scene.glob('*.png'):
            shutil.copyfile(path,out/path.name)
    (out/'field-kit.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    main(Path(sys.argv[1]))
