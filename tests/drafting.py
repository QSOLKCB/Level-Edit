"""Exercise the main map with real mouse, keyboard and Chromium touch events."""
import json
from pathlib import Path

from offline_pair import coord

root = Path(__file__).resolve().parents[1]


def drafting_table(browser, path, density=2):
    page = browser.new_page(viewport={'width':1440,'height':900}, offline=True,
                            has_touch=True, device_scale_factor=density)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(6000)
    page.goto(path.as_uri())
    board = page.locator('#map')
    mouse = page.mouse
    key = page.keyboard.press
    board.evaluate("el => el.addEventListener('pointerdown', e => el.dataset.pointer=e.pointerId)")

    def snapshot():
        return page.evaluate('({current,level,undo,redo})')

    def pointer():
        return int(board.get_attribute('data-pointer'))

    def load(source):
        page.click('#edit')
        page.fill('#json', json.dumps(source))
        page.click('#apply')
        assert page.evaluate('document.activeElement.id') == 'edit'

    original = snapshot()['current']
    assert page.evaluate('report.steps') == 76
    size = board.bounding_box()
    page.click('#architect')
    page.click('#demo')
    page.wait_for_selector('#apply:enabled')
    assert json.loads(page.input_value('#json')) == json.loads((root/'examples/annex.patch.json').read_text())
    page.click('#apply')
    assert page.evaluate('document.activeElement.id') == 'architect'
    assert page.evaluate('report.steps') == 72
    page.click('#undo')
    assert page.evaluate('report.steps') == 76
    assert snapshot()['current'] == original

    status = page.locator('#status')
    top = status.bounding_box()['y']
    page.locator('#edit').scroll_into_view_if_needed()
    assert status.bounding_box()['y'] == top

    # A cancelled wall on the only floor must also leave redo intact.
    load(dict(name='Hall', format='le/1', rows=['#####','#S.E#','#####']))
    tile = coord(page, 2, 1, 5, 3)
    mouse.click(*tile)
    assert page.is_disabled('#play')
    key('Control+z')
    before = snapshot()
    assert before['redo'] and not page.is_disabled('#play')
    for cancel in ('pointercancel','capture loss','Escape','blur'):
        mouse.move(*tile)
        mouse.down()
        assert board.evaluate('el=>el.hasPointerCapture(+el.dataset.pointer)')
        if cancel == 'pointercancel':
            board.dispatch_event('pointercancel', {'pointerId':pointer()})
        elif cancel == 'capture loss':
            mouse.move(tile[0]+1,tile[1])
            board.evaluate('el=>el.releasePointerCapture(+el.dataset.pointer)')
            mouse.move(tile[0]+2,tile[1])
        elif cancel == 'blur':
            page.focus('#name')
        else:
            key(cancel)
        mouse.up()
        assert snapshot() == before, (cancel,page.evaluate('level.rows'))

    assert size['width'] > 1032 and size['height'] > 725, size
    load(dict(name='Hangar', format='plan/1', size=[48,32], rooms=[[1,1,46,30,'Cargo bay']],
              links=[], marks=[[12,10,'S'],[35,10,'E']]))
    before = snapshot()

    # Start with independent fit coordinates. Check all four corners and the sealed ring.
    def at(x,y):
        return coord(page,x,y,48,32)

    def mark(x,y,tile='#'):
        assert page.evaluate('current.marks.at(-1)') == [x,y,tile], page.evaluate("current.marks")
        key('Control+z')
        assert snapshot()['current'] == before['current']

    for width,height in ((1440,900),(390,844)):
        page.set_viewport_size({'width':width,'height':height})
        page.click('#fit')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        bounds = status.bounding_box()
        assert 0 <= bounds['y'] <= height-bounds['height']
        assert page.evaluate('document.activeElement.id') == 'map'
        for x,y in ((0,0),(47,0),(0,31),(47,31)):
            saved = snapshot()
            mouse.click(*at(x,y))
            key('Enter')
            assert snapshot() == saved
            i,j = (1 if x==0 else 46),(1 if y==0 else 30)
            mouse.click(*at(i,j))
            mark(i,j)

    # Zooming under the mouse keeps the same cell there.
    mouse.move(*at(2,15))
    mouse.wheel(0,-100)
    page.wait_for_function("document.getElementById('zoom').value==='125%'")
    mouse.click(*at(2,15))
    mark(2,15)
    for _ in range(5):
        key('=')
    assert page.inner_text('#zoom') == '800%' and page.is_disabled('#zoomIn')
    key('Enter')
    mark(2,15)
    page.click('#fit')
    assert page.is_disabled('#zoomOut')

    # The whole interpolated stroke must be visible after one redo.
    mouse.move(*at(3,4))
    mouse.down()
    mouse.move(*at(11,4),steps=3)
    assert snapshot()['current'] == before['current']
    mouse.up()
    painted = snapshot()
    assert painted['level']['rows'][4] == '#'+'..'+'#'*9+'.'*35+'#'
    assert len(painted['undo']) == len(before['undo'])+1
    key('Control+z')
    assert snapshot()['current'] == before['current']
    key('Control+Shift+z')
    assert snapshot() == painted
    key('Control+z')

    page.click('#zoomIn')
    assert page.inner_text('#zoom') == '150%'
    assert page.evaluate('document.activeElement.id') == 'map'
    r = board.bounding_box()
    cx,cy = at(23.5,15.5)
    s = (r['width']-42)/48*1.5

    def zoomed(x,y):
        return cx+(x-23.5)*s,cy+(y-15.5)*s

    key('3')
    assert page.inner_text('#brush') == 'Magma'
    mouse.move(*zoomed(22,14))
    key('ArrowRight')
    assert page.inner_text('#pos').split() == ['X','23','Y','14']
    assert page.inner_text('#roomLabel') == 'Cargo bay'
    key('Enter')
    mark(23,14,'~')
    key('1')
    for _ in range(25):
        key('ArrowLeft')
    key('Space')
    mark(1,14)
    page.click('#fit')
    page.click('#zoomIn')
    page.click('#pan')
    saved = snapshot()
    key('Enter')
    mouse.move(cx,cy)
    mouse.down()
    mouse.move(cx+50,cy-8)
    mouse.up()
    assert snapshot() == saved
    key('Escape')
    assert page.get_attribute('#pan','aria-pressed') == 'false'

    def panned(x,y):
        u,v = zoomed(x,y)
        return u+50,v-8

    mouse.click(*panned(21,13))
    mark(21,13)
    page.click('#room')
    assert page.evaluate('document.activeElement.id') == 'map'
    page.evaluate('scrollTo(0,0)')
    saved = snapshot()
    for cancel in (True,False):
        mouse.move(*panned(22,18))
        mouse.down()
        mouse.move(*panned(19,16))
        if cancel:
            board.dispatch_event('pointercancel', {'pointerId':pointer()})
        mouse.up()
        if cancel:
            assert snapshot() == saved
    assert page.evaluate('current.survey.optionalRooms') == [[19,16,4,3]]
    key('Control+z')
    assert snapshot()['current'] == before['current']

    # Actual browser touch dispatch, including native pointercancel and a moving midpoint.
    page.click('#fit')
    session = page.context.new_cdp_session(page)

    def touch(event,*points):
        session.send('Input.dispatchTouchEvent', dict(type='touch'+event,
                     touchPoints=[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(points)]))

    saved = snapshot()
    touch('Start',at(10,10))
    touch('Move',at(12,12))
    touch('Cancel')
    assert snapshot() == saved
    touch('Start',(cx-40,cy))
    touch('Start',(cx-40,cy),(cx+40,cy))
    touch('Move',(cx-60,cy-12),(cx+100,cy-12))
    touch('End')
    assert snapshot() == saved
    assert page.inner_text('#zoom') == '200%'
    step = (r['width']-42)/48*2
    x,y = cx+20+4.5*step,cy-12+3.5*step
    touch('Start',(x,y))
    touch('End')
    assert page.evaluate('current.marks.at(-1)') == [28,19,'#']
    assert page.inner_text('#roomLabel') == 'Cargo bay'
    page.wait_for_selector('#toast',state='hidden')
    page.screenshot(path=root/'build'/f'drafting-{density}x.png', scale='css')
    page.click('#undo')
    assert snapshot()['current'] == before['current']
    # Drag past the far limit at 200%. The last half tile is still the border.
    mouse.move(r['x']+340,r['y']+275)
    mouse.down(button='middle')
    mouse.move(r['x']+60,r['y']+90)
    mouse.up(button='middle')
    right,bottom = r['x']+r['width']-15,r['y']+r['height']-15
    saved = snapshot()
    mouse.click(right-step/2,bottom-step/2)
    assert snapshot() == saved
    mouse.click(right-1.5*step,bottom-1.5*step)
    mark(46,30)

    page.click('#fit')
    assert page.inner_text('#zoom') == '100%'
    mouse.click(*at(46,30))
    mark(46,30)
    assert not errors, errors
    page.close()
    print('Drafting Table passed', path.name, density, 'x, 48 × 32, touch, history and annex')
