"""Compare both SDKs on the same data. Run from any directory with Python 3.10+."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch as replace

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'sdk/python'))
from leveledit import Client, Level, LevelEditError, TransportError, version


def example(name):
    return json.loads((root/'examples'/f'{name}.json').read_bytes())


class Toolsmith(unittest.TestCase):
    def test_parity(self):
        client = Client()
        level = Level.load(root/'examples/cinder.plan.json', client=client)
        original = level.source
        layout = example('cinder.director')
        combat = example('cinder.combat')
        patch = level.patch(example('annex.patch')['ops'])
        self.assertEqual(patch, example('annex.patch'))
        trial = level.apply(patch)
        challenger = level.recommend(layout=layout)
        results = {
            'workbench': client.workbench(client.workbench(example('bypass.review'))),
            'design': client.design(example('ember.brief')),
            'world': client.world(example('tide.world')), 'capabilities': client.capabilities(), 'schema': client.schema('plan'),
            'validate': level.validate(), 'inspect': level.inspect(), 'compile': level.compile(),
            'revision': level.revision(), 'apply': trial.source, 'compare': level.compare(trial),
            'export': level.export(), 'review': client.level(example('bypass.plan')).review(example('bypass.run')),
            'direct': level.direct(style='light'), 'encounters': level.encounters(layout),
            'combat': level.combat(combat), 'debrief': level.debrief(combat),
            'rewind': level.rewind(combat, 5), 'pathfind': level.pathfind(via=[1, 13], layout=layout),
            'simulate': level.simulate(agents=1000, seed=42), 'balance': level.balance(layout=layout, target=35),
            'evolve': level.evolve(layout=layout, generations=1, pace=20),
            'prove': level.prove(layout=layout), 'recommend': challenger, 'versus': level.versus(layout, challenger)
        }
        self.assertEqual(sorted(results), sorted(results['capabilities']['operations']))
        second = client.design(example('ember.brief'), validation_seed=20001)
        self.assertEqual(second['validation']['wins'], 6)
        self.assertEqual(second['candidates'], results['design']['candidates'])
        game = client.godot_campaign(example('current.world'), example('current.journey'))
        self.assertEqual((game['target'], game['extension']), ('godot-campaign', 'zip'))
        for fmt in ('godot', 'three', 'glb'):
            self.assertEqual(level.export(format=fmt)['target'], fmt)
        self.assertEqual(level.export(format='glb', summary=True)['blender']['spawn'], [29, -33, 1.55])
        self.assertEqual(level.preview(patch)['revision'], trial.revision())
        self.assertEqual(results['compare']['before']['revision'], patch['base'])
        self.assertEqual(results['simulate']['wins'], 393)
        self.assertEqual(level.source, original)
        invalid = dict(format='le/1', name='Blocked', rows=['#####', '#S#E#', '#####'])
        for name in ('bypass', 'ember'):
            bundle = client.workbench(example(name+'.review'))
            self.assertEqual(client.workbench(bundle), bundle)
            with self.assertRaises(LevelEditError) as error:
                client.workbench(dict(bundle, steps=[]))
            self.assertEqual(error.exception.code, 'MISMATCH')
        queries = [
            dict(api=version, op='inspect', id='first', map=original),
            dict(api=version, op='validate', map=invalid),
            dict(api=version, op='apply', patch=patch, map=trial.source),
            dict(api=version, op='simulate', map=original, agents=0),
            dict(api='9.9.9', op='inspect', map=original),
            dict(api=version, op='inspect', id='☁', map={**original, 'name': 'Gare · 水 🌊'}),
        ]
        queries += [dict(api=version, op='simulate', map=original, layout=layout,
                         id=f'agent-{seed}', agents=1, seed=seed) for seed in range(42, 1042)]
        for item in (results['workbench'], bundle, dict(bundle, steps=[]),
                     dict(example('ember.review'), validationSeed=101)):
            queries.append(dict(api=version, op='workbench', review=item))
        replies = client.batch(iter(queries))
        self.assertEqual(len(replies), len(queries))
        self.assertEqual([r['exit'] for r in replies[:6]], [0, 1, 1, 2, 2, 0])
        self.assertEqual([r['exit'] for r in replies[-4:]], [0, 0, 1, 2])
        self.assertEqual(level.request('inspect', id='first'), replies[0])
        self.assertEqual(sum(r['result']['wins'] for r in replies[6:1006]), 393)
        self.assertEqual(sum(r['result']['turns'] for r in replies[6:1006]), 59191)
        for q, r in zip(queries, replies):
            self.assertEqual(r['id'], q.get('id'))
        with tempfile.TemporaryDirectory() as temp:
            payload = subprocess.check_output([client.runtime, root/'tests/sdk.mjs'], cwd=temp,
                                              input=json.dumps(queries).encode(), timeout=120)
        js = json.loads(payload)
        for key in results:
            self.assertEqual(results[key], js['results'][key], key)
        self.assertEqual(len(replies), len(js['replies']))
        for i, r in enumerate(replies):
            self.assertEqual(r, js['replies'][i], i)
        print('25 operations, 1,000 seeded replies, Unicode and rejected requests matched across SDKs')

    def test_errors_and_snapshots(self):
        source = example('cinder.plan')
        level = Level(source)
        source['rooms'].clear()
        level.source['marks'].clear()
        self.assertEqual(level.source, example('cinder.plan'))
        with self.assertRaises(LevelEditError) as error:
            level.apply({**example('annex.patch'), 'base':'0'*64})
        self.assertEqual(error.exception.code, 'STALE')
        self.assertEqual(error.exception.reply['exit'], 1)
        with self.assertRaises(LevelEditError) as error:
            level.simulate(agents=1001)
        self.assertEqual(error.exception.code, 'RANGE')
        self.assertEqual(error.exception.reply['exit'], 2)
        with self.assertRaises(TypeError):
            level.request('validate', map=source)
        with self.assertRaises(ValueError):
            level.simulate(seed=float('nan'))
        self.assertEqual(Client().batch([]), [])

    def test_transport(self):
        with self.assertRaises(TransportError):
            Client(runtime=root/'no-such-runtime').capabilities()
        with replace('subprocess.run', side_effect=subprocess.TimeoutExpired('bun', 2)):
            with self.assertRaises(TransportError):
                Client(timeout=2).capabilities()
        for output in [b'', b'{}', b'{"api":"1.0.0","op":"inspect","ok":true,"id":"wrong","exit":0}']:
            with replace('subprocess.run', return_value=subprocess.CompletedProcess([], 0, output)):
                with self.assertRaises(TransportError):
                    Client().request('inspect', id='expected')


if __name__ == '__main__':
    unittest.main()
