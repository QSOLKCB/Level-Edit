"""Interrupt a real CLI run, then verify disk recovery via the Python SDK."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'sdk/python'))
from leveledit import Client, LevelEditError

client = Client()
example = json.loads((root/'examples/factory.json').read_bytes())
cli = [client.runtime, root/'cli/level-edit.cjs', 'factory', 'run']


def rejected(job, **options):
    try:
        client.factory(job, **options)
    except LevelEditError as e:
        assert e.code == 'FACTORY', e
        return
    raise AssertionError('Invalid job or checkpoint accepted')


regular = client.factory(example)
assert regular['stats']['workers'] == 1
benchmark = client.factory(example, benchmark=True)
assert benchmark['stats']['parallel']['workers'] == 2
assert benchmark['stats']['matched'] and benchmark['result'] == regular['result']
assert client.factory(example, benchmark=True, workers=3)['stats']['parallel']['workers'] == 3
rejected(example, benchmark=True, workers=1)

with TemporaryDirectory() as temp:
    checkpoint = Path(temp)/'saved'
    first = client.factory(example, workers=2, limit=5, checkpoint=checkpoint)
    assert not first['result']['complete']
    assert [r['index'] for r in first['result']['rows']] == list(range(5))
    rejected(example, checkpoint=checkpoint)
    rejected(dict(example, seed=71), resume=checkpoint)
    rejected(example, resume=checkpoint, checkpoint=checkpoint)
    (checkpoint/'2.json').unlink()
    (checkpoint/'.1234.tmp').write_text('incomplete')
    resumed = client.factory(example, resume=checkpoint, workers=3)
    assert resumed['stats']['reused'] == 4
    assert resumed['result'] == regular['result']
    assert client.factory(example, resume=checkpoint)['stats']['executed'] == 0
    row = checkpoint/'3.json'
    data = json.loads(row.read_bytes())
    data['reply']['result']['wins'] += 1
    row.write_text(json.dumps(data))
    rejected(example, resume=checkpoint)
    row.write_text('{')
    rejected(example, resume=checkpoint)
    mixed = dict(format=example['format'], mode='requests', requests=[
        {'api':'1.0.0', 'op':'inspect', 'map':{}}, {'op':'unknown'},
        {'api':'1.0.0', 'op':'capabilities'}])
    assert client.factory(mixed, workers=2)['result']['summary']['rejected'] == 2

    job = dict(example, count=120, agents=12)
    source = Path(temp)/'work.json'
    source.write_text(json.dumps(job))
    run = Path(temp)/'interrupted'
    # Commit a few records, then kill without a signal handler or final result.
    with subprocess.Popen([*cli, source, '--checkpoint', run, '--workers', '2'],
                          stdout=subprocess.DEVNULL) as child:
        try:
            deadline = time.monotonic()+30
            while not (run/'4.json').exists():
                assert child.poll() is None and time.monotonic() < deadline
                time.sleep(.005)
        finally:
            child.kill()
            child.wait()
    committed = {p:p.stat().st_mtime_ns for p in run.glob('[0-9]*.json')}
    assert 0 < len(committed) < job['count']
    recovered = client.factory(job, workers=3, resume=run)
    assert recovered['stats']['reused'] == len(committed)
    assert recovered['stats']['executed'] == job['count']-len(committed)
    assert all(p.stat().st_mtime_ns == t for p,t in committed.items())
    assert recovered['result'] == client.factory(job)['result']
    print('Factory · hard stop, reused',len(committed),'of 120, matched clean run. Corrupt and stale checkpoints refused.')
