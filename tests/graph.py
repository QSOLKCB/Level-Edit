"""Visit navigation, losing departures and recovery with a real offline World Builder."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def graph(browser,path):
    page = browser.new_page(offline=True,viewport={'width':1360,'height':900})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('request',lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(5000)
    page.goto(path.as_uri())
    click = page.click
    text = page.inner_text

    def shot(name):
        page.screenshot(path=root/'build'/(name+'.png'))

    def example(name):
        return json.loads((root/'examples'/name).read_bytes())

    def upload(data):
        page.set_input_files('#wcFile',dict(name='save.json',mimeType='application/json',buffer=json.dumps(data).encode()))

    def saved(button='#wcSave'):
        with page.expect_download() as event:
            click(button)
        return json.loads(event.value.path().read_bytes())

    def visit(i):
        click(f'#wcJourneyList button:nth-child({i})')
        assert text('#wcVisitNo').lower().startswith(f'visit {i} /')

    tide = example('tide.world.json')
    original = example('tide.journey.json')
    click('#openWorld')
    page.wait_for_selector('#wcBoard')
    assert '125 steps' in text('#wcProof')
    initial = saved()
    click('#wcGraph')
    assert text('#wcBadges') == 'None earned'
    assert 'Reach E first' in text('#wcDepartures')
    assert page.locator('#wcNodes button').count() == 4
    assert page.locator('#wcEdges path').count() == 10
    click('#wcNodes [data-level=beacon]')
    assert text('#wcDetailWalk') == 'Unvisited map'
    assert text('#wcBadges') == '—'
    click('#wcNetworkTab')
    page.select_option('#wcItinerary','solution')
    assert '125 moves' in text('#wcDistance')
    assert '20 moves' in text('#wcVisitStats')
    assert text('#wcBadges') == 'Transit'
    visit(3)
    assert '16 moves' in text('#wcVisitStats'), (text('#wcGraphView'),errors)
    assert text('#wcBadges').split() == ['Transit','Coolant']
    assert 'Missing Power' in text('#wcDepartures')
    shot('graph')
    click('#wcMapTab')
    assert text('#wcDetailName') == 'Switchyard'
    assert '16 moves' in text('#wcDetailWalk')
    assert 'Relays retained' in text('#wcKey')
    shot('graph-map')
    visit(4)
    assert text('#wcDetailName') == 'Turbine hall'
    click('#wcNetworkTab')
    click('#wcNodes [data-level=pump]')
    assert text('#wcDetailName') == 'Saltwater pumps'
    click('#wcPlay')
    assert saved() == initial
    # Play both branch orders. Selecting an earlier visit must not reveal future passes.
    for first,second,earned,needed in [('pump','turbine','Coolant','Power'),('turbine','pump','Power','Coolant')]:
        click('#wcReset')
        for to in (first,'hub',second,'hub','beacon'):
            click('#wcWalk')
            click(f'#wcDoors [data-to="{to}"]')
        click('#wcWalk')
        route = saved()
        order = (0,1,2,3,4,5) if first=='pump' else (0,3,2,1,4,5)
        assert route == dict(original,legs=[original['legs'][i] for i in order])
        click('#wcGraph')
        assert '125 moves' in text('#wcDistance')
        assert 'Final exit' in text('#wcDepartures')
        visit(1)
        assert text('#wcBadges') == 'Transit'
        assert '20 moves' in text('#wcVisitStats')
        visit(3)
        assert '16 moves' in text('#wcVisitStats')
        assert text('#wcBadges').split() == ['Transit',earned]
        tower = '#wcDepartures [data-to=beacon]'
        assert 'Requires Coolant + Power' in text(tower)
        assert 'Missing '+needed in text(tower)
        visit(5)
        assert 'Open' in text(tower)
        page.keyboard.press('ArrowRight')
        click('#wcPlay')
        assert saved() == route

        click('#wcBuild')
        page.locator('#wcLinks .wcItem').filter(has_text='pump → hub').get_by_role('button').click()
        click('#wcApply')
        page.wait_for_selector('#wcStranded')
        assert 'WORLD_LOCKED' in text('#wcMsg')
        assert 'Switchyard → Saltwater pumps' in text('#wcStranded')
        assert 'Visit 2 · Transit + Coolant' in text('#wcStranded')
        assert 'Current journey first breaks at visit '+('2' if first=='pump' else '4') in text('#wcStranded')
        assert text('#wcBadges').split() == ['Transit','Coolant']
        assert text('#wcDepartures') == 'No departures'
        assert page.evaluate('WorldSession.snapshot().journey') == route
        shot('graph-trap')
        click('#wcStranded button')
        assert text('#wcVisitName') == 'Switchyard'
        assert text('#wcBadges') == 'Transit'
        visit(2)
        page.set_viewport_size({'width':390,'height':844})
        assert page.eval_on_selector('#worldPanel','d=>d.scrollWidth<=d.clientWidth')
        shot('graph-mobile')
        click('#wcGraphUndo')
        page.wait_for_selector('#wcStranded',state='hidden')
        click('#wcBuild')
        assert page.is_disabled('#wcUndoLink')
        click('#wcApply')
        assert saved() == route
        assert saved('#wcExport') == tide
        page.set_viewport_size({'width':1360,'height':900})

    # A winning alternative changes the diagnosis even with the same missing return.
    click('#wcBuild')
    for link in ('pump → hub','hub → beacon'):
        page.locator('#wcLinks .wcItem').filter(has_text=link).get_by_role('button').click()
    page.select_option('#wcFrom','hub')
    page.select_option('#wcTo','beacon')
    page.check('#wcNeeds [value=turbine]')
    click('#wcConnect')
    click('#wcGraph')
    page.wait_for_selector('#wcStranded')
    assert 'WORLD_TRAP' in text('#wcMsg')
    assert 'First unsafe departure' in text('#wcStranded')
    assert 'Still winnable via Turbine hall' in text('#wcStranded')
    click('#wcBuild')
    for _ in range(3):
        click('#wcUndoLink')
    click('#wcApply')
    assert saved('#wcExport') == tide
    click('#wcReset')
    upload(original)
    page.wait_for_function("document.querySelector('#wcHelp').textContent.includes('Campaign complete')")
    assert saved() == original
    page.reload()
    click('#openWorld')
    page.wait_for_selector('#wcBoard')
    assert saved() == original

    # Combat uses replayed actions, not action-string length or the geometric solution.
    upload(example('current.world.json'))
    page.wait_for_selector('#wcFight')
    win = example('current.journey.json')
    upload(win)
    page.wait_for_function("document.querySelector('#wcHp').textContent==='40 HP'")
    click('#wcGraph')
    assert page.text_content('#wcVisitNo') == 'Visit 6 / 6 · Level visit 1'
    assert page.locator('#wcJourneyList button').count() == 6
    assert '40 HP' in text('#wcVisitStats') and 'Turn 131' in text('#wcVisitStats')
    print('Black Current in editor · 6 visits, 131 turns, 40 HP')
    assert page.is_disabled('#wcItinerary')
    visit(1)
    assert 'Turn 131' not in text('#wcVisitStats')
    click('#wcMapTab')
    click('#wcPlay')
    assert saved() == win

    # An edited combat draft has a movement proof only. Do not rebind the save.
    click('#wcBuild')
    page.fill('#wcName','Alternate Black Current')
    click('#wcGraph')
    page.wait_for_selector('#wcGraphView')
    assert page.locator('#wcItinerary option').all_text_contents() == ['Shortest journey']
    assert page.input_value('#wcItinerary') == 'solution'
    assert 'Movement and pass requirements only' in text('#wcMsg')
    assert 'HP' not in text('#wcVisitStats')
    click('#wcPlay')
    assert saved() == win

    # Exercise the eight-level layout and treat long imported labels as data.
    ids = list('abcdefgh')
    levels = [{'id':key,'pass':key*24,'map':dict(tide['levels'][0]['map'],name='<b>'+key*45+'</b>')} for key in ids]
    links = [{'from':a,'to':b,'requires':ids[:i+1]} for i,(a,b) in enumerate(zip(ids,ids[1:]))]
    upload(dict(tide,name='Eight sites',start='a',finish='h',levels=levels,links=links))
    page.wait_for_function("document.querySelector('#wcTitle').textContent==='Eight sites'")
    page.set_viewport_size({'width':390,'height':844})
    click('#wcGraph')
    page.select_option('#wcItinerary','solution')
    visit(7)
    assert text('#wcVisitName') == levels[6]['map']['name']
    assert page.eval_on_selector('#worldPanel','d=>d.scrollWidth<=d.clientWidth')
    assert page.eval_on_selector_all('#wcNodes button','''nodes=>{
        const rects=nodes.map(b=>b.getBoundingClientRect());
        return rects.length===8 && rects.every((a,i)=>rects.every((b,j)=>
            i===j || a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top));
    }''')
    assert not errors, errors
    page.close()
    print('Campaign Graph passed',path.name,'· both orders, losing draft, undo, reopen, combat and 0 HTTP requests')
