"""Linux fault injection. Stop real Godot writes and recover in a new process."""
from io import BytesIO
import json
import os
from pathlib import Path
import resource
import shutil
import signal
import subprocess
from tempfile import TemporaryDirectory
import zipfile

root = Path(__file__).resolve().parents[1]
limit = 96


def interrupt():
    # Only the disposable child is limited. No edits or hooks in the exported runtime.
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    resource.setrlimit(resource.RLIMIT_FSIZE, (limit, limit))
    signal.signal(signal.SIGXFSZ, signal.SIG_DFL)


def check(name, args):
    data = subprocess.check_output([root/'level-edit', 'world', *args, '--asset'], cwd=root)
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        with zipfile.ZipFile(BytesIO(data)) as project:
            project.extractall(folder)
        shutil.copyfile(root/'tests/engines/recovery.gd', folder/'recovery.gd')

        def launch(action):
            crash = action == 'interrupt'
            flags = ['--quiet'] if crash else []
            run = subprocess.run([os.getenv('GODOT','godot'), '--headless', *flags, '--script',
                                  'recovery.gd', '--', action], cwd=folder, timeout=20,
                                 capture_output=True, text=True, preexec_fn=interrupt if crash else None,
                                 env={**os.environ, 'XDG_DATA_HOME': tmp})
            if crash:
                assert run.returncode == -signal.SIGXFSZ, run
            else:
                assert not run.returncode and 'SAVE PASS' in run.stdout and 'ERROR:' not in run.stderr, run

        launch('first')
        save = folder/'saved.json'
        temp = folder/'saved.json.tmp'
        original = save.read_bytes()
        assert len(original) > limit and not temp.exists()
        launch('interrupt')
        partial = temp.read_bytes()
        assert len(partial) == limit and save.read_bytes() == original
        launch('recover')
        replacement = save.read_bytes()
        assert replacement != original and replacement.startswith(partial) and not temp.exists()
        if name != 'Black Current':
            assert json.loads(replacement) == dict(json.loads(original), weapon=1)
        launch('verify')
        print(name, 'interrupted at', limit, 'bytes, original recovered, retry survived restart')


if __name__ == '__main__':
    check('Black Current', ['examples/current.world.json', '--journey', 'examples/current.journey.json',
                            '--format', 'godot'])
    for mode in ('classic', 'watershed'):
        check(mode, ['examples/rainline.world.json', '--format', 'rainline', '--terrain', mode])
