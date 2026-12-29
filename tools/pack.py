"""Build an offline player pair or a self-contained agent kit from trusted sources."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
build = root/'build'
LIMIT = 1_000_000

# Preserve the agent kit's member order, including the standalone SDK and CLI.
KIT = (
    'build/Level-Edit.html', 'AGENTS.md', 'LICENSE', 'src/engine.js', 'src/architect.js',
    'src/translator.js', 'src/playtester.js', 'src/director.js', 'src/combat.js',
    'src/debrief.js', 'src/pathfinder.js', 'src/proving.js', 'examples/cinder.combat.json',
    'examples/cinder.director.json', 'examples/bypass.run.json', 'examples/annex.patch.json',
    'tools/check.cjs', 'examples/cinder.plan.json', 'examples/lock.plan.json',
    'examples/bypass.plan.json', 'API.md', 'level-edit', 'cli/level-edit.cjs', 'src/api.js',
    'src/contracts.js', 'schemas/request.json', 'schemas/response.json', 'examples/requests.jsonl',
    'SDK.md', 'sdk/javascript/index.js', 'sdk/javascript/index.mjs', 'sdk/javascript/example.mjs',
    'sdk/python/leveledit/__init__.py', 'sdk/python/example.py', 'build/LevelEditSDK.js',
    'examples/current.world.json', 'examples/current.journey.json', 'WORLD.md', 'src/world.js',
    'examples/tide.world.json', 'examples/tide.journey.json', 'examples/rainline.world.json',
    'src/rainline-data.js', 'RAINLINE.md', 'EXPORT.md', 'CAMPAIGN.md', 'src/campaign-rules.js',
    'src/campaign-view.js', 'src/terrain.js', 'src/campaign.js', 'src/geometry.js', 'src/exporter.js', 'DESIGN.md',
    'examples/ember.brief.json', 'examples/ember.expedition.json', 'src/design.js', 'BRIDGE.md',
    'cli/mcp.cjs', 'cli/http.cjs', 'examples/bridge.py', 'EVOLUTION.md', 'src/evolution.js',
    'FACTORY.md', 'schemas/factory.json', 'examples/factory.json', 'src/generator.js',
    'WORKBENCH.md', 'src/workbench.js', 'examples/bypass.review.json', 'examples/ember.review.json',
    'src/factory.js', 'src/factory-worker.js', 'cli/worker.cjs', 'cli/factory.cjs',
)


def agent_kit(samples):
    files = {item.removeprefix('build/'): (root/item).read_bytes() for item in KIT}
    # Reuse the SDK's data copy. Both standalone browser builds stay intact.
    files['src/rainline-data.js'] = b"module.exports=require('../LevelEditSDK.js');\n"
    if samples:
        runner = shutil.which('bun') or 'node'
        files['Godot/project.godot'] = (root/'examples/project.godot').read_bytes()
        for target, name in [('godot', 'Godot/cinder.tscn'), ('three', 'examples/cinder.mjs'),
                             ('glb', 'examples/cinder.glb')]:
            files[name] = subprocess.check_output([runner, root/'cli/level-edit.cjs', 'export',
                root/'examples/cinder.plan.json', '--format', target, '--asset'])
    return files


def offline_pair(relay):
    player = relay.read_bytes()
    if not player.strip():
        raise ValueError(f'Empty PhaseOne player: {relay}')
    editor = (build/'Level-Edit.html').read_bytes()
    remote = b'https://qsolkcb.github.io/PhaseOne/relay.html'
    if editor.count(remote) != 1:
        raise ValueError('Expected one PhaseOne launch target')
    return {
        'Level-Edit.html': editor.replace(remote, b'./PhaseOne-Relay-Lab.html'),
        'PhaseOne-Relay-Lab.html': player,
        'README.txt': (root/'tools/pair/README.txt').read_bytes(),
        'LICENSE': (root/'LICENSE').read_bytes(),
        'NOTICE.txt': (root/'tools/pair/NOTICE.txt').read_bytes(),
    }


def validate(path, files):
    # Include the central directory in the budget. Reading every member checks
    # its CRC as well as the exact contents, including the checksum manifest.
    size = path.stat().st_size
    if size >= LIMIT:
        raise ValueError(f'{path.name} is {size} bytes and must be under {LIMIT} bytes')
    with zipfile.ZipFile(path) as archive:
        if archive.namelist() != list(files):
            raise ValueError(f'Unexpected members in {path.name}')
        for name, data in files.items():
            if archive.read(name) != data:
                raise ValueError(f'Content mismatch in {name}')
    return size, hashlib.sha256(path.read_bytes()).hexdigest()


def publish(out, files):
    # A checksum can also match a truncated licence, notice or launcher.
    for name, data in files.items():
        if not data.strip():
            raise ValueError(f'Empty transfer member: {name}')
    sums = ''.join(f'{hashlib.sha256(data).hexdigest()}  {name}\n' for name, data in files.items())
    members = {**files, 'SHA256SUMS': sums.encode()}
    # Stay on the destination filesystem. Never open the previous ZIP for writing.
    with tempfile.TemporaryDirectory(dir=out.parent, prefix='.pack-') as tmp:
        staged = Path(tmp)/out.name
        with zipfile.ZipFile(staged, 'w') as archive:
            for name, data in members.items():
                entry = zipfile.ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = (0o100755 if name == 'level-edit' else 0o100644) << 16
                archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        size, digest = validate(staged, members)
        staged.replace(out)
    print(out.name, size, digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--relay', type=Path, help='Pair the editor with a trusted PhaseOne-Relay-Lab.html')
    mode.add_argument('--samples', action='store_true', help='Add Godot, Three.js and GLB examples to the agent kit')
    args = parser.parse_args()
    subprocess.run([sys.executable, root/'tools/build.py'], check=True)
    if args.relay:
        publish(build/'Level-Edit-PhaseOne.zip', offline_pair(args.relay))
    else:
        name = 'Level-Edit-Exporter.zip' if args.samples else 'Level-Edit-AI-Kit.zip'
        publish(build/name, agent_kit(args.samples))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, zipfile.BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f'Packaging failed: {error}')
