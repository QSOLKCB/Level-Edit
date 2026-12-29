"""Save in one offline profile, restore and check failed imports in another."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def projects(browser, path):
    errors = []

    def fresh():
        page = browser.new_page(offline=True, service_workers='block', viewport={'width':1280,'height':840})
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
        page.add_init_script("""for (const key of ['localStorage','sessionStorage'])
            Object.defineProperty(window,key,{get(){throw new DOMException('Storage disabled','SecurityError')}})""")
        page.set_default_timeout(6000)
        page.goto(path.as_uri())
        return page

    def download(button):
        with page.expect_download() as event:
            page.click(button)
        return event.value.path().read_bytes()

    def example(name):
        return json.loads((root/'examples'/name).read_bytes())

    page = fresh()
    source = example('cinder.plan.json')
    assert json.loads(download('#plan')) == source
    compiled = json.loads(download('#export'))
    assert compiled['survey'] == source['survey']
    assert compiled['rooms'] == source['rooms']
    assert page.evaluate('report.steps') == 76
    print('Cinder control passed, plain plan and tile exports, 76 steps')
    assert page.locator('#projects').count() == 1, 'Missing Portable Projects control'

    def open_panel():
        page.click('#projects')
        page.wait_for_selector('#projectSave:enabled')

    def upload(data):
        page.set_input_files('#projectFile',dict(name='test.le-project.json',mimeType='application/json',
                             buffer=data if isinstance(data,bytes) else json.dumps(data).encode()))

    def stage(data):
        upload(data)
        page.wait_for_selector('#projectApply:enabled')

    def state():
        return page.evaluate("""() => ({current,level,report,undo,redo,layout:Studio.record(),
            walk:Runs.recording(),combat:Lab.recording(),world:WorldSession.snapshot()})""")

    def files(bundle):
        return {entry['path']:json.loads(body) for entry,body in zip(bundle['manifest'],bundle['members'],strict=True)}

    def shot(name):
        page.screenshot(path=root/'build'/(name+'.png'))

    # Use a real recorded walk and the actual tools for each attachment.
    page.click('#director')
    page.click('#dirUse')
    page.click('#play')
    for key in 'ws':
        page.keyboard.press(key)
    page.click('#back')
    page.click('#combat')
    page.set_input_files('#labFile',root/'examples/cinder.combat.json')
    page.wait_for_selector('#result')
    assert 'EXIT REACHED' in page.inner_text('#result')
    page.click('#labClose')
    page.click('#openWorld')
    page.wait_for_selector('#wcBoard')
    page.set_input_files('#wcFile',root/'examples/tide.journey.json')
    page.wait_for_function("document.querySelector('#wcHelp').innerText.includes('Campaign complete')")
    assert 'Storage unavailable' in page.inner_text('#wcStorage')
    page.keyboard.press('Escape')
    open_panel()
    shot('projects')
    complete = download('#projectSave')
    assert complete == download('#projectSave')
    bundle = json.loads(complete)
    assert bundle['format'] == 'le-project/1'
    assert bundle['sourceRevision'] == example('annex.patch.json')['base']
    assert bundle['mapRevision'] == example('cinder.director.json')['base']
    docs = files(bundle)
    assert docs['source.json'] == source
    assert docs['director.json'] == example('cinder.director.json')
    assert docs['walk.json']['route'] == 'NS' and len(docs['walk.json']['plan']) == 76
    assert docs['combat.json'] == example('cinder.combat.json')
    assert docs['world.json'] == example('tide.world.json')
    assert docs['journey.json'] == example('tide.journey.json')
    page.uncheck('#projectItems [name=walk]')
    page.uncheck('#projectItems [name=world]')
    assert page.is_disabled('#projectItems [name=journey]')
    upload(b'{}')
    page.wait_for_selector('#projectStatus.bad')
    assert not page.is_checked('#projectItems [name=walk]')
    assert not page.is_checked('#projectItems [name=world]')
    subset = download('#projectSave')
    assert set(files(json.loads(subset))) == {'source.json','director.json','combat.json'}
    page.click('#projectCancel')
    page.fill('#name','Different revision')
    page.press('#name','Enter')
    open_panel()
    assert page.inner_text('#projectItems').count('Different map revision') == 3
    for name in ('director','walk','combat'):
        assert page.is_disabled(f'#projectItems [name={name}]')
    assert set(files(json.loads(download('#projectSave')))) == {'source.json','world.json','journey.json'}
    page.close()

    # No origin storage or shared page state. Review must leave even redo untouched.
    page = fresh()
    page.click('#examples')
    page.click('#blank')
    page.fill('#name','For undo')
    page.press('#name','Enter')
    page.click('#undo')
    before = state()
    assert before['undo'] and before['redo']
    open_panel()
    stage(complete)
    assert state() == before
    summary = page.inner_text('#projectItems')
    for field in ('New room','Cinder Exchange','9 named rooms','2 steps','91 turns','62 HP','won','125 steps'):
        assert field in summary, summary
    shot('project-review')
    page.set_viewport_size({'width':390,'height':844})
    page.click('#projectRevisions summary')
    assert page.eval_on_selector('#projectPanel','d=>d.scrollWidth<=d.clientWidth')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#projectRevisions summary')
    shot('mobile-project')
    page.click('#projectCancel')
    assert state() == before
    page.set_viewport_size({'width':1280,'height':840})
    open_panel()
    stage(complete)
    page.click('#projectApply')
    after = state()
    assert after['current'] == source and after['level'] == compiled
    assert not after['undo'] and not after['redo']
    assert json.loads(download('#plan')) == source and json.loads(download('#export')) == compiled
    assert 'Applied' in page.inner_text('#director')
    page.click('#director')
    assert json.loads(download('#dirSave')) == docs['director.json']
    page.keyboard.press('Escape')
    page.click('#runs')
    page.wait_for_selector('#runPanel')
    assert 'manual / Partial' in page.inner_text('#runContext')
    assert json.loads(download('#saveRun')) == docs['walk.json']
    page.keyboard.press('Escape')
    page.click('#combat')
    page.click('#lastFight')
    assert 'TURN 91' in page.inner_text('#round') and '62 HP' in page.inner_text('#life')
    assert 'EXIT REACHED' in page.inner_text('#result')
    assert json.loads(download('#saveLab')) == docs['combat.json']
    page.click('#labClose')
    page.click('#openWorld')
    assert 'Campaign complete · 125 steps' in page.inner_text('#wcHelp')
    assert json.loads(download('#wcExport')) == docs['world.json']
    assert json.loads(download('#wcSave')) == docs['journey.json']
    page.keyboard.press('Escape')
    open_panel()
    assert download('#projectSave') == complete
    print('Reopened',len(complete),'bytes',hashlib.sha256(complete).hexdigest())

    def rewrite(path,change):
        # Recompute the checksum to exercise replay validation independently of transport.
        other = json.loads(complete)
        for i,item in enumerate(other['manifest']):
            if item['path'] == path:
                body = json.loads(other['members'][i])
                change(body)
                text = json.dumps(body,separators=(',',':'))
                item.update(bytes=len(text.encode()),sha256=hashlib.sha256(text.encode()).hexdigest())
                other['members'][i] = text
                return other
        raise AssertionError(path)

    # Reject every file before touching even the last live campaign or the first map.
    page.click('#projectCancel')
    page.fill('#name','Keep this workspace')
    page.press('#name','Enter')
    page.fill('#name','Also keep redo')
    page.press('#name','Enter')
    page.click('#undo')
    page.click('#openWorld')
    page.click('#wcReset')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Escape')
    saved = state()
    assert saved['undo'] and saved['redo'] and saved['world']['journey'] != docs['journey.json']
    open_panel()
    stage(complete)

    def reject(data,reason):
        upload(data)
        page.wait_for_selector('#projectStatus.bad')
        message = page.inner_text('#projectStatus')
        assert reason.lower() in message.lower(), message
        assert page.is_disabled('#projectApply') and page.is_hidden('#projectApply')
        assert state() == saved, reason

    duplicate = json.loads(complete)
    duplicate['manifest'][1]['path'] = 'source.json'
    reject(duplicate,'duplicate')
    reject(dict(bundle,members=bundle['members'][:-1]),'missing')
    reject(dict(bundle,members=['🔥'*25001]+bundle['members'][1:]),'100,000')
    reject(complete.ljust(1000000,b' '),'1,000,000')
    reject(dict(bundle,members=bundle['members'][:-1]+['!'+bundle['members'][-1][1:]]),'mismatch')
    reject(complete[:-5],'invalid JSON')
    reject(dict(bundle,sourceRevision='0'*64),'stale source')
    reject(dict(bundle,mapRevision='0'*64),'stale compiled')
    for name in ('director.json','walk.json','journey.json'):
        reject(rewrite(name,lambda item:item.update(base='0'*64)),name)
    reject(rewrite('combat.json',lambda item:item['layout'].update(base='0'*64)),'combat.json')
    reject(rewrite('journey.json',lambda item:item['legs'][-1].update(walk='W')),'journey.json')
    reject(rewrite('walk.json',lambda item:item.update(route='N'*100)),'walk.json')

    # An earlier slow file read must never replace a newer preview or reopen after cancel.
    page.evaluate("""() => {
        const read=File.prototype.arrayBuffer;
        File.prototype.arrayBuffer=function(){
            File.prototype.arrayBuffer=read;
            return new Promise(resolve=>window.finishRead=()=>resolve(read.call(this)));
        };
    }""")
    upload(complete)
    page.wait_for_function('typeof finishRead==="function"')
    stage(subset)
    page.evaluate('finishRead()')
    page.wait_for_function("document.querySelector('#projectItems').innerText.includes('Unchanged')")
    page.click('#projectApply')
    applied = state()
    assert applied['current'] == source and applied['layout'] == docs['director.json']
    assert not applied.get('walk') and applied['combat'] == docs['combat.json']
    assert applied['world'] == saved['world']
    open_panel()
    stage(complete)
    page.evaluate("replace({...current,name:'A newer edit'})")
    changed = state()
    page.click('#projectApply')
    page.wait_for_selector('#projectStatus.bad')
    assert 'changed' in page.inner_text('#projectStatus') and state() == changed
    assert page.is_disabled('#projectApply')
    page.click('#projectCancel')
    open_panel()
    stage(complete)
    page.click('#projectApply')
    assert state()['world']['journey'] == docs['journey.json']

    # A combat journey must restore its own fight, independent of the editor map.
    page.click('#openWorld')
    page.click('#wcBuild')
    page.fill('#wcName','Keep this draft')
    page.keyboard.press('Escape')
    combat_world = page.evaluate('docs=>Project.pack(docs)',dict(source=compiled,
        world=example('current.world.json'),journey=example('current.journey.json')))
    open_panel()
    stage(combat_world)
    assert 'discards' in page.inner_text('#projectStatus')
    page.click('#projectCancel')
    page.click('#openWorld')
    page.click('#wcBuild')
    assert page.input_value('#wcName') == 'Keep this draft'
    page.keyboard.press('Escape')
    open_panel()
    stage(combat_world)
    page.click('#projectApply')
    replaced = state()
    assert replaced['current'] == compiled and not replaced['world']['draft']
    assert not any(replaced.get(k) for k in ('layout','walk','combat'))
    page.click('#openWorld')
    assert page.inner_text('#wcHp') == '40 HP' and 'T131' in page.inner_text('#wcTurn')
    assert 'Campaign complete' in page.inner_text('#wcHelp')
    assert json.loads(download('#wcSave')) == example('current.journey.json')
    page.keyboard.press('Escape')
    assert not errors, errors
    page.close()
    print('Portable Projects passed',path.name,'· two storage-disabled profiles, atomic rejection and retry, 0 HTTP requests')
