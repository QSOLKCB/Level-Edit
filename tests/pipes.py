"""Check real OS pipes independently of the JS runtime's spawn implementation."""
import json
from pathlib import Path
import select
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]
cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs']
lines = (root/'examples/requests.jsonl').read_bytes().splitlines()
for line in lines:
    result = subprocess.check_output([*cli, 'request'], input=line, timeout=10)
    assert json.loads(result)['id'] == json.loads(line)['id']
with subprocess.Popen([*cli, 'batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as agent:
    try:
        for line in lines:
            agent.stdin.write(line + b'\n')
            agent.stdin.flush()
            assert select.select([agent.stdout], [], [], 10)[0], 'Agent needs a reply before it sends another line'
            assert json.loads(agent.stdout.readline())['id'] == json.loads(line)['id']
        agent.stdin.close()
        assert agent.wait(timeout=10) == 0
    finally:
        if agent.poll() is None:
            agent.kill()
print('One-shot and interactive CLI pipes passed')
