"""Replay an editor request over local MCP, or through an explicitly started HTTP API."""
import argparse
from http.client import HTTPConnection
import json
from pathlib import Path
import shutil
from subprocess import run

root = Path(__file__).resolve().parents[1]


def mcp(request):
    # Keep the JSON-RPC ID separate from the optional Level-Edit request ID.
    args = dict(request)
    if args.pop('api') != '1.0.0':
        raise ValueError('Expected Level-Edit API 1.0.0')
    name = 'level_edit_' + args.pop('op')
    meta = {'io.modelcontextprotocol/protocolVersion': '2026-07-28',
            'io.modelcontextprotocol/clientCapabilities': {}}
    message = {'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
               'params': {'_meta': meta, 'name': name, 'arguments': args}}
    data = (json.dumps(message, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    proc = run([shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'mcp'],
               input=data, capture_output=True, check=True)
    response = json.loads(proc.stdout)
    if 'error' in response:
        raise ValueError(response['error'])
    return response['result']['structuredContent']


def http(request, port):
    conn = HTTPConnection('127.0.0.1', port, timeout=120)
    try:
        body = json.dumps(request, ensure_ascii=False, separators=(',', ':')).encode()
        conn.request('POST', '/v1/request', body, {'Content-Type': 'application/json'})
        return json.loads(conn.getresponse().read())
    finally:
        conn.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', nargs='?', type=Path, help='downloaded request.json or omit for Cinder')
    parser.add_argument('--http', type=int, metavar='PORT', help='use the loopback server instead of stdio')
    options = parser.parse_args()
    q = json.loads(options.file.read_bytes()) if options.file else {
        'api': '1.0.0', 'op': 'inspect', 'map': json.loads((root/'examples/cinder.plan.json').read_bytes())}
    reply = mcp(q) if options.http is None else http(q, options.http)
    print(json.dumps(reply, indent=2))
    raise SystemExit(reply.get('exit', 2))
