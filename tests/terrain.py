"""Compare editor previews, CLI receipts and the field inside the offline game."""
import base64
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]


def terrain(browser, path):
    page = browser.new_page(offline=True, viewport={'width': 1360, 'height': 940})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(7000)
    page.goto(path.as_uri())
    page.click('#openWorld')
    page.wait_for_selector('#wcImport:enabled')
    saved = page.evaluate('JSON.stringify(localStorage)')
    page.click('#wcPreview')
    assert page.input_value('#wcTerrain') == 'classic'
    assert page.inner_text('#wcSiteInfo') == 'Site seed 21021'
    page.select_option('#wcTerrain', 'watershed')
    assert '3.02 m fall' in page.inner_text('#wcFields .chosen')
    assert len(set(page.locator('#wcFields canvas').evaluate_all('cs=>cs.map(c=>c.toDataURL())'))) == 2
    page.locator('.wcRain').screenshot(path=root/'build/terrain.png')
    page.select_option('#wcSite', index=1)
    assert page.inner_text('#wcSiteInfo') == 'Site seed 21022'
    page.fill('#wcSeed','4294967296')
    assert page.is_disabled('#wcField') and page.locator('#wcFields canvas').count() == 0
    page.fill('#wcSeed','4294967295')
    assert page.inner_text('#wcSiteInfo') == 'Site seed 0'
    page.fill('#wcSeed','21021')
    page.set_viewport_size({'width':390, 'height':844})
    page.locator('#wcFields .chosen').screenshot(path=root/'build/terrain-mobile.png')
    assert page.locator('#worldPanel').evaluate('p=>p.scrollWidth<=p.clientWidth+1')

    def download(selector):
        with page.expect_download() as event:
            page.click(selector)
        return event.value.path()

    for index, button in [(1, '#wcRange'), (2, '#wcRain')]:
        page.select_option('#wcSite', index=index)
        receipt = json.loads(download('#wcField').read_bytes())
        with zipfile.ZipFile(download(button)) as z:
            world = json.loads(z.read('world.json'))
            packet = json.loads(base64.b64decode(z.read('main.tscn').split(b'packet = "')[1].split(b'"')[0]))
        assert packet['terrain'] == receipt['terrain'] == 'watershed'
        assert packet['base'] == receipt['base']
        for site, level in zip(receipt['sites'], packet['levels'], strict=True):
            assert site == dict(level['field'], id=site['id'], name=level['name'])
        cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'world', '-', '--format',
               'rainline', '--terrain', 'watershed', '--preview', '--raw']
        assert receipt == json.loads(subprocess.check_output(cli, input=json.dumps(world).encode()))
    assert page.evaluate('JSON.stringify(localStorage)') == saved
    assert not errors, errors
    page.close()
    print('Terrain preview, site wrap, both Watershed exports and offline CLI parity', path.name)
