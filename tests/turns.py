"""Paired decisions, linked maps and isolated Combat Lab branches."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def turns(browser,path):
    page = browser.new_page(offline=True,viewport={'width':1440,'height':900})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('request',lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(7000)
    page.goto(path.as_uri())
    click = page.click
    text = page.inner_text

    def save(button):
        with page.expect_download() as result:
            click(button)
        return result.value.path().read_bytes()

    # Seed Last fight before opening any branch.
    click('#combat')
    click('#lab [data-lab="."]')
    previous = save('#saveLab')
    click('#labClose')
    click('#openProving')
    page.wait_for_selector('#pgStage:enabled',timeout=16000)
    assert page.input_value('#pgSeed') == '208'
    assert page.input_value('#pgTurn') == '69'
    before,after = save('#pgBefore'),save('#pgAfter')
    original,trial = map(json.loads,[before,after])
    assert trial['actions'].startswith(original['actions'])
    assert page.locator('#pgTimeline').count(), 'Missing linked timeline for the shared reload at turn 69'
    report = save('#pgSave')

    def seek(turn):
        page.fill('#pgTurn',str(turn))
        assert page.input_value('#pgTurn') == str(turn)

    def fingerprint():
        canvases = page.eval_on_selector_all('#pgCompare canvas','items=>items.map(c=>c.toDataURL())')
        return (text('#pgPair'),text('#pgInsight'),[hashlib.sha256(c.encode()).digest() for c in canvases])

    def tile(x,y):
        # Use the rendered dimensions so hit testing also runs on the narrow layout.
        box = page.locator('#pgLeft').bounding_box()
        page.mouse.click(box['x']+(28+30*(x+.5))*box['width']/(29*30+40),
                         box['y']+(28+30*(y+.5))*box['height']/(19*30+40))

    def moment(button,turn,detail):
        click(button)
        assert page.input_value('#pgTurn') == str(turn)
        assert detail in text(button)

    assert 'First affected · (4, 8)' in text('#pgTile')
    assert 'Both agents · Reload Swift' in text('#pgInsight')
    assert '#5 charged at T68 and hit for 22 (43 → 21 HP)' in text('#pgInsight')
    assert '6.08 tiles · range 7 · −22 HP' in text('#pgLeftSight')
    assert '6.08 tiles · range 5 · Out of range' in text('#pgRightSight')
    expected = fingerprint()
    page.screenshot(path=root/'build'/'deciding-turn.png')
    moment('#pgState',0,'#5 · HP 70 / 115')
    moment('#pgOutcome',92,'lost T72 · 0 HP / won T92 · 68 HP')
    assert page.is_disabled('#pgLeftBranch') and page.is_disabled('#pgRightBranch')
    assert 'Final frame' in text('#pgLeftEvent')
    moment('#pgCommand',73,'Trial only · Swift → #5')
    assert 'Same commands through T72' in text('#pgInsight')
    assert page.is_disabled('#pgLeftBranch') and page.is_enabled('#pgRightBranch')
    assert 'T72' in text('#pgLeftEvent')
    seek(72)
    assert '−21 HP' in text('#pgLeftSight')
    assert page.is_disabled('#pgLeftBranch')
    moment('#pgResponse',68,'#5 · charge 1 / 0')
    assert 'Charging · 1' in text('#pgLeftSight')
    click('#pgPrev')
    assert 'Blocked (5, 6) · Cover 1/4' in text('#pgLeftSight')
    page.screenshot(path=root/'build'/'deciding-cover.png')
    tile(4,8)
    assert page.input_value('#pgTurn') == '68'
    tile(4,8)
    assert fingerprint() == expected
    click('#pgTimeline')
    assert page.input_value('#pgTurn') == '46'
    moment('#pgDiff',69,'HP 21 / 43')
    assert fingerprint() == expected
    seek(65)
    click('#pgPlay')
    page.wait_for_function("""()=>{
        if(document.querySelector('#pgTurn').value!=='69')return false;
        document.querySelector('#pgPlay').click();
        return true;
    }""")
    assert text('#pgPlay') == 'Play' and fingerprint() == expected

    # Both sides are playable and a two-character shot still occupies one turn.
    seek(70)
    for side,run,hp in [('Left',original,21),('Right',trial,43)]:
        click('#pg'+side+'Branch')
        assert page.is_hidden('#lastFight')
        assert 'TURN 70' in text('#round') and text('#life') == str(hp)+' HP'
        branch = json.loads(save('#saveLab'))
        assert branch == dict(run,actions=run['actions'][:80])
        assert branch['actions'].endswith('s4')
        click('#lab [data-lab="."]')
        assert json.loads(save('#saveLab')) == dict(branch,actions=branch['actions']+'.')
        click('#labClose')
        assert page.input_value('#pgTurn') == '70'
        assert save('#pgBefore') == before and save('#pgAfter') == after
        assert save('#pgSave') == report
    page.set_viewport_size({'width':390,'height':844})
    click('#pgDiff')
    page.locator('#pgPair').evaluate("el=>el.scrollIntoView({block:'start'})")
    assert page.eval_on_selector('#proving','d=>d.scrollWidth<=d.clientWidth')
    page.screenshot(path=root/'build'/'deciding-mobile.png')
    tile(5,8)
    assert page.input_value('#pgTurn') == '67'
    page.set_viewport_size({'width':1440,'height':900})
    page.select_option('#pgSeed','207')
    moment('#pgCommand',73,'Move N / Swift → #5')
    page.set_input_files('#pgFile',dict(name='original.json',mimeType='application/json',
                                       buffer=json.dumps(original['layout']).encode()))
    page.wait_for_selector('#pgSave:enabled')
    page.select_option('#pgSeed','208')
    for id in ('State','Response','Diff','Command'):
        assert page.is_disabled('#pg'+id)
    assert 'Same commands' in text('#pgCommand')
    assert save('#pgBefore') == save('#pgAfter') == before
    seek(69)
    assert text('#pgLeftEvent') == text('#pgRightEvent')
    assert fingerprint()[2][0] == fingerprint()[2][1]
    click('#pgClose')
    assert json.loads(save('#dirSave')) == original['layout']
    click('#directorBox [aria-label="Close director"]')
    click('#combat')
    click('#lastFight')
    assert save('#saveLab') == previous
    assert not errors, errors
    page.close()
    print('Deciding Turn passed',path.name,'· paired playback, seek, two branches, self comparison and 0 HTTP requests')
