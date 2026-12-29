"""Exercise both real transports without browser, MCP client package or external network."""
from contextlib import contextmanager
from http.client import HTTPConnection
import json
from pathlib import Path
import select
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs']
example = [sys.executable, '-S', root/'examples/bridge.py']
version = '1.0.0'
meta = {'io.modelcontextprotocol/protocolVersion': '2026-07-28',
        'io.modelcontextprotocol/clientCapabilities': {}}


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


def load(name):
    return json.loads((root/'examples'/name).read_bytes())


@contextmanager
def launch(*args):
    with subprocess.Popen([*cli, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE) as child:
        try:
            yield child
        finally:
            if child.poll() is None:
                child.kill()


def receive(pipe):
    assert select.select([pipe], [], [], 60)[0], 'Timed out waiting for bridge'
    line = pipe.readline()
    assert line, 'Unexpected EOF'
    return line


def post(data, status=200, method='POST', path='/v1/request', headers=None):
    conn = HTTPConnection('127.0.0.1', port, timeout=60)
    try:
        conn.request(method, path, data, {'Content-Type': 'application/json', **(headers or {})})
        response = conn.getresponse()
        result = json.loads(response.read())
        assert response.status == status, (response.status, status, str(result)[:160])
        assert not response.getheader('Access-Control-Allow-Origin')
        return result
    finally:
        conn.close()


def raw(data):
    proc.stdin.write(data + b'\n')
    proc.stdin.flush()
    return json.loads(receive(proc.stdout))


def rpc(method, params=None, error=None, ident='rpc-7'):
    reply = raw(encode(dict(jsonrpc='2.0', id=ident, method=method, params=params or {})))
    assert reply['id'] == ident and reply['jsonrpc'] == '2.0'
    if error:
        assert reply['error']['code'] == error, reply
        return reply['error']
    return reply['result']


def call(q, modern=False):
    args = dict(q)
    name = 'level_edit_' + args.pop('op')
    del args['api']
    params = dict(name=name, arguments=args)
    if modern:
        params['_meta'] = meta
    result = rpc('tools/call', params)
    reply = result['structuredContent']
    assert json.loads(result['content'][0]['text']) == reply
    assert result['isError'] == (not reply['ok'])
    return reply


def check_refs(doc):
    def visit(node):
        if isinstance(node, dict):
            if '$ref' in node:
                assert node['$ref'].startswith('#/$defs/') and node['$ref'][8:] in doc['$defs']
            for value in node.values():
                visit(value)
        elif isinstance(node, list):
            for value in node:
                visit(value)
    visit(doc)


for bad in (['http', '--host', '0.0.0.0'], ['http', '--port', '65536'], ['mcp', '--raw']):
    p = subprocess.run([*cli, *bad], input=b'', capture_output=True, timeout=5)
    assert p.returncode == 2 and not p.stdout

with launch('http', '--port', '0') as server, launch('mcp') as proc:
    address = receive(server.stderr).decode().strip()
    assert address.startswith('Level-Edit HTTP http://127.0.0.1:'), address
    port = int(address.split(':')[-1])
    assert 1 <= port <= 65535
    caps = post(None, method='GET', path='/v1/capabilities')
    info = caps['result']
    bridge = info['bridge']
    assert raw(b'{')['error']['code'] == -32700
    assert raw(b'\xff')['error']['code'] == -32700
    assert raw(b'x'*(bridge['frameBytes']+1))['error']['code'] == -32600
    assert raw(b'[]')['error']['code'] == -32600
    assert rpc('ping', ident=0) == {}
    rpc('tools/list', error=-32002)
    discovery = rpc('server/discover', {'_meta': meta})
    assert discovery['supportedVersions'] == bridge['protocols'] and discovery['resultType'] == 'complete'
    rpc('server/discover', {'_meta': {'io.modelcontextprotocol/protocolVersion': 'unknown'}}, -32022)
    modern = rpc('tools/list', {'_meta': meta})
    assert modern['resultType'] == 'complete'
    hello = dict(protocolVersion='2025-11-25', capabilities={}, clientInfo=dict(name='test', version='1'))
    assert rpc('initialize', hello)['protocolVersion'] == hello['protocolVersion']
    rpc('tools/list', error=-32002)
    proc.stdin.write(b'{"jsonrpc":"2.0","method":"notifications/initialized"}\r\n')
    tools = rpc('tools/list')['tools']
    assert tools == modern['tools'] == post(None, method='GET', path=bridge['tools'])['tools']
    assert [t['name'] for t in tools] == ['level_edit_'+op for op in info['operations']]
    for tool in tools:
        check_refs(tool['inputSchema'])
        assert tool['annotations']['readOnlyHint']
        assert not tool['inputSchema']['additionalProperties']
    rpc('unknown', error=-32601)
    rpc('tools/call', {'name': 'level_edit_factory'}, -32602)
    rpc('tools/call', {'name': 'level_edit_inspect', 'arguments': {'op': 'compile'}}, -32602)
    rpc('tools/call', {'name': 'level_edit_inspect', 'arguments': []}, -32602)
    assert rpc('tools/call', {'name': 'level_edit_inspect'})['isError']

    level = load('cinder.plan.json')
    layout = load('cinder.director.json')
    combat = load('cinder.combat.json')
    patch = load('annex.patch.json')
    overrides = dict(workbench=dict(review=load('bypass.review.json')),
                     design=dict(brief=load('ember.brief.json')), world=dict(world=load('tide.world.json')), capabilities={}, schema={'name': 'plan'}, compare=dict(map=level, other=level),
                     apply=dict(map=level, patch=patch, dryRun=True), encounters=dict(map=level, layout=layout),
                     review=dict(map=load('bypass.plan.json'), run=load('bypass.run.json')),
                     rewind=dict(map=level, combat=combat, turn=5), combat=dict(map=level, combat=combat),
                     debrief=dict(map=level, combat=combat), simulate=dict(map=level, seed=42, agents=1000),
                     evolve=dict(map=level, generations=1), versus=dict(map=level, layout=layout, challenger=layout))
    queries = [dict(api=version, op=op, **overrides.get(op, {'map': level})) for op in info['operations']]
    for name in ('bypass', 'ember'):
        review = load(name+'.review.json')
        bundle = json.loads(subprocess.check_output([*cli, 'workbench', '-', '--raw'], input=encode(review)))
        queries.extend(dict(api=version, op='workbench', review=item)
                       for item in (bundle, dict(bundle, steps=[])))
    queries.append(dict(api=version, op='workbench', review=dict(load('ember.review.json'), validationSeed=101)))
    queries += [dict(api=version, op='inspect', id='same 水', map=level),
                dict(api=version, op='simulate', map=level, agents=0),
                dict(api=version, op='validate', map=dict(format='le/1', name='Blocked', rows=['#####','#S#E#','#####'])),
                dict(api=version, op='inspect', map='/tmp/plan.json')]
    queries += [dict(api=version, op='export', map=level, format=f) for f in ('godot','three','glb')]
    queries.append(dict(api=version, op='world', world=load('rainline.world.json'),
                        format='rainline', terrain='watershed', preview=True))
    baseline = subprocess.run([*cli, 'batch'], input=b''.join(encode(q)+b'\n' for q in queries),
                              capture_output=True, timeout=90)
    assert baseline.returncode == 2
    expected = [json.loads(line) for line in baseline.stdout.splitlines()]
    assert len(expected) == len(queries)
    assert expected[-1]['result']['format']=='le-terrain/1'
    for q, reply in zip(queries, expected):
        assert call(q, modern=True) == call(q) == post(encode(q), [200,422,400,500][reply['exit']]) == reply, q['op']
    results = {r['op']:r for r in expected[:len(info['operations'])]}
    assert all(r['ok'] for r in results.values())
    replay = expected[len(info['operations']):][:5]
    assert [r['exit'] for r in replay] == [0, 1, 0, 1, 2]
    assert [r['issues'][0]['code'] for r in replay if not r['ok']] == ['MISMATCH','MISMATCH','COHORT']
    assert results['simulate']['result']['wins'] == 393
    assert results['capabilities'] == caps
    assert post(None, method='GET', path='/v1/schemas/plan') == results['schema']
    for args in ([], ['--http', str(port)]):
        assert json.loads(subprocess.check_output([*example, *args], timeout=15)) == results['inspect']

    post(b'{}', 403, headers={'Origin': 'null'})
    post(b'{}', 403, headers={'Host': 'example.invalid'})
    post(b'{}', 415, headers={'Content-Type': 'text/plain'})
    post(b'\xff', 400)
    post(b'{', 400)
    post(b'', 404, path='/unknown')
    post(None, 405, method='GET')
    size = info['limits']['requestBytes']
    small = encode({'api': version, 'op': 'capabilities'})
    assert post(small.ljust(size)) == caps
    post(b' '* (size+1), 413)
    post(iter([b' '*64000]*8+[b'x']), 413)
    assert post(small) == caps
    proc.stdin.close()
    assert proc.wait(timeout=10) == 0 and not proc.stdout.read()
    print('Bridge passed',len(tools),'operations on MCP and loopback, receipts, malformed input and pipe recovery')
