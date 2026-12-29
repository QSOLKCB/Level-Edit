"""Exercise the Surveyor to Architect handoff against the public CLI."""
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs']


def repair_bench(page, capture):
    def download(button):
        with page.expect_download() as event:
            page.click(button)
        return json.loads(event.value.path().read_bytes())

    def history():
        return page.evaluate("() => ({current, undo, redo, witness, step: +document.querySelector('#scrub').value})")

    def preview():
        page.click('#repair')
        page.wait_for_selector('#repairRules:visible')

    page.click('#examples')
    page.get_by_role('button', name='Foundry Bypass').click()
    assert '14-step route' in page.inner_text('#checks')
    page.locator('.proof').last.click()
    assert 'Step 7 / 14' in page.inner_text('#step') and '(9, 5)' in page.inner_text('#step')
    assert page.locator('#repair').count() == 1, 'Missing wall preview on the failed trace'
    start = history()
    preview()
    assert '14 steps' in page.inner_text('#oldStats')
    assert '20 steps' in page.inner_text('#newStats')
    assert '+6 steps' in page.inner_text('#repairDelta')
    checks = page.inner_text('#repairRules')
    assert '20 steps' in checks and 'Drain' in checks and '(9, 2)' in checks
    assert '14-step route' in checks and 'Every solution' in checks
    assert page.locator('#repairRules tbody tr').count() == 3
    assert page.locator('#repairRules tbody .good').count() == 4
    capture('repair-bench')
    patch = download('#savePatch')
    assert history() == start
    page.click('#cancelRepair')
    assert history() == start

    def check_patch(draft, patch, x, y):
        with TemporaryDirectory() as tmp:
            source = Path(tmp)/'draft.json'
            edit = Path(tmp)/'repair.json'
            source.write_text(json.dumps(draft))
            edit.write_text(json.dumps(patch))

            def run(op, *args, code=0):
                result = subprocess.run([*cli, op, source, *args], capture_output=True)
                reply = json.loads(result.stdout)
                assert result.returncode == reply['exit'] == code, reply
                assert reply['ok'] == (code == 0)
                return reply

            # Failed surveys reject inspect. The patch still needs the full editable revision.
            assert run('inspect', code=1)['report']['route']
            base = run('revision')['result']
            assert patch == dict(format='patch/1', base=base, ops=[['tile', x, y, '#']])
            dry = run('apply', edit, '--dry-run')['result']
            assert dry['cells'] == [[x, y, '.', '#']] and not dry['rooms']
            assert dry['changed'] == (['marks'] if draft['format'] == 'plan/1' else [])
            candidate = run('apply', edit)['result']
            assert candidate['survey'] == draft['survey']
            assert candidate.get('rooms') == draft.get('rooms')
            assert candidate.get('links') == draft.get('links')
            source.write_text(json.dumps(candidate))
            assert run('revision')['result'] == dry['revision']
            assert run('apply', edit, '--dry-run', code=1)['issues'][0]['code'] == 'STALE'
            return candidate, dry

    fixed, dry = check_patch(start['current'], patch, 9, 5)
    assert fixed['marks'] == start['current']['marks'] + [[9, 5, '#']]
    assert page.is_visible('#trace') and page.input_value('#scrub') == '7'
    page.click('#prevStep')
    assert '(8, 5)' in page.inner_text('#repair')
    page.click('#nextStep')
    preview()
    assert page.evaluate('staged.candidate') == fixed
    assert page.evaluate('Architect.diff(current, staged.candidate)') == {
        k: dry[k] for k in ('cells', 'rooms', 'changed')}
    assert dry['revision'] in page.text_content('#changeList')
    assert 'NENNEEEEEEEEEEEESSES' in page.text_content('#changeList')
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.eval_on_selector('#source', 'd => d.scrollWidth <= d.clientWidth')
    capture('mobile-repair-bench')
    page.locator('#apply').scroll_into_view_if_needed()
    capture('mobile-repair-checks')
    page.set_viewport_size({'width': 1440, 'height': 900})
    page.click('#apply')
    assert download('#plan') == fixed
    assert history()['undo'] == start['undo'] + [start['current']]
    assert not history()['redo']
    assert 'Survey passed' in page.inner_text('#status') and '20' in page.inner_text('#metrics')
    page.click('#undo')
    assert download('#plan') == start['current'] and '14' in page.inner_text('#metrics')
    # Preview a different, insufficient change with a real redo entry at risk.
    page.locator('.proof').first.click()
    page.press('#scrub', 'Home')
    assert page.is_disabled('#repair')
    page.click('#nextStep')
    pending = history()
    preview()
    assert '16 steps' in page.inner_text('#newStats')
    assert page.is_disabled('#apply') and page.is_disabled('#savePatch')
    page.keyboard.press('Escape')
    assert history() == pending
    page.click('#redo')
    assert download('#plan') == fixed and '20' in page.inner_text('#metrics')
    page.click('#edit')
    page.fill('#json', json.dumps(patch))
    page.wait_for_function("document.querySelector('#feedback').textContent.includes('Stale')")
    assert page.is_disabled('#apply') and page.is_disabled('#savePatch')
    page.keyboard.press('Escape')
    assert download('#plan') == fixed

    def load_draft(doc):
        page.click('#edit')
        page.fill('#json', json.dumps(doc))
        page.click('#apply')
        assert history()['current'] == doc

    # The four-step shortest route visits the checkpoint. The six-step detour does not.
    branch = dict(format='le/1', name='Detour', rows=['#######', '#S...E#', '#.....#', '#######'],
                  survey=dict(minSteps=4, optionalRooms=[[2, 2, 3, 1]], checkpoints=[[3, 1]]))
    load_draft(branch)
    page.click('.proof')
    preview()
    assert '4 steps' in page.inner_text('#oldStats') and '4 steps' in page.inner_text('#newStats')
    assert '6-step route' in page.inner_text('#repairRules')
    page.click('#repairTrace')
    assert '6 steps' in page.inner_text('#oldStats')
    page.click('#repairTrace')
    assert '4 steps' in page.inner_text('#oldStats')
    tile, dry = check_patch(branch, download('#savePatch'), 3, 2)
    assert dry['revision'] in page.text_content('#changeList')
    page.click('#apply')
    assert download('#export') == tile and tile['rows'][2] == '#..#..#'
    assert 'Survey passed' in page.inner_text('#status')

    # Closing just one detour leaves another, even though the shortest path still
    # visits the checkpoint. Do not certify the preview from that path alone.
    load_draft(dict(branch, rows=['#######', '#.....#', '#S...E#', '#.....#', '#######'],
                    survey=dict(checkpoints=[[3, 2]])))
    page.click('.proof')
    preview()
    assert '4 steps' in page.inner_text('#newStats')
    assert page.inner_text('#repairRules').count('6-step route') == 2
    assert page.is_disabled('#apply') and page.is_disabled('#savePatch')
    page.click('#cancelRepair')

    corridor = dict(format='le/1', name='Narrow', rows=['#####', '#S.E#', '#####'], survey=dict(minSteps=3))
    load_draft(corridor)
    page.click('.proof')
    preview()
    assert 'No route' in page.inner_text('#newStats')
    assert 'No route to E' in page.inner_text('#feedback')
    assert 'Untested' in page.inner_text('#repairRules')
    assert page.is_disabled('#apply') and page.is_disabled('#savePatch')
    page.click('#cancelRepair')
    assert history()['current'] == corridor
    load_draft(dict(corridor, rows=['#####', '#S#E#', '#####']))
    assert page.is_hidden('#trace') and page.is_disabled('#repair')
    assert page.locator('.proof').count() == 0

    # Hold just the initial digest. A map change while it is pending must win.
    page.click('#examples')
    page.get_by_role('button', name='Foundry Bypass').click()
    page.locator('.proof').last.click()
    page.evaluate("""() => {
        const original = Architect.revision;
        const delayed = new Promise(resolve => { window.finishDigest = resolve; });
        Architect.revision = async map => { await delayed; return original(map); };
        window.lateReview = document.querySelector('#repair').onclick();
        Architect.revision = original;
    }""")
    page.click('#examples')
    page.get_by_role('button', name='Cinder Exchange').click()
    switched = history()
    page.evaluate('() => { finishDigest(); return lateReview; }')
    assert page.is_hidden('#source') and page.is_hidden('#trace')
    assert history() == switched and page.input_value('#name') == 'Cinder Exchange'
    print('Repair Bench passed · plan and tile previews, dry runs, history, stale and blocked cases')
