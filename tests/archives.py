"""Transfer archive regressions. Build in scratch space, never over a user's kits."""
import base64
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from tools import pack as packer

PAIR = 'Level-Edit-PhaseOne.zip'
PLAYER = 'PhaseOne-Relay-Lab.html'
KIT = 'Level-Edit-AI-Kit.zip'
EXPORTER = 'Level-Edit-Exporter.zip'


def checkout(folder):
    for name in ('tools', 'src', 'examples', 'cli', 'schemas', 'sdk'):
        shutil.copytree(root/name, folder/name, ignore=shutil.ignore_patterns('__pycache__'))
    for path in [root/'index.html', root/'LICENSE', root/'level-edit', *root.glob('*.md')]:
        shutil.copy(path, folder)


def fixture():
    # Match the reference HTML size and its ~360 KB DEFLATE contribution.
    header = b"""<!doctype html><meta charset="utf-8"><title>Offline test receiver</title>
<output></output><script>
const proof = JSON.parse(atob(location.hash.slice(4)));
document.querySelector('output').textContent = proof.name + ' ' + proof.route;
</script><!--
"""
    asset = base64.b64encode(hashlib.shake_256(b'LE-R001 offline fixture').digest(354000))
    markup = b'<div class="panel"><span>Offline relay</span></div>\n' * 13000
    return header + asset + markup[:1_121_282-len(header)-len(asset)-3] + b'-->'


def pack(folder, *options):
    return subprocess.run([sys.executable, folder/'tools/pack.py', *options], cwd=folder,
                          capture_output=True, text=True)


class Archives(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        checkout(self.folder)
        self.build = self.folder/'build'
        self.relay = self.folder/'input.html'
        self.relay.write_bytes(fixture())

    def success(self, name, *args):
        result = pack(self.folder, *args)
        self.assertEqual(result.returncode, 0, result.stderr)
        path = self.build/name
        data = path.read_bytes()
        self.assertLess(len(data), 1_000_000)
        self.assertEqual(result.stdout.split(), [name, str(len(data)), hashlib.sha256(data).hexdigest()])
        with zipfile.ZipFile(path) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(len(z.namelist()), len(set(z.namelist())))
            members = {key: z.read(key) for key in z.namelist()}
            manifest = members.pop('SHA256SUMS').decode().splitlines()
            self.assertEqual(manifest, [hashlib.sha256(blob).hexdigest()+'  '+key
                                        for key, blob in members.items()])
            self.assertEqual(members['LICENSE'], (root/'LICENSE').read_bytes())
            if name == PAIR:
                self.assertTrue(350_000 < z.getinfo(PLAYER).compress_size < 370_000)
            else:
                self.assertEqual(z.getinfo('level-edit').external_attr >> 16, 0o100755)
        return members

    def repeat(self, name, *args):
        members = self.success(name, *args)
        original = (self.build/name).read_bytes()
        self.success(name, *args)
        self.assertEqual((self.build/name).read_bytes(), original)
        return members

    def test_pair(self):
        files = self.repeat(PAIR, '--relay', self.relay)
        self.assertEqual(set(files), {'Level-Edit.html', PLAYER, 'LICENSE', 'README.txt', 'NOTICE.txt'})
        self.assertEqual(len(files[PLAYER]), 1_121_282)
        self.assertEqual(files[PLAYER], fixture())
        self.assertEqual(hashlib.sha256(files[PLAYER]).hexdigest(),
                         '6acec0f4d557848d538e0221b1c54467a46ae0f76a55d3dda6afc5d8054ee609')
        self.assertIn(b'PhaseOne', files['README.txt'])
        self.assertIn(b'QSOL-IMC', files['NOTICE.txt'])
        editor = (self.build/'Level-Edit.html').read_bytes()
        remote = b'https://qsolkcb.github.io/PhaseOne/relay.html'
        self.assertEqual(editor.count(remote), 1)
        self.assertEqual(files['Level-Edit.html'], editor.replace(remote, b'./PhaseOne-Relay-Lab.html'))

    def test_agent_and_exporter(self):
        kit = self.repeat(KIT)
        for path in ('level-edit', 'tools/check.cjs', 'AGENTS.md', 'API.md', 'SDK.md',
                     'build/Level-Edit.html', 'build/LevelEditSDK.js'):
            self.assertEqual(kit[path.removeprefix('build/')], (self.folder/path).read_bytes())
        for pattern in ('cli/*.cjs', 'schemas/*.json', 'sdk/**/*.py', 'sdk/**/*.mjs',
                        'sdk/**/*.js', 'examples/*.json*', 'examples/*.py'):
            for path in self.folder.glob(pattern):
                self.assertEqual(kit[path.relative_to(self.folder).as_posix()], path.read_bytes())
        self.assertNotIn(PLAYER, kit)
        extra = self.repeat(EXPORTER, '--samples')
        self.assertEqual(extra.pop('Godot/project.godot'), (root/'examples/project.godot').read_bytes())
        for fmt, name in [('godot', 'Godot/cinder.tscn'), ('three', 'examples/cinder.mjs'),
                          ('glb', 'examples/cinder.glb')]:
            expected = subprocess.check_output([shutil.which('bun') or 'node', root/'cli/level-edit.cjs',
                'export', root/'examples/cinder.plan.json', '--format', fmt, '--asset'])
            self.assertEqual(extra.pop(name), expected)
        self.assertEqual(extra, kit)

    def test_blank_transfer_inputs_preserve_previous_build(self):
        for archive, args, source in [
                (KIT, [], 'LICENSE'),
                (EXPORTER, ['--samples'], 'level-edit'),
                (PAIR, ['--relay', self.relay], 'tools/pair/NOTICE.txt')]:
            with self.subTest(source=source):
                self.success(archive, *args)
                out = self.build/archive
                original = out.read_bytes()
                path = self.folder/source
                valid = path.read_bytes()
                try:
                    path.write_bytes(b'\n')
                    result = pack(self.folder, *args)
                    self.assertEqual(result.returncode, 1, result.stdout)
                    self.assertIn(path.name, result.stderr)
                    self.assertEqual(out.read_bytes(), original)
                finally:
                    path.write_bytes(valid)
                self.success(archive, *args)
                self.assertEqual(out.read_bytes(), original)

    def test_failed_replacement_and_retry(self):
        out = self.build/PAIR
        self.relay.unlink()
        self.assertNotEqual(pack(self.folder, '--relay', self.relay).returncode, 0)
        self.assertFalse(out.exists())
        self.relay.write_bytes(fixture())
        self.success(PAIR, '--relay', self.relay)
        original = out.read_bytes()
        before = set(self.build.iterdir())
        for data, reason in [(None, 'input.html'), (b'', 'Empty'),
                             (fixture() + fixture(), 'under 1000000')]:
            if data is None:
                self.relay.unlink()
            else:
                self.relay.write_bytes(data)
            result = pack(self.folder, '--relay', self.relay)
            self.assertEqual(result.returncode, 1)
            self.assertIn(reason, result.stderr)
            self.assertEqual(out.read_bytes(), original)
            self.assertEqual(set(self.build.iterdir()), before)
        self.relay.write_bytes(fixture() + b'\n')
        self.assertEqual(pack(self.folder, '--samples', '--relay', self.relay).returncode, 2)
        self.assertEqual(set(self.build.iterdir()), before)
        self.assertEqual(out.read_bytes(), original)
        files = self.success(PAIR, '--relay', self.relay)
        self.assertEqual(files[PLAYER], self.relay.read_bytes())
        self.assertNotEqual(out.read_bytes(), original)

    def test_size_boundary(self):
        # A stored member and a ZIP comment let us hit exact final sizes on any zlib.
        out = self.folder/'boundary.zip'
        files = {'sample': bytes(999_000)}
        with zipfile.ZipFile(out, 'w') as z:
            z.writestr('sample', files['sample'])
        initial_size = out.stat().st_size
        for size in (999_999, 1_000_000, 1_000_001):
            with zipfile.ZipFile(out, 'a') as z:
                z.comment = bytes(size - initial_size)
            self.assertEqual(out.stat().st_size, size)
            if size < 1_000_000:
                self.assertEqual(packer.validate(out, files)[0], size)
            else:
                with self.assertRaisesRegex(ValueError, 'under 1000000'):
                    packer.validate(out, files)

    def test_interrupted_and_corrupt_writes(self):
        self.success(PAIR, '--relay', self.relay)
        out = self.build/PAIR
        original = out.read_bytes()
        before = set(self.build.iterdir())
        write = zipfile.ZipFile.writestr

        def interrupt(z, *args, **kwargs):
            write(z, *args, **kwargs)
            raise KeyboardInterrupt

        def corrupt(z, entry, data, **kwargs):
            # Valid CRC, wrong manifest. Checking the ZIP structure alone misses it.
            write(z, entry, b'wrong' if entry.filename == 'SHA256SUMS' else data, **kwargs)

        for fault, error in [(interrupt, KeyboardInterrupt), (corrupt, ValueError)]:
            with patch.object(zipfile.ZipFile, 'writestr', fault), self.assertRaises(error):
                packer.publish(out, {'test': b'new data'})
            self.assertEqual(out.read_bytes(), original)
            self.assertEqual(set(self.build.iterdir()), before)
        with patch.object(Path, 'replace', side_effect=OSError('busy')), self.assertRaises(OSError):
            packer.publish(out, {'test': b'new data'})
        self.assertEqual(out.read_bytes(), original)
        self.assertEqual(set(self.build.iterdir()), before)
        self.success(PAIR, '--relay', self.relay)
        self.assertEqual(out.read_bytes(), original)


if __name__ == '__main__':
    unittest.main()
