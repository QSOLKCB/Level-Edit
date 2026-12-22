"""Optional integration tests using installed engines, outside the normal offline suite."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

here = Path(__file__).resolve().parent
root = here.parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--three', type=Path, help='Local three.module.min.js')
parser.add_argument('--godot', action='store_true')
parser.add_argument('--blender', action='store_true')
args = parser.parse_args()
if not any(vars(args).values()):
    parser.error('Select at least one engine.')
runtime = shutil.which('bun') or 'node'
cli = [runtime, root/'cli/level-edit.cjs', 'export', '-']


def verify(cmd, marker):
    result = subprocess.run(cmd, cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60, text=True)
    if result.returncode or marker not in result.stdout or 'ERROR:' in result.stdout:
        raise RuntimeError(result.stdout)
    print(next(line for line in result.stdout.splitlines() if marker in line))


with tempfile.TemporaryDirectory() as directory:
    folder = Path(directory)
    (folder/'project.godot').write_text('config_version=5\n')
    shutil.copyfile(here/'verify.gd', folder/'verify.gd')
    examples = [(root/'examples'/f'{name}.plan.json').read_bytes() for name in ('cinder', 'lock')]
    for rows in [['########', '#SaA.E~#', '########'], ['#####','#.S.#','##.##','##E##','#####'],
                 ['#######','#E.BbS#','#######']]:
        examples.append(json.dumps(dict(format='le/1',name='Lane',rows=rows)).encode())
    for data in examples:
        (folder/'proof.json').write_bytes(subprocess.check_output([*cli, '--raw'], input=data))

        def emit(target, ext):
            (folder/f'level.{ext}').write_bytes(subprocess.check_output([*cli, '--format', target, '--asset'], input=data))

        if args.godot:
            emit('godot', 'tscn')
            verify([shutil.which('godot4') or 'godot', '--headless', '--path', folder, '--script', 'verify.gd'], 'GODOT PASS')
        if args.three:
            emit('three', 'mjs')
            verify([runtime, here/'three.mjs', args.three.resolve()], 'THREE PASS')
        if args.blender:
            emit('glb', 'glb')
            verify(['blender', '-b', '--factory-startup', '--python-exit-code', '1', '--python', here/'blender_check.py'], 'BLENDER PASS')
