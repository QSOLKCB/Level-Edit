"""Exercise exported FPS projects with the same engine as campaign.py."""
import base64
from collections import Counter
from statistics import median
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import wave
import zipfile

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'sdk/python'))
from leveledit import Client

client = Client()
cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'world']
build = root/'build'
render = '--render' in sys.argv
surveys = {}
sounds = {}


def run(folder, script, marker, flags, timeout=35):
    filename = script+'.gd'
    shutil.copyfile(root/'tests/engines'/filename, folder/filename)
    cmd = [os.getenv('GODOT','godot'), *flags, '--script',filename]
    try:
        result = subprocess.run(cmd,cwd=folder,capture_output=True,text=True,timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        print(folder.name,exc.stdout,exc.stderr)
        raise
    print(folder.name,result.stdout,result.stderr)
    assert result.returncode==0 and marker in result.stdout and 'ERROR:' not in result.stderr
    if script in ('feedback','traverse'):
        assert 'ObjectDB instances leaked' not in result.stderr


def feedback(folder, mode):
    flags = ['--audio-driver','Dummy'] if render else ['--headless']
    run(folder,'feedback','FIELD PASS',flags,60)
    # Verify the actual PCM streams independently of any listening device.
    for i,(name,length) in enumerate([('relay',7200),('empty',2160),('incoming',6000)]):
        path = folder/f'cue{i}.wav'
        with wave.open(str(path)) as f:
            assert f.getparams()[:4] == (1,2,24000,length)
            pcm = struct.unpack(f'<{length}h',f.readframes(length))
        assert pcm[0] == pcm[-1] == 0 and 4000 < max(map(abs,pcm)) <= 6200
        assert abs(sum(pcm)/length) < 32
        assert sounds.setdefault(name,pcm)==pcm
        if render:
            shutil.copyfile(path,build/f'field-{name}.wav')
    assert len(set(sounds.values()))==3
    if render:
        shutil.copyfile(folder/'field.png',build/f'field-{mode}.png')


def measure(folder, mode):
    shutil.copyfile(root/'tests/engines/borders.gd',folder/'borders.gd')
    run(folder,'survey','SURVEY PASS Headwater',['--audio-driver','Dummy','--disable-vsync'],120)
    for site in ['Ridge','Headwater']:
        prefix = mode+'-'+site
        for z in [24,4,-12]:
            shutil.copyfile(folder/f'{site}-{z}.png',build/f'{prefix}-{z}.png')
        rows = json.loads((folder/(site+'.json')).read_text())
        assert len(rows)==16 and all(len(row['targets'])==5 for row in rows)
        poses = [row['pose'] for row in rows]
        assert surveys.setdefault('path',poses)==poses
        assert all(rows[0]['targets'][key]=='clear' for key in ['cache','relay','exit'])
        draws = [v for row in rows for v in row['draws']]
        times = sorted(v/1000 for row in rows for v in row['frame_us'])
        visible = Counter(v for row in rows for v in row['targets'].values())
        seams = [row['changed_pixels'] for row in rows if 'changed_pixels' in row]
        assert len(times)==len(draws)==48 and min(times)>0 and min(draws)>0
        if mode=='watershed':
            assert seams==[0,0,0], (prefix,seams)
        print('Terrain',prefix,dict(visible),'changed pixels',seams,'median draws',median(draws),
              'p50/p95 ms',round(median(times),2),round(times[45],2))
        surveys[prefix] = rows


with tempfile.TemporaryDirectory() as tmp:
    parent = Path(tmp)
    if render:
        build.mkdir(exist_ok=True)
    for name, seed, mode in [('rainline',21021,'classic'), ('rainline',21021,'watershed'),
                             ('current',0,'classic'), ('tide',4294967295,'classic')]:
        wet = mode=='watershed'
        options = ['--terrain',mode] if wet else []
        path = root/'examples'/f'{name}.world.json'
        world = json.loads(path.read_bytes())
        payload = subprocess.check_output([*cli, path, '--format','rainline','--seed',str(seed),*options,'--asset'])
        if name=='rainline' and (root/'build/Level-Edit-AI-Kit.zip').exists():
            kit=parent/'kit'
            if not kit.exists():
                with zipfile.ZipFile(root/'build/Level-Edit-AI-Kit.zip') as z:
                    z.extractall(kit)
            assert subprocess.check_output([cli[0],kit/'cli/level-edit.cjs','world',
                kit/'examples/rainline.world.json','--format','rainline',*options,'--asset'],cwd=kit)==payload
        file = client.rainline(world,seed,terrain=mode) if wet else client.rainline(world,seed)
        assert file['target'] == 'godot-rainline' and base64.b64decode(file['content']) == payload
        archive = parent/(name+mode+'.zip')
        archive.write_bytes(payload)
        folder = parent/(name+mode)
        with zipfile.ZipFile(archive) as z:
            assert z.testzip() is None
            assert set(z.namelist()) == {'armoury.gd','rack.gd','field.gd','range.gd','layout.gd','project.godot','world.json','main.tscn','PLAY.txt'}
            assert json.loads(z.read('world.json')) == world
            z.extractall(folder)
        scene = (folder/'main.tscn').read_text()
        packet = json.loads(base64.b64decode(scene.split('packet = "')[1].split('"')[0]))
        assert packet['seed']==seed
        assert [len(s['roles']) for s in packet['levels']] == [
            len(level.get('layout',{}).get('units',[])) for level in world['levels']]
        assert packet['terrain']==mode
        if not wet:
            flags = ['--audio-driver','Dummy'] if render and name=='rainline' else ['--headless']
            run(folder,'rainline','RAINLINE PASS',flags)
        if name!='rainline':
            continue
        preview = client.rainline(world,seed,terrain=mode,preview=True)
        assert preview['base']==packet['base'] and preview['terrain']==mode
        for site, level in zip(preview['sites'],packet['levels'],strict=True):
            assert site['name']==level['name']
            if wet:
                assert site == dict(level['field'],id=site['id'],name=site['name'])
            else:
                assert 'field' not in level and site['heights']==[]
        feedback(folder,mode)
        run(folder,'traverse','TRAVERSAL PASS',['--headless','--fixed-fps','60'])
        if render:
            if not wet:
                for shot in ('landing','shelter','armoury','focus'):
                    shutil.copyfile(folder/(shot+'.png'),build/('rainline-'+shot+'.png'))
            shutil.copyfile(archive,build/('Rainline-Watershed-21021.zip' if wet else 'Rainline-21021.zip'))
            measure(folder,mode)
    if render:
        (build/'rainline-survey.json').write_text(json.dumps(surveys,indent=2)+'\n')
