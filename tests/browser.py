"""End-to-end offline coverage. Uses Python Playwright with the runner's Chrome."""
import json
import base64
import hashlib
import subprocess
import sys
import zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from tempfile import TemporaryDirectory
from threading import Thread
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
from offline_pair import coord as tile_coord, paired_launch
from repair import repair_bench
from drafting import drafting_table
from projects import projects
from graph import graph
from turns import turns
from opinion import opinion
from workbench import workbench
from interchange import interchange
from terrain import terrain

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
    coord = partial(tile_coord, page)
    def debrief():
        page.click('#openDebrief')
        page.wait_for_selector('#dbReport:enabled')
        assert page.input_value('#dbRun')=='101'
        assert '10 / 24' in page.inner_text('#dbRate')
        assert '900 HP' in page.inner_text('#dbTiles')
        assert page.get_attribute('#dbHeat','aria-pressed')=='true'
        assert page.input_value('#dbRange')=='5'
        assert page.locator('#dbRun option').count()==25
        assert 'Swift → runner #4 · 24 damage' in page.inner_text('#dbEvent')
        assert 'Incoming · runner #4 −16 HP' in page.inner_text('#dbEvent')
        capture('debrief')
        page.click('#dbNext')
        page.click('#dbTiles button:first-child')
        assert page.input_value('#dbRange')=='5'
        # The red cell at (24,7) selects the first agent hit at that tile.
        px,py=page.eval_on_selector('#dbMap','''c=>{
          const s=Math.min((c.width-60)/29,(c.height-56)/19);
          return [(c.width/2+6+10*s)*c.clientWidth/c.width,
                  (c.height/2+6-2*s)*c.clientHeight/c.height];
        }''')
        page.locator('#dbMap').click(position={'x':px,'y':py})
        assert page.input_value('#dbRun')=='102' and page.input_value('#dbRange')=='28'
        page.select_option('#dbRun','105')
        page.click('#dbHeat')
        assert page.get_attribute('#dbHeat','aria-pressed')=='false'
        page.locator('#dbRange').press('End')
        assert page.is_disabled('#dbResume')
        page.click('#dbPlay')
        page.wait_for_function("document.querySelector('#dbRange').value>0 && document.querySelector('#dbRange').value<90")
        page.click('#dbPlay')
        page.click('#dbPrev')
        page.click('#dbHit')
        assert 'HP' in page.inner_text('#dbEvent')
        with page.expect_download() as result:
            page.click('#dbReport')
        data=json.loads(result.value.path().read_text())
        assert data['format']=='le-debrief/1' and data['summary']['status']=='won'
        assert data['comparison']['wins']==10
        with page.expect_download() as fight:
            page.click('#dbSave')
        assert json.loads(fight.value.path().read_text())==data['recording']
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#debrief','d=>d.scrollWidth<=d.clientWidth')
        capture('mobile-debrief')
        page.keyboard.press('Escape')
        page.wait_for_selector('#debrief',state='hidden')
        assert 'TURN 0' in page.inner_text('#round')
        page.set_viewport_size({'width':1440,'height':900})
        page.set_input_files('#labFile',root/'examples/cinder.combat.json')
        page.wait_for_selector('#result')
        page.click('#reviewFight')
        page.wait_for_selector('#dbReport:enabled')
        assert page.input_value('#dbRun')=='0'
        assert page.is_disabled('#dbResume')
        page.click('#dbHit')
        assert page.input_value('#dbRange')=='6'
        assert 'heavy #3' in page.inner_text('#dbEvent') and '56 HP' in page.inner_text('#dbHP')
        capture('debrief-hit')
        page.click('#dbPrev')
        page.click('#dbResume')
        assert 'TURN 5' in page.inner_text('#round')
        page.keyboard.press('d')
        assert '100 HP' in page.inner_text('#life')
        with page.expect_download() as branch:
            page.click('#saveLab')
        assert json.loads(branch.value.path().read_text())['actions']=='NNNNt3E'
        page.click('#restoreFight')
        assert 'EXIT REACHED' in page.inner_text('#result')
        with page.expect_download() as restored:
            page.click('#saveLab')
        assert json.loads(restored.value.path().read_text())==json.loads((root/'examples/cinder.combat.json').read_text())
        page.click('#labClose')
        page.wait_for_selector('#lab',state='hidden')

    def pathfinder():
        page.click('#openPaths')
        page.wait_for_selector('#pfSave:enabled')
        assert page.locator('#pfRoutes button').count()==4
        assert 'Low exposure' in page.inner_text('#pfRoutes [aria-pressed=true]')
        assert '21 / 24' in page.inner_text('#pfRoutes [aria-pressed=true]')
        page.click('#pfPeak')
        assert int(page.input_value('#pfStep'))>0
        capture('pathfinder')
        page.click('#pfRoutes button:first-child')
        assert '10 / 24' in page.inner_text('#pfRoutes [aria-pressed=true]')
        r=page.locator('#pfMap').bounding_box()
        page.mouse.click(r['x']+r['width']*80/972,r['y']+r['height']*464/652)
        page.wait_for_function("document.querySelector('#pfPin').innerText==='Via 1, 13'")
        assert '14 / 24' in page.inner_text('#pfRoutes [aria-pressed=true]')
        with page.expect_download() as walk:
            page.click('#pfWalk')
        with page.expect_download() as report:
            page.click('#pfSave')
        run=json.loads(walk.value.path().read_text())
        paths=json.loads(report.value.path().read_text())
        assert run['format']=='le-run/1' and paths['format']=='le-paths/1'
        assert run['plan']==paths['routes'][0]['route']
        assert run['route']==paths['routes'][-1]['route'] and len(run['route'])==82
        page.select_option('#pfMode','avoid')
        page.fill('#pfX','14')
        page.fill('#pfY','16')
        page.click('#pfSet')
        assert 'No complete route' in page.inner_text('#pfNote')
        assert 'Via 1, 13' in page.inner_text('#pfPin')
        page.fill('#pfY','12')
        page.click('#pfSet')
        page.wait_for_function("document.querySelector('#pfPin').innerText==='Avoid 14, 12'")
        page.click('#pfClear')
        page.wait_for_selector('#pfSave:enabled')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#paths','d=>d.scrollWidth<=d.clientWidth')
        capture('mobile-pathfinder')
        page.set_viewport_size({'width':1440,'height':900})
        page.click('#pfFollow')
        assert 'Low exposure' in page.inner_text('#labSource')
        page.keyboard.press('w')
        assert 'NEXT A' in page.inner_text('#mission')
        page.keyboard.press('w')
        assert 'off route' in page.inner_text('#labSource')
        page.click('#restoreFight')
        assert 'TURN 0' in page.inner_text('#round')
        assert page.evaluate("document.querySelector('#lab').contains(document.activeElement)")
        page.keyboard.press('w')
        assert 'TURN 1' in page.inner_text('#round')
        page.click('#planFight')
        page.wait_for_selector('#pfWatch:enabled')
        page.select_option('#pfSeed','104')
        page.click('#pfWatch')
        page.wait_for_function("document.querySelector('#round').innerText.includes('TURN 2 ')")
        page.click('#labDemo')
        assert 'Low exposure' in page.inner_text('#labSource')
        with page.expect_download() as demo:
            page.click('#saveLab')
        commands=json.loads(demo.value.path().read_text())['actions']
        assert commands.startswith('NW'),commands
        page.click('#restoreFight')
        assert 'TURN 1' in page.inner_text('#round')
        page.click('#labClose')
        page.wait_for_selector('#lab',state='hidden')

    def proving_ground():
        original=json.loads((root/'examples/cinder.director.json').read_text())
        def download(button):
            with page.expect_download() as f:
                page.click(button)
            return json.loads(f.value.path().read_text())
        def compare(layout):
            page.set_input_files('#pgFile',{'name':'challenger.json','mimeType':'application/json',
                'buffer':json.dumps(layout).encode()})
        page.click('#openProving')
        page.wait_for_selector('#pgStage:enabled',timeout=16000)
        assert 'Drone 5' in page.inner_text('#pgChange')
        assert '40.0 → 26.7' in page.inner_text('#pgWorst')
        assert page.input_value('#pgSeed')=='208'
        assert page.input_value('#pgTurn')=='69'
        assert page.locator('#pgRoutes button').count()==4
        capture('proving-ground')
        report=download('#pgSave')
        assert report['format']=='le-proving/1' and report['layout']==original
        assert report['search']['candidates']==26 and report['simulations']==1488
        before,after=download('#pgBefore'),download('#pgAfter')
        assert before['layout']==original and after['layout']==report['proposed']
        assert before['actions']!=after['actions']
        page.click('#pgPrev')
        assert page.input_value('#pgTurn')=='68'
        page.click('#pgDiff')
        assert page.input_value('#pgTurn')=='69'
        page.click('#pgPlay')
        page.wait_for_function("document.querySelector('#pgTurn').valueAsNumber>69")
        page.click('#pgPlay')
        page.fill('#pgTurn',page.get_attribute('#pgTurn','max'))
        assert 'lost' in page.inner_text('#pgLeftHp') and 'won' in page.inner_text('#pgRightHp')
        page.click('#pgRoutes button:last-child')
        assert 'Outer route' in page.inner_text('#pgDetail')
        page.select_option('#pgSeed','221')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#proving','d=>d.scrollWidth<=d.clientWidth')
        capture('mobile-proving-ground')
        page.set_viewport_size({'width':1440,'height':900})
        page.select_option('#pgGoal','35')
        page.wait_for_selector('#pgSave:enabled',timeout=16000)
        assert page.locator('#pgRoutes button').count()==5
        page.select_option('#pgGoal','65')
        page.wait_for_selector('#pgSave:enabled',timeout=16000)
        compare(dict(original,base='0'*64))
        page.wait_for_selector('#pgStatus.bad')
        assert 'different map' in page.inner_text('#pgStatus')
        assert page.is_disabled('#pgStage') and page.is_disabled('#pgSave')
        compare(original)
        page.wait_for_selector('#pgSave:enabled')
        assert page.is_disabled('#pgStage') and page.is_disabled('#pgDiff')
        compare(report['proposed'])
        page.wait_for_selector('#pgStage:enabled')
        assert download('#pgSave')['validation']==report['validation']
        page.click('#pgStage')
        assert download('#dirSave')==report['proposed']
        page.click('#dirUndo')
        assert download('#dirSave')==original
        page.click('#dirClear')
        page.click('#dirProve')
        page.wait_for_selector('#pgSave:enabled')
        assert page.is_disabled('#pgStage')
        assert download('#pgSave')['layout']['units']==[]
        page.click('#pgClose')
        page.click('#dirUndo')
        page.click('#dirProve')
        page.click('#pgClose')
        assert download('#dirSave')==original
        page.keyboard.press('Escape')
        page.wait_for_selector('#directorBox',state='hidden')
        assert 'Applied' not in page.inner_text('#director')

    def combat():
        proving_ground()
        pathfinder()
        debrief()
        assert page.evaluate("new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length")
        page.click('#combat')
        page.wait_for_selector('#lab')
        assert 'Standard preview' in page.inner_text('#labSource')
        page.wait_for_function("document.querySelector('#weapon').naturalWidth===800")
        assert 'NEXT W' in page.inner_text('#mission')
        page.click('#guide')
        assert 'NEXT' not in page.inner_text('#mission')
        page.click('#guide')
        for key in 'wwwwf':
            page.keyboard.press(key)
        assert 'TURN 4' in page.inner_text('#round') and 'hit in 1' in page.inner_text('#contacts')
        page.click('#tune')
        page.wait_for_selector('#acceptTune')
        assert '10 → 18' in page.inner_text('#analysis')
        capture('combat')
        with page.expect_download() as balance:
            page.click('#saveTune')
        report=json.loads(Path(balance.value.path()).read_text())
        assert report['trials']==1488 and report['after']['settings']=={'power':60,'armour':120}
        page.keyboard.press('2')
        page.click('#battle')
        assert '1 DOWN' in page.inner_text('#round') and '3 / 4' in page.inner_text('#rounds')
        page.keyboard.press('r')
        assert '4 / 3' in page.inner_text('#rounds') and '56 HP' in page.inner_text('#life')
        with page.expect_download() as event:
            page.click('#saveLab')
        run=json.loads(Path(event.value.path()).read_text())
        assert run['actions']=='NNNNt3q'
        page.click('#acceptTune')
        assert '120%' in page.inner_text('#currentTune') and 'TURN 0' in page.inner_text('#round')
        page.set_input_files('#labFile',event.value.path())
        page.wait_for_function("document.querySelector('#life').innerText==='56 HP'")
        page.set_input_files('#labFile',root/'examples/cinder.plan.json')
        page.wait_for_function("document.querySelector('#labFeedback').innerText.includes('Invalid')")
        assert '56 HP' in page.inner_text('#life')
        page.set_input_files('#labFile',root/'examples/cinder.combat.json')
        page.wait_for_selector('#result')
        assert 'EXIT REACHED' in page.inner_text('#result')
        page.click('#labDemo')
        page.wait_for_function("document.querySelector('#contacts button')!==null")
        page.click('#labDemo')
        page.click('#resetLab')
        for key in 'wwww......':
            page.keyboard.press(key)
        assert 'SIGNAL LOST' in page.inner_text('#result')
        page.click('#resetLab')
        page.set_viewport_size({'width':390,'height':844})
        for _ in range(4):
            page.click('#commands [data-lab=w]')
        page.click('#commands [data-lab=f]')
        assert page.eval_on_selector('#lab','d=>d.scrollWidth<=d.clientWidth')
        assert 'hit in 1' in page.text_content('#incoming')
        capture('mobile-combat')
        page.click('#labClose')
        page.set_viewport_size({'width':1440,'height':900})
        page.click('#director')
        page.click('#dirFight')
        page.wait_for_selector('#lab')
        assert 'Applied Director' in page.inner_text('#labSource')
        page.keyboard.press('Escape')
        page.wait_for_selector('#lab',state='hidden')

    def director():
        page.click('#director')
        page.wait_for_selector('#directorBox')
        assert 'Peak 73' in page.inner_text('#dirPeak')
        assert 'Ambush 1' in page.inner_text('#dInfo')
        capture('director')
        page.click('#shelter')
        page.fill('#dirStep','2')
        assert '2 screened' in page.inner_text('#dInfo')
        capture('cover')
        page.click('#dirGo')
        page.wait_for_function("document.querySelector('#dirStep').valueAsNumber>2")
        page.click('#dirGo')
        page.click('#dirPeak')
        with page.expect_download() as f:
            page.click('#dirReport')
        report=json.loads(f.value.path().read_text())
        assert report['grid'][12][16]['score']==73
        assert report['layout']==json.loads((root/'examples/cinder.director.json').read_text())
        page.click('#dirClear')
        def tile(x,y):
            r=page.locator('#dMap').bounding_box()
            s=min((r['width']-36)/29,(r['height']-32)/19)
            page.mouse.click(r['x']+r['width']/2+6+(x-14)*s,r['y']+r['height']/2+6+(y-9)*s)
        page.click('[data-mode=place]')
        tile(14,16)
        assert 'plain floor' in page.inner_text('#dNotice')
        tile(2,2)
        page.click('[data-mode=extend]')
        tile(5,2)
        assert '4 tiles' in page.inner_text('#roster')
        page.click('[data-mode=zone]')
        tile(22,4)
        tile(23,5)
        with page.expect_download() as f:
            page.click('#dirSave')
        layout=json.loads(f.value.path().read_text())
        assert layout['zones']==[[22,4,2,2]]
        assert layout['units'][0]['path']==[[2,2],[3,2],[4,2],[5,2]]
        page.click('#roster button:first-child')
        page.select_option('#dWake','1')
        assert 'Z1' in page.inner_text('#roster')
        page.click('#roster button:last-child')
        page.click('#removeUnit')
        assert 'Z1' not in page.inner_text('#roster')
        assert '0 zones' in page.inner_text('#rosterTitle')
        page.click('#dirUndo')
        assert 'Z1' in page.inner_text('#roster')
        page.click('#dirAI')
        page.click('#copyD')
        assert 'le-director/1' in page.input_value('#dText') and 'Compiled map' in page.input_value('#dText')
        page.fill('#dText',json.dumps(dict(layout,base='bad')))
        page.click('#dPreview')
        assert 'different map' in page.inner_text('#dError')
        page.fill('#dText',json.dumps(report['layout']))
        page.click('#dPreview')
        assert '5 enemies' in page.inner_text('#rosterTitle')
        page.select_option('#intensity','light')
        page.click('#suggest')
        assert '2 enemies' in page.inner_text('#rosterTitle')
        page.set_input_files('#dirFile',root/'examples/cinder.director.json')
        page.wait_for_function("document.querySelector('#rosterTitle').innerText.includes('5 enemies')")
        page.click('#dirApply')
        page.wait_for_selector('#game')
        for k in 'wwwweww':
            page.keyboard.press(k)
        assert '6 steps' in page.inner_text('#hud')
        capture('drones')
        assert page.evaluate('currentPlayer.triggers')==[6]
        # Face east at (16,12). N E N E E E E E crosses ambush 2.
        for k in 'awawwwww':
            page.keyboard.press(k)
        assert page.evaluate('currentPlayer.triggers')==[6,14]
        page.keyboard.press('s')
        page.keyboard.press('w')
        assert page.evaluate('currentPlayer.triggers')==[6,14]
        page.click('#restart')
        assert page.evaluate('currentPlayer.triggers')==[]
        for k in 'wwwweww':
            page.keyboard.press(k)
        page.click('#back')
        page.click('#director')
        page.select_option('#dirRoute','last')
        assert '6 / 6' in page.inner_text('#dTime')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_function("document.querySelector('#directorBox').scrollWidth<=document.querySelector('#directorBox').clientWidth")
        capture('mobile-director')
        page.keyboard.press('Escape')
        page.set_viewport_size({'width':1440,'height':900})
        page.fill('#name','Different map')
        page.press('#name','Enter')
        assert 'Applied' not in page.inner_text('#director')
        page.click('#undo')
        assert 'Applied' in page.inner_text('#director')
    def run_review():
        page.click('#runs')
        page.wait_for_selector('#runPanel')
        assert 'Example' in page.inner_text('#runHeading')
        assert '6 steps saved' in page.inner_text('#runEvents')
        assert 'Skipped checkpoint (9, 2)' in page.inner_text('#runEvents')
        assert 'Cinder Exchange' in page.inner_text('#runNote')
        capture('playtester')
        page.click('[data-kind=backtrack]')
        assert 'Step 2 / 16' in page.inner_text('#moveInfo')
        page.click('#nextMove')
        assert 'Step 3 / 16' in page.inner_text('#moveInfo')
        page.keyboard.press('Escape')
        page.click('#play')
        assert page.is_disabled('#inspect')
        page.keyboard.press('w')
        page.click('[data-key=s]')
        page.click('#inspect')
        page.wait_for_selector('#runPanel')
        assert 'manual / Partial' in page.inner_text('#runContext')
        assert page.is_disabled('#pinRun')
        with page.expect_download() as event:
            page.click('#saveRun')
        run=json.loads(event.value.path().read_text())
        assert run['route']=='NS' and len(run['plan'])==76
        page.keyboard.press('Escape')
        assert page.is_visible('#game')
        page.click('#back')
        page.click('#runs')
        page.wait_for_selector('#runPanel')
        def upload(value):
            page.set_input_files('#runFile',{'name':'trace.run.json','mimeType':'application/json',
                                             'buffer':json.dumps(value).encode()})
        upload(dict(run,base='0'*64))
        page.wait_for_selector('#runError')
        assert 'different map revision' in page.inner_text('#runError')
        assert 'manual / Partial' in page.inner_text('#runContext')
        upload(dict(run,route='NS'*20))
        page.wait_for_selector('#nextPage:enabled')
        page.click('#nextPage')
        assert '25–' in page.inner_text('#eventCount')
        page.click('#prevPage')
        assert '1–24' in page.inner_text('#eventCount')
        upload(dict(run,route='NS'+run['plan']))
        page.wait_for_selector('#pinRun:enabled')
        assert 'manual / Complete' in page.inner_text('#runContext')
        page.click('#pinRun')
        assert '78-step plan' in page.inner_text('#runNote')
        page.keyboard.press('Escape')
        page.click('#play')
        assert 'Pinned' in page.inner_text('#recording')
        page.click('#auto')
        page.wait_for_selector('#inspect:enabled')
        page.keyboard.press('s')
        page.click('#inspect')
        page.wait_for_selector('#runPanel')
        assert 'mixed / Partial' in page.inner_text('#runContext')
        with page.expect_download() as event:
            page.click('#saveAnalysis')
        review=json.loads(event.value.path().read_text())
        assert review['planned']==78 and review['delta'] is None
        page.click('#clearPlan')
        page.keyboard.press('Escape')
        page.click('#back')
    def architect():
        run_review()
        translate()
        page.click('#architect')
        page.wait_for_selector('#properties')
        assert 'Exit gallery' in page.inner_text('#roomList')
        page.click('#demo')
        page.wait_for_selector('#apply:enabled')
        assert '9 tile changes' in page.inner_text('#summary')
        assert '72 steps' in page.inner_text('#newStats')
        assert '76 steps' in page.inner_text('#oldStats')
        patch = page.input_value('#json')
        assert json.loads(patch)==json.loads((root/'examples/annex.patch.json').read_text())
        capture('architect')
        with page.expect_download() as event:
            page.click('#savePatch')
        assert json.loads(event.value.path().read_text())==json.loads(patch)
        invalid=json.loads(patch)
        invalid['ops']=[['tile',14,16,'#']]
        page.fill('#json',json.dumps(invalid))
        page.wait_for_function("document.querySelector('#feedback').textContent.includes('Resolve the failed checks')")
        assert page.is_disabled('#apply')
        page.fill('#json',patch)
        page.wait_for_selector('#apply:enabled')
        page.click('#apply')
        assert '72' in page.inner_text('#metrics')
        page.click('#edit')
        page.fill('#json',patch)
        page.wait_for_function("document.querySelector('#feedback').textContent.includes('Stale')")
        assert page.is_disabled('#apply')
        page.keyboard.press('Escape')
        page.click('#undo')
        assert '76' in page.inner_text('#metrics')
        with page.expect_download() as event:
            page.click('#plan')
        assert json.loads(event.value.path().read_text())==json.loads((root/'examples/cinder.plan.json').read_text())
        page.click('#redo')
        assert '72' in page.inner_text('#metrics')
        page.click('#architect')
        page.select_option('#roomList','9')
        page.fill('#roomName','Annex East')
        page.wait_for_selector('#apply:enabled')
        assert '0 tile changes' in page.inner_text('#summary')
        page.click('#apply')
        with page.expect_download() as event:
            page.click('#export')
        assert json.loads(event.value.path().read_text())['rooms'][9][4]=='Annex East'
        page.click('#undo')
        page.click('#undo')
        assert '76' in page.inner_text('#metrics')
    def translate():
        page.click('#translate')
        href=page.get_attribute('#launch','href')
        assert href.startswith('https://qsolkcb.github.io/PhaseOne/relay.html#le=')
        data=json.loads(base64.b64decode(href.split('#le=')[1],validate=True))
        assert len(data['route'])==76 and data['spawn']==[29000,33000,'N']
        capture('translator')
        with page.expect_download() as event:
            page.click('#saveTarget')
        assert json.loads(event.value.path().read_text())==data
        assert page.input_value('#exStep')=='0'
        page.click('#exNext')
        assert 'B open' in page.inner_text('#exMask') and 'Exit locked' in page.inner_text('#exMask')
        page.click('#exNext')
        assert 'Exit open' in page.inner_text('#exMask')
        page.click('#exRotate')
        for fmt,ext in [('godot','tscn'),('three','mjs'),('glb','glb')]:
            with page.expect_download() as event:
                page.click(f'[data-format="{fmt}"]')
            assert event.value.suggested_filename=='cinder-exchange.'+ext
            blob=event.value.path().read_bytes()
            cmd=[shutil.which('bun') or 'node',root/'cli/level-edit.cjs','export',
                 root/'examples/cinder.plan.json','--format',fmt,'--asset']
            assert blob==subprocess.check_output(cmd)
            assert hashlib.sha256(blob).hexdigest()==page.get_attribute('#exReceipt','title')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#translator','e=>e.scrollWidth<=e.clientWidth')
        capture('mobile-export')
        page.set_viewport_size({'width':1440,'height':900})
        page.keyboard.press('Escape')
    def survey():
        repair_bench(page, capture)
        assert 'Survey passed' in page.inner_text('#status')
        page.click('#examples')
        page.click('#samples button:last-child')
        assert 'Rule failed' in page.inner_text('#status')
        assert page.is_disabled('#translate')
        assert '14-step route' in page.inner_text('#checks')
        page.locator('.proof').last.click()
        assert '(9, 5)' in page.inner_text('#step')
        page.locator('#scrub').press('ArrowRight')
        assert '(10, 5)' in page.inner_text('#step')
        capture('survey')
        with page.expect_download() as event:
            page.click('#report')
        result=json.loads(event.value.path().read_text())
        assert result['checks'][2]['witness']['coordinates'][7]==[9,5]
        page.mouse.click(*coord(9,5,19,11))
        page.wait_for_function("document.querySelector('#status').innerText.includes('passed')")
        assert page.is_hidden('#trace')
        assert '20' in page.inner_text('#metrics')
        with page.expect_download() as event:
            page.click('#plan')
        painted=json.loads(event.value.path().read_text())
        assert painted['rooms'][2][4]=='Valve house'
        assert [9,5,'#'] in painted['marks']
        assert painted['links']==json.loads((root/'examples/bypass.plan.json').read_text())['links']
        page.fill('#minimum','21')
        page.press('#minimum','Enter')
        assert 'Rule failed' in page.inner_text('#status')
        assert page.is_disabled('#translate')
        page.click('#undo')
        assert page.input_value('#minimum')=='20'
        page.click('#room')
        page.mouse.move(*coord(5,7,19,11))
        page.mouse.down()
        page.mouse.move(*coord(4,6,19,11),steps=4)
        page.mouse.up()
        page.wait_for_selector('button[aria-label^="Remove Room 2"]')
        page.click('#checkpoint')
        page.mouse.click(*coord(8,2,19,11))
        page.wait_for_selector('button[aria-label^="Remove Checkpoint 2"]')
        with page.expect_download() as event:
            page.click('#export')
        rules=json.loads(event.value.path().read_text())['survey']
        assert rules['optionalRooms'][-1]==[4,6,2,2]
        assert rules['checkpoints'][-1]==[8,2]
        page.click('button[aria-label^="Remove Checkpoint 2"]')
        page.click('button[aria-label^="Remove Room 2"]')
        assert 'Survey passed' in page.inner_text('#status')
        page.click('#edit')
        page.fill('#json','{"format":"le/1","name":"Detour","rows":["#######","#S...E#","#.....#","#######"],"survey":{"checkpoints":[[3,1]]}}')
        assert '6-step route' in page.inner_text('#feedback')
        page.click('#apply')
        page.click('.proof')
        page.click('#play')
        page.click('#auto')
        page.wait_for_selector('#banner',state='visible')
        assert '6 steps' in page.inner_text('#banner')
        page.click('#back')

    def evolution(tag):
        def download(button):
            with page.expect_download() as file:
                page.click(button)
            return json.loads(file.value.path().read_bytes())

        # Campaign exercises repeated downloads, dialog focus and viewport changes.
        # Start Evolution in a fresh document on both Pages and file://.
        page.reload()
        page.wait_for_function("document.querySelector('#status').innerText.includes('Survey passed')")
        original=json.loads((root/'examples/cinder.plan.json').read_text())
        assert page.evaluate('() => current') == original
        page.click('#openEvolution')
        page.wait_for_selector('#evOutput',timeout=25000)
        report=download('#evReport')
        cli=[shutil.which('bun') or 'node',root/'cli/level-edit.cjs','evolve','-','--raw']
        assert report==json.loads(subprocess.check_output(cli,input=json.dumps(original).encode()))
        assert report['simulations']==1176 and len(report['finalists'])==6
        page.click('#evList button:first-child')
        assert page.is_disabled('#evStage')
        page.click('#evList [data-id="20"]')
        page.click('#evRoutes button:last-child')
        assert 'Outer route' in page.inner_text('#evRoute')
        chosen=next(r['layout'] for r in report['finalists'] if r['id']==20)
        assert download('#evSave')==chosen
        assert page.locator('#evAgent option').count()==24
        seed=int(page.input_value('#evAgent'))
        pos=seed-report['validation']['first']
        trial=next(r for r in report['finalists'] if r['id']==20)
        for row,button in [(report['finalists'][0],'#evBefore'),(trial,'#evAfter')]:
            fight=download(button)
            assert fight['layout']==row['layout']
            request=dict(api='1.0.0',op='combat',map=original,combat=fight)
            command=[*cli[:2],'request','-','--raw']
            replay=json.loads(subprocess.check_output(command,input=json.dumps(request).encode()))
            assert replay['player']['status']==row['validation']['rows'][-1]['outcomes'][pos]
        capture(tag+'-evolution')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#evolution','d=>d.scrollWidth<=d.clientWidth')
        capture(tag+'-evolution-mobile')
        page.set_viewport_size({'width':1440,'height':900})
        page.click('#evStage')
        assert download('#dirSave')==chosen
        page.click('#dirUndo')
        assert download('#dirSave')==report['finalists'][0]['layout']
        page.click('#dirClear')
        page.click('#dirEvolve')
        page.wait_for_selector('#evOutput')
        assert page.is_disabled('#evStage') and download('#evReport')['evaluated']==1
        page.click('#evClose')
        page.click('#dirUndo')
        page.evaluate("""()=>{
            document.querySelector('#dirEvolve').click();
            document.querySelector('#evStop').click();
        }""")
        assert 'Cancelled' in page.inner_text('#evStatus') and page.is_hidden('#evOutput')
        page.fill('#evGenerations','1')
        page.fill('#evPace','15')
        page.click('#evRun')
        page.wait_for_selector('#evOutput',timeout=25000)
        changed=download('#evReport')
        assert changed['pace']==15 and changed['evaluated']==9
        page.keyboard.press('Escape')
        page.keyboard.press('Escape')
        assert download('#plan')==original

    def factory(tag):
        page.click('#openFactory')
        assert page.input_value('#name')=='Cinder Exchange'
        def download(button):
            with page.expect_download() as f:
                page.click(button)
            return json.loads(f.value.path().read_bytes())
        job=download('#fxJob')
        assert job==json.loads((root/'examples/factory.json').read_bytes())
        page.click('#fxRun')
        page.wait_for_selector('#fxReport:enabled',timeout=25000)
        first=download('#fxReport')
        assert first['stats']['workers']==2
        assert first['result']['summary']['agents']==288
        line=[shutil.which('bun') or 'node',root/'cli/level-edit.cjs','factory','run','-']
        reference=json.loads(subprocess.check_output(line,input=json.dumps(job).encode()))
        assert first['result']==reference['result']
        page.click('#fxList button:nth-child(2)')
        selected=first['result']['rows'][1]
        assert download('#fxSave')==selected['map']
        assert download('#fxLayout')==selected['layout']
        capture(tag+'-factory')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#factory','d=>d.scrollWidth<=d.clientWidth')
        capture(tag+'-factory-mobile')
        page.set_viewport_size({'width':1440,'height':900})
        page.click('#fxLoad')
        assert page.input_value('#name')==selected['map']['name']
        page.click('#undo')
        assert page.input_value('#name')=='Cinder Exchange'
        page.click('#openFactory')
        page.select_option('#fxMode','simulate')
        page.fill('#fxCount','10')
        page.fill('#fxAgents','10')
        # Pause on a completed row. Clicking immediately can stop before the job digest is ready.
        page.evaluate("""()=>{
            const state=document.querySelector('#fxState');
            const observer=new MutationObserver(()=>{
                if(state.textContent.startsWith('Running')){
                    observer.disconnect();
                    document.querySelector('#fxPause').click();
                }
            });
            observer.observe(state,{childList:true});
            document.querySelector('#fxRun').click();
        }""")
        page.wait_for_function("document.querySelector('#fxRun').innerText==='Resume'",timeout=20000)
        partial=download('#fxReport')
        assert 0 < len(partial['result']['rows']) < 10
        page.click('#fxRun')
        page.wait_for_selector('#fxReport:enabled',timeout=20000)
        completed=download('#fxReport')
        assert completed['stats']['reused']==len(partial['result']['rows'])>0
        assert completed['result']['summary']['agents']==100
        page.click('#fxBench')
        page.wait_for_selector('#fxReport:enabled',timeout=20000)
        benchmark=download('#fxReport')
        assert benchmark['stats']['matched'] and benchmark['result']==completed['result']
        assert 'Matched' in page.inner_text('#fxState')
        page.keyboard.press('Escape')
        assert page.input_value('#name')=='Cinder Exchange'

    def standalone_sdk():
        # Only the generated script and a local HTML shell, without the editor.
        with TemporaryDirectory() as folder:
            shell=Path(folder)/'client.html'
            shutil.copy(out/'LevelEditSDK.js',shell.parent)
            shell.write_text('<!doctype html><script src="LevelEditSDK.js"></script>')
            page.goto(shell.as_uri())
            source=json.loads((root/'examples/cinder.plan.json').read_bytes())
            result=page.evaluate("""async source=>{
                const level=new LevelEditSDK.Level(source);
                const trial=await level.apply(await level.patch([['name','Cinder Trial']]));
                const run=await trial.request('simulate',{agents:24,seed:42});
                return {original:level.source.name,trial:trial.source.name,steps:(await level.validate()).steps,
                        wins:run.result.wins,receipt:run.receipt};
            }""",source)
            assert result==json.loads(subprocess.check_output([sys.executable,'-S',root/'sdk/python/example.py']))
            count=page.evaluate('async m=>(await new LevelEditSDK.Level(m).evolve({generations:1})).evaluated',source)
            assert count==9
            asset=page.evaluate("async m=>await new LevelEditSDK.Level(m).export({format:'glb'})",source)
            assert base64.b64decode(asset['content'])[:4]==b'glTF'
            review=json.loads((root/'examples/bypass.review.json').read_bytes())
            saved=page.evaluate('async q=>new LevelEditSDK.Client().workbench(q)',review)
            replay=page.evaluate('async q=>new LevelEditSDK.Client().workbench(q)',saved)
            assert saved==replay and replay['evidence']['after']['steps']==20
            job=json.loads((root/'examples/factory.json').read_bytes())
            summary=page.evaluate('async q=>(await new LevelEditSDK.Client().factory(q,{workers:2})).result.summary',job)
            assert summary['agents']==288 and summary['wins']==190
            assert not requests,requests

    def campaign(tag):
        def open_world():
            page.click('#openWorld')
            page.wait_for_selector('#wcBoard:visible')
        def at(level):
            page.wait_for_function("name=>document.querySelector('#wcMap').textContent===name", arg=level)
        def travel(destination):
            page.click('#wcWalk')
            page.click(f'#wcDoors [data-to="{destination}"]')
        def upload(data):
            page.set_input_files('#wcFile', {'name':'sample.json', 'mimeType':'application/json',
                                              'buffer':json.dumps(data).encode()})
        def download(selector):
            with page.expect_download() as item:
                page.click(selector)
            return json.loads(item.value.path().read_bytes())

        open_world()
        page.click('#wcReset')
        assert '125 steps' in page.inner_text('#wcProof')
        assert download('#wcSolution')==json.loads((root/'examples/tide.journey.json').read_text())
        assert download('#wcExport')==json.loads((root/'examples/tide.world.json').read_text())
        page.keyboard.press('ArrowRight')
        page.click('#wcPad [data-step=E]')
        assert page.inner_text('#wcStats').startswith('2 steps')
        page.click('#wcWalk')
        assert page.is_disabled('#wcDoors [data-to=beacon]')
        page.click('#wcDoors [data-to=pump]')
        travel('hub')
        assert 'Visit 2' in page.inner_text('#wcVisit')
        assert '16 steps to exit' in page.inner_text('#wcHelp')
        assert 'A ✓' in page.inner_text('#wcRelays')
        save=download('#wcSave')
        assert len(save['legs'])==3 and save['legs'][-1]['walk']==''
        capture(tag+'-world')
        page.reload()
        open_world()
        assert download('#wcSave')==save
        page.click('#wcReset')
        upload(save)
        page.wait_for_function("document.querySelector('#wcVisit').textContent.includes('Visit 2')")
        upload(dict(save,base='0'*64))
        page.wait_for_function("document.querySelector('#wcMsg').textContent.includes('STALE')")
        assert download('#wcSave')==save
        travel('turbine')
        travel('hub')
        travel('beacon')
        at('Signal tower')
        page.click('#wcWalk')
        assert 'Campaign complete · 125' in page.inner_text('#wcHelp')
        assert download('#wcSave')==json.loads((root/'examples/tide.journey.json').read_text())
        page.click('#wcBuild')
        page.click('#wcNew')
        page.click('#wcApply')
        assert 'WORLD_LIST' in page.inner_text('#wcMsg')
        page.set_input_files('#wcMapFile',root/'examples/lock.plan.json')
        page.wait_for_selector('#wcLevels .wcItem:nth-child(2)')
        page.select_option('#wcFrom','zone1')
        page.select_option('#wcTo','zone2')
        page.click('#wcConnect')
        page.fill('#wcName','Coastal line')
        capture(tag+'-world-builder')
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#worldPanel','d=>d.scrollWidth<=d.clientWidth')
        page.click('#wcApply')
        page.wait_for_function("document.querySelector('#wcTitle').textContent==='Coastal line'")
        page.wait_for_selector('#wcBoard:visible')
        assert page.eval_on_selector('#worldPanel','d=>d.scrollWidth<=d.clientWidth')
        capture(tag+'-world-mobile')
        page.set_viewport_size({'width':1440,'height':900})
        assert len(download('#wcExport')['levels'])==2
        page.click('#wcBuild')
        page.click('#wcDemo')
        page.click('#wcApply')
        at('Switchyard')
        page.click('#wcAuto')
        page.wait_for_function("parseInt(document.querySelector('#wcStats').textContent)>=2")
        page.click('#wcAuto')
        assert page.inner_text('#wcAuto')=='Auto run'
        page.click('#wcReset')

        # Put both drones in sight. The native selector owns arrows and
        # numeric type-ahead, even when the player could walk east.
        encounter=json.loads((root/'examples/current.world.json').read_text())
        encounter['levels'][0]['layout']['units'][1]['path']=[[5,3]]
        upload(encounter)
        at('Flood dock')
        page.focus('#wcTarget')
        for key, value in [('2','1'),('ArrowUp','0'),('ArrowDown','1')]:
            page.keyboard.press(key)
            assert page.input_value('#wcTarget')==value, key
        page.keyboard.press('ArrowRight')
        assert page.get_attribute('#wcSwift','aria-pressed')=='true'
        assert download('#wcSave')['legs']==[{'level':'dock','actions':''}]

        page.click('#wcCombatDemo')
        # The preceding two-target fixture has the very same map name.
        # Wait for the verified demo layout before sending the first shot.
        page.wait_for_function("document.querySelector('#wcTarget').options.length===1 && document.querySelector('#wcTarget').value==='0'")
        at('Flood dock')
        assert not page.is_visible('#wcAuto') and not page.is_visible('#wcWalk')
        page.click('#wcFire')
        assert '5/12' in page.inner_text('#wcSwift')
        page.keyboard.press('f')
        assert '4/12' in page.inner_text('#wcSwift')
        page.keyboard.press('r')
        page.click('#wcTern')
        assert '6/10' in page.inner_text('#wcSwift')
        save=download('#wcSave')
        assert save['legs'][0]['actions']=='s0s0r2'
        page.fill('#wcSeed','21020')
        page.press('#wcSeed','ArrowUp')
        assert page.input_value('#wcSeed')=='21021'
        for button,example in [('#wcRain','current'),('#wcRange','rainline')]:
            with page.expect_download(timeout=15000) as fps:
                page.click(button)
            data=fps.value.path().read_bytes()
            expected=subprocess.check_output([shutil.which('bun') or 'node',root/'cli/level-edit.cjs','world',
                root/('examples/'+example+'.world.json'),'--format','rainline','--seed','21021','--asset'])
            assert data==expected
        assert download('#wcSave')==save
        with page.expect_download(timeout=15000) as project:
            page.click('#wcGodot')
        with zipfile.ZipFile(project.value.path()) as z:
            assert z.testzip() is None
            assert json.loads(z.read('journey.json')) == save
            assert json.loads(z.read('world.json')) == json.loads((root/'examples/current.world.json').read_bytes())
            assert 'res://main.tscn' in z.read('project.godot').decode()
        expected = subprocess.check_output([shutil.which('bun') or 'node', root/'cli/level-edit.cjs', 'world',
            root/'examples/current.world.json', '--journey', '-', '--format', 'godot', '--asset'],
            input=json.dumps(save).encode())
        actual = project.value.path().read_bytes()
        if actual != expected:
            (out/'browser.zip').write_bytes(actual)
            (out/'cli.zip').write_bytes(expected)
            raise AssertionError(f'Campaign ZIP mismatch, browser {len(actual)}, CLI {len(expected)}')
        page.reload()
        open_world()
        assert page.get_attribute('#wcTern','aria-pressed')=='true'
        page.keyboard.press('d')
        capture(tag+'-frontline')
        won=json.loads((root/'examples/current.journey.json').read_text())
        upload(won)
        at('Arc vault')
        assert page.inner_text('#wcHp')=='40 HP'
        assert 'Campaign complete' in page.inner_text('#wcHelp')
        page.click('#wcScene')
        page.click('[data-target=glb]')
        single=download('#exSummary')
        assert single['name']=='Arc vault' and not single['playable']
        assert 'No controller or playable campaign' in page.inner_text('#exLoss')
        assert 'journey' not in single and 'layout' not in single
        page.keyboard.press('Escape')
        assert download('#wcSave')==won
        page.evaluate("v=>localStorage.setItem('phaseone:relay:1:/PhaseOne/relay.html',JSON.stringify(v))",
                      dict(world=download('#wcExport'),journey=save))
        page.evaluate("window.dispatchEvent(new Event('storage'))")
        page.click('#wcReturn')
        at('Flood dock')
        assert download('#wcSave')==save
        page.click('#wcBuild')
        page.click('#wcDemo')
        page.check('#wcArmed')
        page.click('#wcApply')
        at('Switchyard')
        assert download('#wcExport')['format']=='le-world/2'
        page.click('#wcBuild')
        page.click('#wcDemo')
        page.click('#wcApply')
        page.wait_for_selector('#wcAuto:visible')
        # A search is a preview. Replacing a journey is a separate action.
        page.click('#wcDesign')
        page.click('#designRun')
        page.wait_for_selector('#designResults article')
        expedition=json.loads((root/'examples/ember.expedition.json').read_text())
        assert download('#designResults article:first-child button:nth-child(2)')==expedition
        evidence=download('#designReport')
        assert evidence['result']['simulations']==36
        assert evidence['result']['candidates'][0]['expedition']==expedition
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#designPanel','d=>d.scrollWidth<=d.clientWidth')
        capture(tag+'-architect-trials')
        page.fill('#briefForm [name=minSteps]','6144')
        assert page.is_disabled('#designReport')
        page.click('#designRun')
        page.wait_for_selector('#designReport:enabled')
        assert not download('#designReport')['result']['candidates']
        page.keyboard.press('Escape')
        page.set_viewport_size({'width':1440,'height':900})
        assert download('#wcSave')['legs'][0]['walk']==''
        upload(expedition)
        at('Foundry 42')
        assert download('#wcExport')==expedition['world']
        page.click('#wcScene')
        assert 'Foundry 42' in page.inner_text('#targetMap')
        assert download('#saveTarget')['name']=='Foundry 42'
        page.keyboard.press('Escape')
        page.wait_for_selector('#translator',state='hidden')
        assert download('#wcSave')['legs']==[{'level':'bay1','actions':''}]
        upload(expedition['journey'])
        at('Foundry 44')
        assert page.inner_text('#wcHp')=='5 HP'
        page.keyboard.press('Escape')
        page.wait_for_selector('#worldPanel',state='hidden')
        assert json.loads(page.evaluate("JSON.stringify(current)"))==json.loads((root/'examples/cinder.plan.json').read_text())

    def interface():
        page.click('#openApi')
        assert page.input_value('#apiExample')=='inspect'
        def download(button):
            with page.expect_download() as f:
                page.click(button)
            return f.value.path().read_bytes()
        payload=download('#apiSave')
        assert json.loads(payload)['map']==json.loads((root/'examples/cinder.plan.json').read_text())
        page.click('#apiRun')
        page.wait_for_selector('#apiResult:enabled')
        reply=json.loads(download('#apiResult'))
        assert reply['result']['steps']==76
        assert reply==json.loads(subprocess.check_output([shutil.which('bun') or 'node',root/'cli/level-edit.cjs','request'],input=payload))
        assert json.loads(page.input_value('#apiOutput'))==reply
        with TemporaryDirectory() as folder:
            kit=Path(folder)
            with zipfile.ZipFile(out/'Level-Edit-AI-Kit.zip') as z:
                z.extractall(kit)
            (kit/'request.json').write_bytes(payload)
            for language,filename,command in [('js','replay.mjs',[shutil.which('bun') or 'node']),
                                              ('py','replay.py',[sys.executable,'-S'])]:
                page.select_option('#sdkLanguage',language)
                (kit/filename).write_text(page.text_content('#sdkSnippet'))
                assert reply==json.loads(subprocess.check_output([*command,filename],cwd=kit))
            page.select_option('#sdkLanguage','mcp')
            command=page.text_content('#sdkSnippet').split()
            assert command==['python3','examples/bridge.py','request.json']
            assert reply==json.loads(subprocess.check_output(command,cwd=kit,timeout=20))
            page.select_option('#sdkLanguage','http')
            assert page.text_content('#sdkSnippet')=='python3 examples/bridge.py request.json --http 7315'
            assert 'loopback' in page.text_content('#sdkHint')
        capture('interface')
        page.fill('#apiInput','{')
        assert page.is_disabled('#apiResult')
        page.click('#apiRun')
        assert 'valid JSON' in page.inner_text('#apiState')
        page.select_option('#apiExample','simulate')
        page.click('#apiRun')
        page.wait_for_selector('#apiResult:enabled')
        assert json.loads(page.input_value('#apiOutput'))['result']['agents']==24
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#apiPanel','d=>d.scrollWidth<=d.clientWidth')
        capture('mobile-interface')
        page.set_viewport_size({'width':1440,'height':900})
        page.keyboard.press('Escape')
        page.wait_for_selector('#apiPanel',state='hidden')
        assert json.loads(download('#plan'))==json.loads(payload)['map']

    def project_path():
        with TemporaryDirectory() as folder:
            site=Path(folder)/'Level-Edit'
            site.mkdir()
            shutil.copy(root/'index.html',site)
            shutil.copytree(root/'src',site/'src')
            shutil.copytree(root/'sdk/javascript',site/'sdk/javascript')
            handler=partial(SimpleHTTPRequestHandler,directory=folder)
            with ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
                origin='http://127.0.0.1:'+str(server.server_port)+'/Level-Edit/'
                worker=Thread(target=server.serve_forever,daemon=True)
                worker.start()
                try:
                    page.context.set_offline(False)
                    assert page.goto(origin).status==200
                    page.wait_for_function("document.querySelector('#status').innerText.includes('Survey passed')")
                    assert origin+'src/editor.js' in requests and origin+'src/style.css' in requests
                    campaign('served')
                    evolution('served')
                    factory('served')
                    page.goto(origin)
                    assert all(url.startswith(origin) for url in requests),requests
                    page.context.set_offline(True)
                    requests.clear()
                    interface()
                    architect()
                    survey()
                    page.context.set_offline(False)
                    assert not requests,requests
                    page.goto(origin)
                    page.context.set_offline(True)
                    requests.clear()
                    combat()
                    director()
                    assert not requests,requests
                finally:
                    server.shutdown()
                    worker.join()
    try:
        standalone_sdk()
        drafting_table(browser, root/'index.html', 1)
        drafting_table(browser, out/'Level-Edit.html', 2)
        projects(browser, root/'index.html')
        projects(browser, out/'Level-Edit.html')
        graph(browser, root/'index.html')
        graph(browser, out/'Level-Edit.html')
        turns(browser, root/'index.html')
        turns(browser, out/'Level-Edit.html')
        opinion(browser, root/'index.html')
        opinion(browser, out/'Level-Edit.html')
        workbench(browser, root/'index.html')
        workbench(browser, out/'Level-Edit.html')
        interchange(browser, root/'index.html')
        interchange(browser, out/'Level-Edit.html')
        terrain(browser, root/'index.html')
        terrain(browser, out/'Level-Edit.html')
        project_path()
        paired_launch(browser)
        load('build/Level-Edit.html')
        campaign('offline')
        evolution('offline')
        factory('offline')
        assert not requests,requests
        load('index.html')
        load('build/Level-Edit.html')
        interface()
        architect()
        survey()
        load('build/Level-Edit.html')
        combat()
        director()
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
        assert 'optionalRooms' in page.input_value('#json') and 'plan/1' in page.input_value('#json') and 'Cinder Exchange' in page.input_value('#json')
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
        page.wait_for_selector('#toast',state='hidden')
        assert page.evaluate("document.querySelector('#name').scrollWidth<=document.querySelector('#name').clientWidth")
        capture('mobile')
        page.click('#runs')
        page.wait_for_selector('#runPanel')
        assert page.evaluate("document.querySelector('#reviewRun').scrollWidth<=document.querySelector('#reviewRun').clientWidth")
        capture('mobile-run')
        page.keyboard.press('Escape')
        page.click('#architect')
        page.click('#demo')
        page.wait_for_selector('#apply:enabled')
        assert page.evaluate("document.querySelector('#source').scrollWidth<=document.querySelector('#source').clientWidth")
        capture('mobile-architect')
        page.keyboard.press('Escape')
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
