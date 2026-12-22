"""Check the CLI ZIP, embedded project, reference replays and Godot controls."""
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
js = shutil.which('bun') or 'node'
engine = os.environ.get('GODOT', 'godot')
cli = [js, root/'cli/level-edit.cjs', 'world']
with tempfile.TemporaryDirectory() as tmp:
    parent = Path(tmp)
    subprocess.run([js, root/'tests/campaign.cjs', tmp], check=True)
    for name in ('current', 'tide', 'ember'):
        folder = parent/name
        project = parent/(name+'.zip')
        with zipfile.ZipFile(project) as z:
            assert set(z.namelist()) == {'project.godot', 'main.tscn', 'rules.gd',
                                         'view.gd', 'world.json', 'journey.json', 'PLAY.txt'}
            assert z.testzip() is None
            z.extractall(folder)
        scene = (folder/'main.tscn').read_text()
        data = json.loads(base64.b64decode(scene.split('packet = "')[1].split('"')[0]))
        assert data['journey'] == json.loads((folder/'journey.json').read_bytes())
        cmd = [*cli, folder/'world.json', '--journey', folder/'journey.json', '--format', 'godot', '--asset']
        assert subprocess.check_output(cmd) == project.read_bytes()
        shutil.copyfile(parent/(name+'.json'), folder/'reference.json')
        if name == 'ember':
            shutil.copyfile(parent/'agents.json', folder/'agents.json')
        shutil.copyfile(root/'tests/engines/campaign.gd', folder/'verify.gd')
        flags = ['--audio-driver', 'Dummy'] if '--render' in sys.argv else ['--headless']
        try:
            run = subprocess.run([engine, *flags, '--script', 'verify.gd'], cwd=folder,
                                 capture_output=True, text=True, timeout=60)
        except subprocess.TimeoutExpired as exc:
            print(name, exc.stdout, exc.stderr)
            raise
        print(run.stdout, run.stderr)
        assert run.returncode == 0 and 'CAMPAIGN PASS' in run.stdout
        assert 'ERROR:' not in run.stderr
        if '--render' in sys.argv and name == 'current':
            (root/'build').mkdir(exist_ok=True)
            for shot in ('dock', 'links', 'mill'):
                shutil.copyfile(folder/(shot+'.png'), root/'build'/('godot-'+shot+'.png'))
        if name == 'current':
            saved = subprocess.check_output([*cli, folder/'world.json', '--journey', folder/'test-save.json', '--raw'])
            assert json.loads(saved)['combat']['ammo'][0] == {'mag': 6, 'reserve': 10}
