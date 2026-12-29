"""Check the visible target summaries against the CLI, independent of scrub state."""
import json
from pathlib import Path
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]


def interchange(browser, path):
    page = browser.new_page(offline=True, viewport={'width': 1440, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(6000)
    page.goto(path.as_uri())
    click, text = page.click, page.inner_text
    for fixture, steps in [('cinder', 76), ('lock', 57)]:
        if fixture == 'lock':
            click('#examples')
            page.get_by_role('button', name='The Switchback').click()
        before = page.evaluate('current')
        click('#translate')
        page.wait_for_selector('#exSummary:enabled')
        assert page.get_attribute('[data-target=phaseone]', 'aria-pressed') == 'true'
        assert page.input_value('#exStep') == '0'
        click(f'#targetProof [data-step="{steps}"]')
        assert 'Exit open' in text('#exMask')
        for fmt in ('phaseone', 'godot', 'three', 'glb'):
            click(f'[data-target={fmt}]')
            with page.expect_download() as event:
                click('#exSummary')
            summary = json.loads(event.value.path().read_bytes())
            expected = subprocess.check_output([shutil.which('bun') or 'node', root/'cli/level-edit.cjs',
                'export', root/f'examples/{fixture}.plan.json', '--format', fmt, '--summary', '--raw'])
            assert summary == json.loads(expected)
            assert summary['label'] in text('#exKind')
            assert summary['collision'] in text('#exFacts') and summary['locks'] in text('#exFacts')
            assert all(loss in text('#exLoss') for loss in summary['losses'])
            assert ('survey' in text('#exFacts')) == (fixture == 'cinder')
            assert ('Static' in text('#exKind')) == (fmt == 'glb')
            assert page.input_value('#exStep') == str(steps)
        click('#targetProof [data-step="0"]')
        assert 'Exit locked' in text('#exMask')
        if fixture == 'cinder':
            assert '29, -33, 1.55 m' in text('#exFacts')
            click('#targetProof [data-step="24"]')
            assert 'B open' in text('#exMask') and 'A locked' in text('#exMask')
            page.screenshot(path=root/'build/interchange.png')
            page.set_viewport_size({'width': 390, 'height': 844})
            page.locator('#exTargets').evaluate("el=>el.scrollIntoView({block:'start'})")
            assert page.eval_on_selector('#translator', 'd=>d.scrollWidth<=d.clientWidth')
            page.screenshot(path=root/'build/interchange-mobile.png')
            page.set_viewport_size({'width': 1440, 'height': 900})
        page.keyboard.press('Escape')
        assert page.evaluate('current') == before
    assert not errors, errors
    page.close()
    print('Interchange passed', path.name, '· eight summaries, spawn, event jumps and 0 HTTP requests')
