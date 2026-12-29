"""Check the extracted pair in a fresh offline context for each reference map."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import zipfile

from playwright.sync_api import sync_playwright
from archives import PAIR, PLAYER, checkout, fixture, pack, root
from engines.compare import compare, reference

REFERENCE = 'f9bef851125cfb65b2f7e4c00a99cb52ca0fa8936fdb9f0857d9275b9bf59c63'


def coord(page, x, y, w, h):
    r = page.locator('#map').bounding_box()
    s = min((r['width']-42)/w, (r['height']-42)/h)
    return (r['x']+r['width']/2+6+(x+.5-w/2)*s,
            r['y']+r['height']/2+6+(y+.5-h/2)*s)


def follow(target, expected):
    # Observe the player's own HUD without changing the player or its clock.
    target.wait_for_function("document.querySelector('#place').textContent.includes(', ')")
    target.evaluate(r"""() => {
        const place=document.querySelector('#place'), stats=document.querySelector('#stats');
        const frames=window.observations=[];
        function record(){
            const [,x,y]=place.textContent.match(/(\d+), (\d+)$/);
            const mask=Number(stats.textContent.includes('A ✓'))+2*Number(stats.textContent.includes('B ✓'));
            const last=frames.at(-1);
            if(last&&last.cell[0]===+x&&last.cell[1]===+y)last.mask=mask;
            else frames.push({cell:[+x,+y],mask});
        }
        const observer=new MutationObserver(record);
        for(const el of [place,stats])observer.observe(el,{childList:true});
        record();
    }""")
    target.click('#run')
    target.wait_for_selector('#notice:visible', timeout=180000)
    steps = len(expected['route'])
    frames = target.evaluate('window.observations')
    compare('PhaseOne / '+expected['name'], reference(expected['rows'], expected['route']), frames, hud=True)
    assert target.text_content('#notice') == f'ROUTE COMPLETE · {steps} steps'
    print('PhaseOne HUD matched', len(frames), 'cells and relay states', flush=True)


def launch(browser, folder, example, steps, real):
    source = json.loads((root/f'examples/{example}.plan.json').read_bytes())
    errors, requests = [], []
    # Context listeners cover the popup from its first request, even with noopener.
    with browser.new_context(offline=True, service_workers='block',
                             viewport={'width': 1440, 'height': 900}) as context:
        context.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
        context.on('requestfailed', lambda r: errors.append((r.url, r.failure)))
        context.on('weberror', lambda e: errors.append(str(e.error)))
        context.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page = context.new_page()
        page.goto((folder/'Level-Edit.html').as_uri())
        if example == 'lock':
            page.click('#examples')
            page.get_by_role('button', name=source['name']).click()
        if example == 'bypass':
            page.click('#examples')
            page.get_by_role('button', name='Foundry Bypass').click()
            assert page.is_disabled('#translate') and '14-step route' in page.inner_text('#checks')
            page.click('[data-tile="#"]')
            page.mouse.click(*coord(page, 9, 5, 19, 11))
            source['marks'].append([9, 5, '#'])
            assert page.evaluate('current') == source
            # Repeat the same edit through the bench in the extracted editor.
            page.click('#undo')
            page.locator('.proof').last.click()
            page.click('#repair')
            page.click('#apply')
            assert page.evaluate('current') == source
        assert page.input_value('#name') == source['name']
        assert page.evaluate('current') == source
        assert ('Route found' if example == 'lock' else 'Survey passed') in page.inner_text('#status')
        expected = json.loads(subprocess.check_output(
            [shutil.which('bun') or 'node', root/'tools/check.cjs', '--phaseone'],
            input=json.dumps(source).encode()))
        assert len(expected['route']) == steps
        page.click('#translate')
        with context.expect_page() as event:
            page.click('#launch')
        target = event.value
        target.wait_for_load_state()
        prefix = (folder/PLAYER).as_uri() + '#le='
        assert target.url.startswith(prefix), target.url
        assert json.loads(base64.b64decode(target.url[len(prefix):], validate=True)) == expected
        if real:
            target.wait_for_selector('#run:enabled, #notice:visible')
            assert target.is_hidden('#notice'), target.text_content('#notice')
            assert target.text_content('#name') == expected['name']
            assert target.text_content('#result') == f'✓ Verified · {steps} steps · {steps*4} edges'
            follow(target, expected)
        else:
            assert target.text_content('output') == expected['name'] + ' ' + expected['route']
    assert not requests, requests
    assert not errors, errors
    print(source['name'], steps, 'steps, 0 HTTP requests, 0 errors', flush=True)


def paired_launch(browser, relay=None):
    data = relay.read_bytes() if relay else fixture()
    digest = hashlib.sha256(data).hexdigest()
    if relay and digest != REFERENCE:
        raise ValueError(f'Expected reference PhaseOne player {REFERENCE}, got {digest}')
    print('Relay Lab' if relay else 'Test receiver', digest, flush=True)
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        checkout(folder)
        source = folder/'source.html'
        source.write_bytes(data)
        result = pack(folder, '--relay', source)
        assert result.returncode == 0, result.stderr
        print(result.stdout.strip(), flush=True)
        extracted = folder/'fresh pair'
        with zipfile.ZipFile(folder/'build'/PAIR) as archive:
            archive.extractall(extracted)
        assert (extracted/PLAYER).read_bytes() == data
        launch(browser, extracted, 'cinder', 76, bool(relay))
        launch(browser, extracted, 'lock', 57, bool(relay))
        launch(browser, extracted, 'bypass', 20, bool(relay))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--relay', type=Path, help='Use the pinned Relay Lab instead of the CI receiver')
    args = parser.parse_args()
    with sync_playwright() as p:
        with p.chromium.launch() as browser:
            print('Chromium', browser.version)
            paired_launch(browser, args.relay)
