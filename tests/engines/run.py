"""Compare local engines with the editor. Only selected adapters are required."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from compare import check_proof, compare, compare_rows, Divergence

here = Path(__file__).resolve().parent
root = here.parents[1]
runtime = shutil.which('bun') or 'node'
cli = [runtime, root/'cli/level-edit.cjs']


def fixtures():
    for name in ('cinder', 'lock'):
        yield json.loads((root/'examples'/f'{name}.plan.json').read_bytes())
    for name, rows in [
        ('East', ['########', '#SaA.E~#', '########']),
        ('South', ['#####', '#.S.#', '##.##', '##E##', '#####']),
        ('West', ['#######', '#E.BbS#', '#######'])
    ]:
        yield dict(format='le/1', name=name, rows=rows)


def verify(folder, cmd, marker, tilemap, frames):
    trace = folder/'trace.json'
    trace.unlink(missing_ok=True)
    imported = folder/'lab.json'
    imported.unlink(missing_ok=True)
    target = marker + ' / ' + tilemap['name']
    result = subprocess.run(cmd, cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60, text=True)
    failed = result.returncode or marker+' PASS' not in result.stdout or 'ERROR:' in result.stdout
    if marker == 'LAB' and (not failed or imported.exists()):
        observed = json.loads(imported.read_bytes())
        compare_rows(target, tilemap['rows'], observed['rows'])
        assert observed == tilemap, f'{target} annotations or survey changed'
    if frames and (not failed or trace.exists()):
        compare(target, frames, json.loads(trace.read_bytes()), partial=failed)
    if failed:
        raise RuntimeError(target + '\n' + result.stdout)
    print(next(line for line in result.stdout.splitlines() if marker+' PASS' in line))


def controls(file, run):
    # Corrupt only the disposable scene. Exercise the engine, including its reset
    # and relay code, and insist on the first bad step even if later moves fail.
    original = file.read_text()
    try:
        for old, new, expected in [
            ('cell = Vector2i(14, 16)', 'cell = Vector2i(15, 16)', (0, 'cell', [14, 16], [15, 16])),
            ('mask |= 2', 'mask |= 0', (24, 'mask', 2, 0))
        ]:
            assert original.count(old) == 1
            file.write_text(original.replace(old, new))
            try:
                run()
            except Divergence as error:
                if (error.step, error.field, error.expected, error.actual) != expected:
                    raise
                print('Expected divergence ·', error)
            else:
                raise AssertionError('Missed deliberate change to '+old)
    finally:
        file.write_text(original)


def check(folder, source, args):
    data = json.dumps(source).encode()

    def request(op, *flags):
        return subprocess.check_output([*cli, op, '-', *flags], input=data)

    tilemap = json.loads(request('compile', '--raw'))
    route = json.loads(request('validate', '--raw'))['route']
    proof = request('export', '--raw')
    frames = check_proof(tilemap, route, json.loads(proof))
    (folder/'proof.json').write_bytes(proof)
    print('GRID PASS', tilemap['name'], len(route), 'steps',
          [(i, f['event'], f['mask']) for i, f in enumerate(frames) if f['event'] != '.'])

    def emit(target, ext):
        path = folder/f'level.{ext}'
        path.write_bytes(request('export', '--format', target, '--asset'))
        return path

    if args.godot:
        scene = emit('godot', 'tscn')
        engine = os.environ.get('GODOT') or shutil.which('godot4') or 'godot'

        def run():
            verify(folder, [engine, '--headless', '--path', folder, '--script', 'verify.gd'],
                   'GODOT', tilemap, frames)

        if source['name'] == 'Cinder Exchange':
            controls(scene, run)
        run()
    if args.three:
        emit('three', 'mjs')
        verify(folder, [runtime, here/'three.mjs', args.three.resolve()], 'THREE', tilemap, frames)
    if args.blender:
        emit('glb', 'glb')
        verify(folder, ['blender', '-b', '--factory-startup', '--python-exit-code', '1',
                        '--python', here/'blender_check.py'], 'BLENDER', tilemap, None)
    if args.lab:
        for doc in ([source, tilemap] if source['format'] == 'plan/1' else [tilemap]):
            (folder/'source.json').write_text(json.dumps(doc))
            verify(folder, [runtime, here/'lab.mjs', args.lab.resolve()], 'LAB', tilemap, frames)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--three', type=Path, help='Local three.module.min.js')
    parser.add_argument('--godot', action='store_true', help='Use GODOT or godot4/godot on PATH')
    parser.add_argument('--blender', action='store_true')
    parser.add_argument('--lab', type=Path, help='Read the simulation from a local 3DLab checkout')
    parser.add_argument('--phaseone', type=Path, help='Run the pinned Relay Lab via the offline pair (Playwright)')
    args = parser.parse_args()
    if not any(vars(args).values()):
        parser.error('Select at least one engine.')
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        (folder/'project.godot').write_text('config_version=5\n')
        shutil.copyfile(here/'verify.gd', folder/'verify.gd')
        for fixture in fixtures():
            check(folder, fixture, args)
    if args.phaseone:
        subprocess.run([sys.executable, root/'tests/offline_pair.py', '--relay', args.phaseone], check=True)
