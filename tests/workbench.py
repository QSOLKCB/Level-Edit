"""Capture live previews and verify downloaded bundles without a server."""
import json
from pathlib import Path
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]


def workbench(browser, path):
    page = browser.new_page(offline=True, viewport={'width': 1440, 'height': 950})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto(path.as_uri())
    click = page.click

    def save(selector):
        with page.expect_download() as event:
            click(selector)
        return json.loads(event.value.path().read_bytes())

    def load(data):
        content = data if isinstance(data, bytes) else json.dumps(data).encode()
        page.set_input_files('#wbFile', dict(name='review.json', mimeType='application/json', buffer=content))

    def verify(review):
        page.wait_for_selector('#wbSave:enabled')
        cli = [shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'workbench', '-']
        reply = json.loads(subprocess.check_output(cli, input=json.dumps(review).encode()))
        assert save('#wbReply') == reply
        assert save('#wbSave') == reply['result']
        assert page.inner_text('#wbReceipt') == reply['receipt']
        assert page.eval_on_selector('#workbench', 'd=>d.scrollWidth<=d.clientWidth')
        return reply

    def history():
        return page.evaluate('() => ({current,undo,redo,witness,storage:JSON.stringify(localStorage)})')

    click('#examples')
    page.get_by_role('button', name='Foundry Bypass').click()
    page.locator('.proof').last.click()
    initial = history()
    click('#repair')
    click('#patchReview')
    foundry = verify(json.loads((root/'examples/bypass.review.json').read_bytes()))['result']
    assert '14 → 20 steps' in page.inner_text('#wbSummary')
    assert 'Wall at (9, 5)' in page.inner_text('#wbSummary')
    assert 'TOO_SHORT' in page.inner_text('#wbSteps') and 'BYPASS' in page.inner_text('#wbSteps')
    click('#wbReplay')
    replay = verify(foundry)
    assert 'Verified' in page.inner_text('#wbStatus')
    page.locator('#workbench').screenshot(path=root/'build/workbench-repair.png')
    page.keyboard.press('Escape')
    click('#cancelRepair')
    assert history() == initial
    click('#openWorkbench')
    load(foundry)
    assert verify(foundry) == replay
    for bad, code in [(dict(foundry, steps=[]), 'MISMATCH'), (b'{', 'JSON'), (b' '*100001, 'LIMIT'),
                      (dict(foundry['request'], patch=dict(foundry['request']['patch'],base='0'*64)), 'STALE')]:
        load(bad)
        page.wait_for_function("code=>document.querySelector('#wbStatus').textContent.startsWith(code)",arg=code)
        assert page.is_disabled('#wbSave') and page.is_disabled('#wbReplay') and page.is_hidden('#wbResult')
    assert history() == initial
    page.keyboard.press('Escape')
    click('#openWorld')
    previous = save('#wcSave')
    click('#wcDesign')
    click('#designRun')
    click('#designReview')
    page.set_viewport_size({'width': 390, 'height': 844})
    ember = verify(json.loads((root/'examples/ember.review.json').read_bytes()))['result']
    assert 'Trial 2' in page.inner_text('#wbSummary') and '7 / 24' in page.inner_text('#wbSummary')
    load(ember)
    second = verify(ember)
    page.locator('#workbench').screenshot(path=root/'build/workbench-design-mobile.png')
    page.keyboard.press('Escape')
    page.fill('#designSeed','20001')
    assert page.is_disabled('#designReview')
    click('#designRun')
    click('#designReview')
    alternate = verify(dict(ember['request'], validationSeed=20001))
    assert alternate['result']['evidence']['validation']['wins'] == 6
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    assert save('#wcSave') == previous
    # The standalone editor must be able to dispatch both reviews to blob workers.
    if path.name == 'Level-Edit.html':
        replies = page.evaluate("""async reviews=>{
          const client=new LevelEditSDK.Client();
          const requests=reviews.map(review=>({api:LevelEdit.version,op:'workbench',review}));
          const batch=await client.factory({format:'le-factory/1',mode:'requests',requests},{workers:2});
          return batch.result.rows.map(r=>r.reply);
        }""", [foundry, ember])
        assert replies == [replay, second]
    page.close()
    assert not errors, errors
    print('Workbench ·', path.name, 'repair and design match CLI, no project edits or HTTP requests')
