"""End-to-end offline coverage. Uses Python Playwright with the runner's Chrome."""
import json
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'build'
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=chrome, headless=True)
    print('Chrome', browser.version)
    page = browser.new_page(viewport={'width':1440, 'height':900})
    page.set_default_timeout(6000)
    errors, requests = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
    page.context.set_offline(True)
    def capture(name):
        page.screenshot(path=out/(name+'.png'), full_page=True)
    def load(path):
        page.goto((root/path).as_uri())
        page.wait_for_function("document.querySelector('#metrics').innerText.includes('76')")
        assert not page.is_disabled('#play')
    try:
        load('index.html')
        load('build/Level-Edit.html')
        capture('editor')
        page.click('#play')
        capture('play')
        page.click('#auto')
        page.wait_for_selector('#banner',state='visible',timeout=23000)
        assert '76 steps' in page.inner_text('#banner')
        capture('finish')
        page.keyboard.press('r')
        assert page.is_hidden('#banner')
        page.keyboard.press('Escape')
        page.wait_for_selector('#game',state='hidden')
        page.click('#prompt')
        assert 'plan/1' in page.input_value('#json') and 'Cinder Exchange' in page.input_value('#json')
        page.keyboard.press('Escape')
        page.click('#edit')
        page.fill('#json','{"name":')
        assert page.is_disabled('#apply')
        page.fill('#json',json.dumps(dict(name='Lock',format='le/1',rows=['######','#SAaE#','######'])))
        assert 'Reach a' in page.inner_text('#feedback')
        page.click('#apply')
        assert page.is_disabled('#play')
        page.click('[data-tile="."]')
        # Replace the gate at (2, 1) with floor, checking real pointer coordinates.
        x,y = page.evaluate("""() => {
            const r=document.getElementById('map').getBoundingClientRect();
            const s=Math.min((r.width-42)/6,(r.height-42)/3);
            return [r.left+r.width/2+6-s/2,r.top+r.height/2+6]
        }""")
        page.mouse.click(x,y)
        page.wait_for_function("!document.getElementById('undo').disabled && !document.getElementById('play').disabled")
        page.click('#undo')
        assert page.is_disabled('#play')
        page.click('#redo')
        assert not page.is_disabled('#play')
        with page.expect_download() as event:
            page.click('#export')
        assert json.loads(event.value.path().read_text())['rows'][1]=='#S.aE#'
        page.click('#edit')
        page.set_input_files('#picker',root/'examples/lock.plan.json')
        page.wait_for_function("document.getElementById('feedback').innerText.includes('57 steps')")
        page.click('#apply')
        with page.expect_download() as event:
            page.click('#report')
        assert json.loads(event.value.path().read_text())['steps']==57
        page.click('#examples')
        page.click('#samples button:first-child')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function("document.documentElement.scrollWidth<=390")
        capture('mobile')
        page.click('#play')
        page.click('[data-key=w]')
        page.click('#back')
        assert not requests, requests
        assert not errors, errors
        print('Editor, file, route, walk, controls and offline checks passed')
    except Exception:
        print('Browser errors',errors,flush=True)
        capture('failure')
        raise
    finally:
        browser.close()
