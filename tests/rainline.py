"""Exercise exported FPS projects with the same engine as campaign.py."""
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'sdk/python'))
from leveledit import Client

client = Client()
cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'world']
with tempfile.TemporaryDirectory() as tmp:
    parent = Path(tmp)
    for name, seed in [('rainline',21021), ('current',0), ('tide',4294967295)]:
        path = root/'examples'/f'{name}.world.json'
        world = json.loads(path.read_bytes())
        payload = subprocess.check_output([*cli, path, '--format','rainline','--seed',str(seed),'--asset'])
        if name=='rainline' and (root/'build/Level-Edit-AI-Kit.zip').exists():
            kit=parent/'kit'
            with zipfile.ZipFile(root/'build/Level-Edit-AI-Kit.zip') as z:
                z.extractall(kit)
            assert subprocess.check_output([cli[0],kit/'cli/level-edit.cjs','world',
                kit/'examples/rainline.world.json','--format','rainline','--asset'],cwd=kit)==payload
        file = client.rainline(world,seed)
        assert file['target'] == 'godot-rainline' and base64.b64decode(file['content']) == payload
        archive = parent/(name+'.zip')
        archive.write_bytes(payload)
        folder = parent/name
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            assert set(z.namelist()) == {'armoury.gd','rack.gd','range.gd','layout.gd','project.godot','world.json','main.tscn','PLAY.txt'}
            assert json.loads(z.read('world.json')) == world
            z.extractall(folder)
        scene = (folder/'main.tscn').read_text()
        packet = json.loads(base64.b64decode(scene.split('packet = "')[1].split('"')[0]))
        assert packet['seed']==seed
        assert [len(s['roles']) for s in packet['levels']] == [
            len(level.get('layout',{}).get('units',[])) for level in world['levels']]
        shutil.copyfile(root/'tests/engines/rainline.gd',folder/'verify.gd')
        render = '--render' in sys.argv and name=='rainline'
        flags = ['--audio-driver','Dummy'] if render else ['--headless']
        cmd = [os.getenv('GODOT','godot'), *flags, '--script','verify.gd']
        try:
            result = subprocess.run(cmd,cwd=folder,capture_output=True,text=True,timeout=35)
        except subprocess.TimeoutExpired as exc:
            print(name,exc.stdout,exc.stderr)
            raise
        print(name,result.stdout,result.stderr)
        assert result.returncode==0 and 'RAINLINE PASS' in result.stdout and 'ERROR:' not in result.stderr
        if render:
            (root/'build').mkdir(exist_ok=True)
            for shot in ('landing','shelter','armoury','focus'):
                shutil.copyfile(folder/(shot+'.png'),root/'build'/('rainline-'+shot+'.png'))
            shutil.copyfile(archive,root/'build/Rainline-21021.zip')
