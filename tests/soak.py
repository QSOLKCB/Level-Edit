"""Repeat real Rainline combat, walking, saves and restarts in a single Godot process per mode."""
import argparse
from io import BytesIO
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import time
import zipfile

root = Path(__file__).resolve().parents[1]


def soak(mode, laps, headless):
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        source = root/'examples/rainline.world.json'
        payload = subprocess.check_output([root/'level-edit', 'world', source, '--format', 'rainline',
                                           '--terrain', mode, '--seed', '21021', '--asset'])
        with zipfile.ZipFile(BytesIO(payload)) as project:
            project.extractall(folder)
        shutil.copyfile(root/'tests/engines/traverse.gd', folder/'traverse.gd')
        flags = ['--headless','--fixed-fps','60'] if headless else ['--audio-driver','Dummy','--max-fps','60']
        start = time.monotonic()
        result = subprocess.run([os.getenv('GODOT','godot'), *flags, '--script','traverse.gd','--',str(laps)],
                                cwd=folder, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                timeout=60+laps*75)
        print(mode, result.stdout, flush=True)
        assert not result.returncode and 'TRAVERSAL PASS' in result.stdout
        assert 'ERROR:' not in result.stdout and 'ObjectDB instances leaked' not in result.stdout
        assert result.stdout.count('1280 ticks, 128.0 m, stuck 0 HP 100') == laps
        if not headless:
            (root/'build').mkdir(exist_ok=True)
            shutil.copyfile(folder/'finish.png', root/'build'/f'soak-{mode}.png')
        print(mode, laps, 'laps passed in', round(time.monotonic()-start, 2), 'seconds', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--laps', type=int, default=12)
    parser.add_argument('--headless', action='store_true', help='Advance at fixed FPS without rendering')
    parser.add_argument('--mode', choices=['classic','watershed'])
    args = parser.parse_args()
    if args.laps < 1:
        parser.error('Use at least one lap')
    for mode in [args.mode] if args.mode else ('classic','watershed'):
        soak(mode, args.laps, args.headless)
