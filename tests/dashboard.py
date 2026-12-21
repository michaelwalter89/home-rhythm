"""Disposable tablet test. Set OLD_APP to a v13 checkout to exercise a live upgrade."""
from datetime import datetime
import json
import os
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import expect
from maintenance import main, tap, backup


def fixture(source):
    # Use the selected release's own model to populate all three modules.
    script = """
    import * as M from './model.mjs'
    import * as E from './exercise.mjs'
    import H,{tick} from './health.mjs'
    import {validate} from './storage.mjs'
    const day='2026-12-21',now=day+'T09:30',old='2026-12-14'
    const s=M.initial('Australia/Melbourne')
    Object.assign(s,{week:M.cycle(old),setup:0,name:'Sample',members:[
      {id:'a',active:true,name:'Alex',colour:0},{id:'b',active:true,name:'Sam',colour:1}]})
    const owners=['a','a','a','b','pool','other','a','a','a']
    owners.forEach((owner,i)=>Object.assign(s.chores[i],{owner,status:'active',due:old,
      kind:i===0?'weekly':i===1?'daily':'once',n:i===0?2:1}))
    M.sync(s)
    const log=(i,by,when)=>M.record(s,s.week,M.row(s.week,'c'+i),{by,when},now)
    log(0,'a',old+'T09:00')
    const base={kind:'count',days:[],date:'',n:2,active:true,notes:'Example',recurring:true,minutes:null,km:null}
    E.enable(s,true)
    H.enable(s,true)
    for(const person of ['a','b']){
      E.savePlan(s,'',person,s.exercise.activities[0].id,{...base,name:'Walk',n:person==='a'?2:1})
      H.savePlan(s,'',person,s.health.activities[0].id,{...base,name:'Routine',kind:'days',days:[1,3],
        tracking:{mode:'named',labels:['First','Second'],on:'',amount:{value:'1.5',unit:'mL'}}})
    }
    for(const [i,name] of ['Stretch','Read','Wind down','Private'].entries()){
      H.savePlan(s,'','a',s.health.activities[i+1].id,{...base,name,kind:'daily',hidden:i===3,tracking:{mode:'once',on:''}})
    }
    tick(s,s.health.plans[0],old,0,old+'T08:00')
    M.roll(s,day)
    log(0,'a',now); log(1,'a',now); log(3,'b',now)
    M.move(s,'c6','later',undefined,day)
    E.record(s,s.exercise.activities[0].id,['a','b'],{when:now},'',now)
    tick(s,s.health.plans[0],day,0,now)
    tick(s,s.health.plans[5],day,0,now)
    console.log(JSON.stringify(validate(s)))
    """
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=source))


def check(context, url, site):
    root = Path(__file__).resolve().parents[1]
    source = Path(os.getenv('OLD_APP',root))
    data = fixture(source)

    def install(folder):
        for asset in folder.iterdir():
            if asset.is_file() and not asset.name.startswith('.'):
                shutil.copyfile(asset,site/asset.name)
                # The test server uses whole-second modification times for HTTP 304.
                if folder!=root:
                    os.utime(site/asset.name,(1600000000,1600000000))

    def start():
        page = context.new_page()
        page.set_default_timeout(5500)
        page.clock.set_fixed_time(datetime.fromisoformat('2026-12-21T12:00:00+11:00'))
        page.goto(url)
        page.wait_for_selector('.board')
        page.evaluate('navigator.serviceWorker.ready.then(r=>r.scope)')
        return page

    def restore(value):
        p.set_input_files('#restore',{'name':'test.json','mimeType':'application/json',
                                     'buffer':json.dumps(value).encode()})
        tap(p,'confirmRestore')
        expect(p.locator('#overlay')).to_be_hidden()

    def act(action):
        tap(p,action)
        if action.startswith("focus:"):
            expect(p.locator(f'[data-act="{action}"]')).to_have_attribute("aria-pressed","true")

    def card(name):
        return p.locator('article').filter(has=p.get_by_text(name,exact=True))

    def layout():
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        assert p.locator('.board').evaluate('e=>e.clientWidth>=e.scrollWidth-1')
        assert p.locator('article').evaluate_all('els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)')
        assert p.locator('.switcher button').first.bounding_box()['height']>=44
        if os.getenv('CAPTURE'):
            p.screenshot(path=os.environ['CAPTURE']+'-'+p.locator('main').get_attribute('class').split()[0]+str(p.viewport_size['width'])+'.png')

    def group(name,key):
        card(name).locator('.cardname').tap()
        p.tap('[data-act^="xEdit:"]')
        p.select_option('[name=timeGroup]',key)
        p.tap('#xPlan [type=submit]')
        expect(p.locator('#overlay')).to_be_hidden()

    install(source)
    p=start()
    restore(data)
    if source!=root:
        install(root)
        p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)')
        p.wait_for_function('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)')
        outside=context.new_page()
        outside.goto(url+'../')
        p.close()
        outside.wait_for_function('caches.keys().then(names=>names.length===1&&!names[0].endsWith(":13"))')
        outside.close()
        p=start()
    act('page:settings')
    expect(p.locator('#cacheState')).to_have_text('Offline files are ready.')
    assert backup(p)==data
    restore(data)
    toggle=p.locator('.completedToggle')
    expect(toggle).to_have_text('Show completed (1)')
    expect(p.locator('.done')).to_have_count(0)
    act('focus:a')
    expect(p.locator('.lane')).to_have_count(1)
    assert p.locator('.brand,.heading,.welcome,.house').count()==0
    assert p.locator('.lane').get_attribute('data-lane')=='a'
    expect(toggle).to_have_count(0)
    layout()
    act('log:c0:1')
    expect(toggle).to_have_text('Show completed (1)')
    assert p.locator('[data-id=c1]').count()==1
    act('focus:')
    expect(toggle).to_have_text('Show completed (2)')
    act('completed')
    expect(p.locator('.done')).to_have_count(2)
    assert p.locator('.done strong').first.evaluate('el=>getComputedStyle(el).textDecorationLine')=='line-through'
    p.locator('[data-id=c0] .indicator').nth(1).tap()
    p.tap('[data-act^="remove:"]')
    expect(toggle).to_have_text('Hide completed (1)')
    act('completed')
    act('focus:b')
    expect(p.locator('.card')).to_have_count(0)
    act('focus:a')
    act('page:exercise')
    expect(p.locator('.card')).to_have_count(1)
    p.locator('.indicator').last.tap()
    expect(toggle).to_have_text('Show completed (1)')
    act('completed')
    p.locator('.indicator').last.tap()
    p.tap('[data-act^="xRemove:"]')
    expect(p.locator('.done')).to_have_count(0)
    act('completed')
    act('focus:')
    expect(toggle).to_have_text('Show completed (1)')
    print('PASS populated upgrade, old restore, partial, reveal, strike, undo and shared views')
    act('page:health')
    expect(p.locator('.timeGroup h3')).to_have_text(['Not allocated']*2)
    act('focus:a')
    expect(card('Private')).to_have_count(0)
    group('Routine','morning')
    group('Read','lunch')
    group('Wind down','evening')
    expect(p.locator('.timeGroup h3')).to_have_text(['Not allocated','Breakfast / morning','Lunch','Dinner / evening'])
    expect(card('Routine')).to_contain_text('1/2')
    expect(p.locator('[aria-checked=true]')).to_contain_text('1.5 mL')
    card('Routine').locator('[aria-checked=false]').tap()
    expect(toggle).to_have_text('Show completed (1)')
    assert not p.locator('[data-time=morning]').count()
    act('completed')
    group('Routine','lunch')
    expect(card('Routine')).to_contain_text('2/2')
    card('Routine').locator('.healthTick').last.tap()
    p.get_by_role('button',name='Undo completion',exact=True).tap()
    expect(card('Routine')).to_contain_text('1/2')
    act('completed')
    card('Routine').locator('.grip').tap()
    p.tap('#overlay [data-act$=":morning"]')
    expect(p.locator('[data-time=morning]')).to_contain_text('Routine')
    act('focus:b')
    expect(p.locator('.timeGroup h3')).to_have_text('Not allocated')
    act('focus:a')
    for width,height in [(768,1024),(1024,740)]:
        p.set_viewport_size({'width':width,'height':height})
        layout()
    # Drag with emulated touch from an unallocated group to the morning heading.
    cdp=context.new_cdp_session(p)
    def point(locator):
        box=locator.bounding_box()
        return {'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}
    start_at=point(card('Stretch').locator('.grip'))
    finish_at=point(p.locator('[data-time=morning] h3'))
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[start_at]})
    for step in range(1,13):
        point_at={k:start_at[k]+(finish_at[k]-start_at[k])*step/12 for k in ['x','y']}
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[point_at]})
    p.wait_for_timeout(150)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    expect(p.locator('[data-time=morning] .card')).to_have_count(2)
    cdp.detach()
    p.wait_for_timeout(400)  # Let the touch gesture settle.
    act('focus:')
    act('page:settings')
    current=backup(p)
    assert current['archives']==data['archives']
    for key in ['rows','exercise','start','reset','activity']:
        assert current['week'][key]==data['week'][key],key
    assert current['week']['health'][0]['events']==data['week']['health'][0]['events']
    assert next(plan for plan in current['health']['plans'] if plan['name']=='Routine' and plan['member']=='a')['timeGroup']=='morning'
    print('PASS grouping, drag and tap, hidden plans, tablet layouts and exact history')
    act('page:board')
    act('focus:a')
    act('page:health')
    card('Stretch').locator('.healthTick').tap()
    act('completed')
    expect(toggle).to_have_text('Hide completed (1)')
    context.set_offline(True)
    p.reload()
    expect(p.locator('[data-act="focus:a"]')).to_have_attribute('aria-pressed','true')
    act('page:health')
    expect(toggle).to_have_text('Hide completed (1)')
    expect(p.locator('[data-time=morning] .done')).to_have_count(1)
    act('focus:')
    act('page:settings')
    saved=backup(p)
    saved['focusMember']='a'
    restore(saved)
    expect(p.locator('#app.personal')).to_be_visible()
    act('focus:')
    act('page:settings')
    del saved['focusMember']
    assert backup(p)==saved
    act('page:board')
    act('focus:a')
    p.clock.set_fixed_time(datetime.fromisoformat('2026-12-28T09:00:00+11:00'))
    p.reload()
    act('page:health')
    expect(p.locator('[data-time=morning] .done')).to_have_count(0)
    act('focus:')
    act('page:settings')
    rolled=backup(p)
    assert rolled['week']['start']=='2026-12-28'
    assert rolled['archives'][0]['health']==saved['week']['health']
    assert rolled['archives'][0]['rows'][0]['deferred']['outstanding']==1
    print('PASS offline reopening, saved preferences, backup round trip, rollover and deferrals')
    act('page:health')
    act('xAdd')
    p.tap('[data-act^="xPlan::"]')
    p.fill('#xPlan [name=name]','Quiet time')
    p.select_option('[name=tracking]','once')
    p.select_option('[name=frequency]','daily')
    p.select_option('[name=timeGroup]','evening')
    p.tap('#xPlan [type=submit]')
    expect(p.locator('[data-time=evening]')).to_contain_text('Quiet time')
    act('completed')
    act('focus:a')
    p.set_viewport_size({'width':720,'height':960})
    layout()
    # Two checks in the same group. The second slides under the first.
    button=p.locator('[data-time=evening] .healthTick').first
    pos=point(button)
    p.touchscreen.tap(pos['x'],pos['y'])
    expect(p.locator('[data-time=evening] .card')).to_have_count(1)
    p.touchscreen.tap(pos['x'],pos['y'])
    p.wait_for_timeout(400)
    expect(p.locator('[data-time=evening] .card')).to_have_count(1)
    print('PASS choosing a group on creation and rapid taps after a card disappears')


if __name__=='__main__':
    main(check)
