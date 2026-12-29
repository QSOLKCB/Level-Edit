"""Qualify trusted transfer ZIPs and exercise the same touch repair on Pages and from disk."""
import argparse
from contextlib import contextmanager
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import time
import zipfile

from playwright.sync_api import sync_playwright
from offline_pair import REFERENCE

root = Path(__file__).resolve().parents[1]
build = root/'build'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def extract(kit, folder, godot):
    archive = build/f'Level-Edit-{kit}.zip'
    size = archive.stat().st_size
    assert size < 1_000_000 and not folder.exists()
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        names = z.namelist()
        assert len(set(names)) == len(names)
        assert all(not Path(n).is_absolute() and '..' not in Path(n).parts for n in names)
    # Exercise the launcher's executable bit using the system extractor.
    subprocess.run(['unzip','-qq',archive,'-d',folder], check=True)
    manifest = (folder/'SHA256SUMS').read_text().splitlines()
    expected = sorted(digest(p.read_bytes())+'  '+p.relative_to(folder).as_posix()
                      for p in folder.rglob('*') if p.is_file() and p != folder/'SHA256SUMS')
    assert len(manifest) == len(names)-1 and sorted(manifest) == expected
    licence = (root/'LICENSE').read_bytes()
    assert licence == (folder/'LICENSE').read_bytes() and b'Apache License' in licence
    if kit == 'PhaseOne':
        player = (folder/'PhaseOne-Relay-Lab.html').read_bytes()
        assert digest(player) == REFERENCE and licence.strip() in player
        assert b'The MIT License' in player and b'2010-2024 three.js authors' in player
        for name in ('NOTICE.txt','README.txt'):
            assert (folder/name).read_bytes() == (root/'tools/pair'/name).read_bytes()
        assert b'./PhaseOne-Relay-Lab.html' in (folder/'Level-Edit.html').read_bytes()
    else:
        assert (folder/'Level-Edit.html').read_bytes() == (build/'Level-Edit.html').read_bytes()
        assert (folder/'LevelEditSDK.js').read_bytes() == (build/'LevelEditSDK.js').read_bytes()

        def run(*args):
            return subprocess.check_output(args, cwd=folder, timeout=30)

        report = json.loads(run('./level-edit','inspect','examples/cinder.plan.json'))
        assert report['ok'] and report['result']['steps'] == 76
        assert json.loads(run(sys.executable,'-S','examples/bridge.py')) == report
        assert run('bun','sdk/javascript/example.mjs') == run(sys.executable,'-S','sdk/python/example.py')
        if kit == 'Exporter':
            assert 'res://cinder.tscn' in (folder/'Godot/project.godot').read_text()
            for target, member in [('godot','Godot/cinder.tscn'), ('glb','examples/cinder.glb'),
                                   ('three','examples/cinder.mjs')]:
                assert run('./level-edit','export','examples/cinder.plan.json','--format',target,
                           '--asset') == (folder/member).read_bytes()
            if godot:
                started = subprocess.run([godot,'--headless','--path',folder/'Godot','--quit-after','5'],
                                         capture_output=True, text=True, timeout=30, check=True)
                assert 'ERROR:' not in started.stderr, started.stderr
                print('Exporter launch', started.stdout.splitlines()[0])
    return dict(bytes=size, sha256=digest(archive.read_bytes()), members=len(manifest))


@contextmanager
def pages(parent):
    site = parent/'Level-Edit'
    site.mkdir(parents=True)
    shutil.copy(root/'index.html', site)
    shutil.copytree(root/'src', site/'src')
    shutil.copytree(root/'sdk/javascript', site/'sdk/javascript')
    handler = partial(SimpleHTTPRequestHandler, directory=parent)
    with ThreadingHTTPServer(('127.0.0.1',0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/Level-Edit/'
        finally:
            server.shutdown()
            thread.join()


def exercise(browser, engine, label, url):
    loading = True
    served = label == 'Pages'
    errors, requests = [], []
    start = time.monotonic()
    with browser.new_context(viewport={'width':390,'height':844}, has_touch=True,
                             service_workers='block') as context:
        def guard(route):
            if loading and served and route.request.url.startswith(url):
                route.continue_()
            else:
                route.abort()

        context.route('http**://**', guard)
        context.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
        context.on('weberror', lambda e: errors.append(str(e.error)))
        page = context.new_page()
        page.set_default_timeout(12000)
        # Playwright's WebKit offline switch blocks local Blob reads. Guard HTTP on every engine.
        if not served and engine != 'webkit':
            context.set_offline(True)
        page.goto(url)
        page.wait_for_function("document.querySelector('#metrics').innerText.includes('76')")
        loading = False
        if served:
            assert url+'src/editor.js' in requests and all(r.startswith(url) for r in requests)
            if engine != 'webkit':
                context.set_offline(True)
        initial = len(requests)
        assert served or initial == 0
        tap = page.tap
        tap('#examples')
        page.get_by_role('button', name='Foundry Bypass').tap()
        assert '14-step route' in page.inner_text('#checks')
        page.locator('.proof').last.tap()
        tap('#repair')
        # The preview opens after two asynchronous revision checks.
        page.wait_for_selector('#repairRules:visible')
        assert '14 steps' in page.inner_text('#oldStats')
        assert '20 steps' in page.inner_text('#newStats')
        tap('#apply')
        assert 'Survey passed' in page.inner_text('#status')
        tap('#play')
        tap('#auto')
        page.wait_for_selector('#banner:visible')
        assert '20 steps' in page.inner_text('#banner')
        page.screenshot(path=build/f'qualify-{engine}-{label}.png')
        tap('#back')
        tap('#projects')
        with page.expect_download() as item:
            tap('#projectSave')
        saved = item.value.path().read_bytes()
        tap('#projectCancel')
        tap('#undo')
        assert '14-step route' in page.inner_text('#checks')
        tap('#projects')
        page.wait_for_selector('#projectSave:enabled')
        for data in (saved[:len(saved)//2], saved):
            page.set_input_files('#projectFile', dict(name='foundry.json', mimeType='application/json',buffer=data))
            page.wait_for_selector('#projectApply:enabled, #projectStatus.bad')
            message = page.inner_text('#projectStatus')
            print('Project', label, len(data), message, flush=True)
            if data == saved:
                assert page.is_enabled('#projectApply'), (message, errors)
            else:
                assert 'invalid json' in message.lower(), message
                assert page.is_disabled('#projectApply') and '14-step route' in page.inner_text('#checks')
        tap('#projectApply')
        assert 'Survey passed' in page.inner_text('#status')
        with page.expect_download() as item:
            tap('#plan')
        plan = json.loads(item.value.path().read_bytes())
        expected = json.loads((root/'examples/bypass.plan.json').read_bytes())
        expected['marks'].append([9,5,'#'])
        assert plan == expected
        assert not errors and len(requests) == initial, (errors, requests[initial:])
    return dict(seconds=round(time.monotonic()-start,3), initialHTTP=initial, offlineHTTP=len(requests)-initial,
                project=digest(saved), steps=20)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chrome','firefox','webkit'], default='chrome')
    parser.add_argument('--executable', help='Use a local compatible browser executable')
    parser.add_argument('--godot', type=Path, help='Also boot the extracted exporter project with this Godot binary')
    parser.add_argument('--pair', action='store_true', help='Also check the real pinned PhaseOne ZIP')
    args = parser.parse_args()
    engine = args.browser
    kits = ['AI-Kit','Exporter']+(['PhaseOne'] if args.pair else [])
    with TemporaryDirectory() as tmp, sync_playwright() as p:
        parent = Path(tmp)
        archives = {k:extract(k,parent/k,args.godot) for k in kits}
        print('Verified', archives, flush=True)
        exe = args.executable
        if engine == 'chrome':
            exe = exe or shutil.which('google-chrome') or shutil.which('chromium')
        launch = p.chromium if engine == 'chrome' else getattr(p,engine)
        with launch.launch(executable_path=exe) as browser:
            results = {}
            print(engine, browser.version, flush=True)
            with pages(parent/'site') as url:
                results['Pages'] = exercise(browser,engine,'Pages',url)
            for kit in kits:
                results[kit] = exercise(browser,engine,kit,(parent/kit/'Level-Edit.html').as_uri())
                assert results[kit]['project'] == results['Pages']['project']
            evidence = dict(browser=engine, version=browser.version, touch='emulated', viewport=[390,844],
                            offlineSwitch=engine!='webkit', httpGuard=True, archives=archives, results=results)
            (build/f'qualify-{engine}.json').write_text(json.dumps(evidence,indent=2)+'\n')
            print('QUALIFICATION PASS', engine, results)


if __name__ == '__main__':
    main()
