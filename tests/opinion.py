"""Offline Architect evidence, selection isolation and failed searches."""
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]


def opinion(browser,path):
    page = browser.new_page(offline=True,viewport={'width':1440,'height':950})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('request',lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(8000)
    page.goto(path.as_uri())
    click = page.click
    text = page.inner_text

    def save(selector):
        with page.expect_download() as event:
            click(selector)
        return json.loads(event.value.path().read_bytes())

    def generate():
        click('#designRun')
        page.wait_for_selector('#designReport:enabled')
        return save('#designReport')

    def cli(*args):
        return json.loads(subprocess.check_output(['bun','cli/level-edit.cjs','design',
            'examples/ember.brief.json','--compact',*args],cwd=root))

    click('#openWorld')
    initial = save('#wcSave')
    click('#wcDesign')
    assert '10101–10124' in text('#designGroup')
    evidence = generate()
    assert evidence == cli()
    assert '6 / 6 trials' in text('#designStatus') and '36 search runs' in text('#designStatus')
    cards = page.locator('#designResults article')
    assert cards.count() == 3
    assert 'Selected · Trial 2' in cards.first.inner_text() and 'agent 102 · 155 turns · 5 HP' in cards.first.inner_text()
    assert page.locator('#designOpinion').count() == 1
    assert page.locator('#designScores strong').all_text_contents() == ['7','17','0','bay1']
    assert '15 entered · 7 won · 8 lost · 0 timed out' in text('[data-level=bay2]')
    assert '3 of 9 routes' in text('#designOpinion')
    assert '9 of 9 routes cleared' in text('#designCoverage')
    page.screenshot(path=root/'build'/'second-opinion.png')
    click('#designCoverage summary')
    assert '26.67 pp' in text('#designCoverage')
    assert page.locator('#designCoverage table:first-of-type tbody tr').nth(1).locator('td').all_text_contents() == [
        'bay2','15','7','11','0','4']
    assert page.locator('#designCoverage table:last-child tbody tr').count() == 9
    click('#designOpinion details:last-child summary')
    assert page.locator('#designOpinion details:last-child tbody tr').count() == 24
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#designOpinion').evaluate("el=>el.scrollIntoView({block:'start'})")
    assert page.eval_on_selector('#designPanel','d=>d.scrollWidth<=d.clientWidth')
    page.screenshot(path=root/'build'/'second-opinion-mobile.png')
    page.set_viewport_size({'width':1440,'height':950})
    page.fill('#designSeed','90')
    assert page.is_disabled('#designReport') and cards.count() == 0
    assert 'Overlaps' in text('#designGroup')
    assert not page.eval_on_selector('#briefForm','f=>f.checkValidity()')
    page.fill('#designSeed','20001')
    assert save('#designBrief') == evidence['result']['brief']
    altered = generate()
    assert altered == cli('--validation-seed','20001')
    assert altered['receipt'] != evidence['receipt']
    assert page.locator('#designScores strong').first.inner_text() == '6'
    assert altered['result']['candidates'] == evidence['result']['candidates']
    assert save('#designResults article:first-child button:nth-child(2)') == json.loads(
        (root/'examples/ember.expedition.json').read_bytes())
    page.fill('#briefForm [name=budget]','2')
    page.fill('#briefForm [name=seed]','10')
    failed = generate()['result']
    assert failed['candidates'] == [] and failed['selected'] is None
    assert 'Validation skipped' in text('#designStatus')
    assert 'Repair of 1' in text('#designResults') and 'NO_CLEAR' in text('#designResults')
    assert page.locator('#designOpinion').count() == cards.count() == 0
    page.fill('#briefForm [name=seed]','0')
    assert generate()['result']['selected']['trial'] == 1
    page.keyboard.press('Escape')
    assert save('#wcSave') == initial
    assert not errors, errors
    page.close()
    print('Second Opinion passed',path.name,'· CLI receipts, disjoint seeds, failed repair, recovery and 0 HTTP requests')
