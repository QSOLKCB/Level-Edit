"""Build the handoff from trusted sources with standard Python."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--relay',type=Path,help='Include a trusted PhaseOne-Relay-Lab.html build and launch it locally')
parser.add_argument('--samples',action='store_true',help='Add a Godot starter project, Three.js module and GLB for Cinder')
args=parser.parse_args()
relay=args.relay
root=Path(__file__).resolve().parents[1]
subprocess.run([sys.executable,root/'tools/build.py'],check=True)
items=['build/Level-Edit.html','AGENTS.md','LICENSE','src/engine.js','src/architect.js','src/translator.js','src/playtester.js','src/director.js','src/combat.js','src/debrief.js','src/pathfinder.js','src/proving.js','examples/cinder.combat.json','examples/cinder.director.json','examples/bypass.run.json','examples/annex.patch.json','tools/check.cjs',
       'examples/cinder.plan.json','examples/lock.plan.json','examples/bypass.plan.json']
items+=['API.md','level-edit','cli/level-edit.cjs','src/api.js','src/contracts.js',
        'schemas/request.json','schemas/response.json','examples/requests.jsonl']
items+=['SDK.md','sdk/javascript/index.js','sdk/javascript/index.mjs','sdk/javascript/example.mjs',
        'sdk/python/leveledit/__init__.py','sdk/python/example.py','build/LevelEditSDK.js']
items+=['examples/current.world.json','examples/current.journey.json','WORLD.md','src/world.js','examples/tide.world.json','examples/tide.journey.json']
items+=['examples/rainline.world.json','src/rainline-data.js','RAINLINE.md']
items+=['EXPORT.md','CAMPAIGN.md','src/campaign-rules.js','src/campaign-view.js','src/campaign.js','src/geometry.js','src/exporter.js']
items+=['DESIGN.md','examples/ember.brief.json','examples/ember.expedition.json','src/design.js']
items+=['BRIDGE.md','cli/mcp.cjs','cli/http.cjs','examples/bridge.py']
items+=['EVOLUTION.md','src/evolution.js']
items+=['FACTORY.md','schemas/factory.json','examples/factory.json','src/generator.js','src/factory.js',
        'src/factory-worker.js','cli/worker.cjs','cli/factory.cjs']
samples={}
if args.samples:
    runner=shutil.which('bun') or 'node'
    samples['Godot/project.godot']=(root/'examples/project.godot').read_bytes()
    for target,name in [('godot','Godot/cinder.tscn'),('three','examples/cinder.mjs'),('glb','examples/cinder.glb')]:
        samples[name]=subprocess.check_output([runner,root/'cli/level-edit.cjs','export',
            root/'examples/cinder.plan.json','--format',target,'--asset'])
out=root/'build'/('Level-Edit-Exporter.zip' if args.samples else 'Level-Edit-PhaseOne.zip' if relay else 'Level-Edit-AI-Kit.zip')
if relay:
    items.append('README.md')
    items.append('ROADMAP.md')
    items.append('PhaseOne-Relay-Lab.html')
with zipfile.ZipFile(out,'w') as z:
    sums=[]
    def add(name,data):
        entry=zipfile.ZipInfo(name)
        entry.create_system=3
        entry.external_attr=(0o100755 if name=='level-edit' else 0o100644)<<16
        z.writestr(entry,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    for item in items:
        name=item.removeprefix('build/')
        data=(relay if name=='PhaseOne-Relay-Lab.html' else root/item).read_bytes()
        # Reuse the SDK's data copy. Both standalone browser builds stay intact.
        if name=='src/rainline-data.js':
            data=b"module.exports=require('../LevelEditSDK.js');\n"
        if relay and name=='Level-Edit.html':
            remote=b'https://qsolkcb.github.io/PhaseOne/relay.html'
            if data.count(remote)!=1:
                raise ValueError('Expected one PhaseOne launch target')
            data=data.replace(remote,b'./PhaseOne-Relay-Lab.html')
            data=data.replace(b'Opening Pages',b'Opening the bundled local player')
        sums.append(hashlib.sha256(data).hexdigest()+'  '+name+'\n')
        add(name,data)
    for name,data in samples.items():
        sums.append(hashlib.sha256(data).hexdigest()+'  '+name+'\n')
        add(name,data)
    add('SHA256SUMS',''.join(sums).encode())
if out.stat().st_size>=1000000:
    raise SystemExit('Agent ZIP must be under 1 MB')
print(out.name,out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
