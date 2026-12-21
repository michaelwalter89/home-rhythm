"""Run with Playwright and optionally OLD_APP pointing to a v11 checkout."""
from datetime import datetime
from pathlib import Path
import json
import os
import shutil

from playwright.sync_api import expect
from maintenance import main, tap, backup


def install(source, site):
    for asset in source.iterdir():
        if asset.is_file() and not asset.name.startswith('.'):
            shutil.copyfile(asset, site / asset.name)


def check(context, url, site):
    # Different browser zone to make a device-time reset fail the test.
    def open_app(date='2026-12-21T23:59:45+11:00'):
        page = context.new_page()
        page.set_default_timeout(6000)
        page.clock.set_fixed_time(datetime.fromisoformat(date))
        page.goto(url)
        page.wait_for_selector('.board')
        return page

    def save(selector):
        p.tap(selector+' [type=submit]')
        p.wait_for_selector('#overlay', state='hidden')

    def prefs(enabled):
        tap(p,'page:settings')
        p.fill('#prefs [name=zone]','Australia/Melbourne')
        p.locator('#prefs [name=health]').set_checked(enabled)
        p.locator('#prefs [name=exercise]').check()
        p.tap('#prefs [type=submit]')
        expect(p.locator('[data-act="page:health"]')).to_have_count(int(enabled))

    def add(name):
        tap(p,'xAdd')
        p.locator('[data-act^="xPlan::"]').tap()
        p.fill('#xPlan [name=name]',name)

    def configure(mode, schedule='daily'):
        p.select_option('#xPlan [name=tracking]',mode)
        p.select_option('#xPlan [name=frequency]',schedule)

    def card(name):
        return p.locator('.healthPage article').filter(has=p.get_by_text(name,exact=True))

    def ticks(name):
        return card(name).get_by_role('checkbox')

    def edit(name):
        card(name).locator('.cardname').tap()
        p.tap('[data-act^="xEdit:"]')

    def restore(data):
        p.set_input_files('#restore',{'name':'sample.json','mimeType':'application/json',
                                      'buffer':json.dumps(data).encode()})
        tap(p,'confirmRestore')
        p.wait_for_selector('#overlay',state='hidden')

    def export():
        tap(p,'page:settings')
        return backup(p)

    old_app=os.getenv('OLD_APP')
    if old_app:
        install(Path(old_app),site)
    p=open_app()
    p.evaluate('navigator.serviceWorker.ready.then(r=>r.scope)')
    tap(p,'start')
    p.fill('#family [name=name]','Sample home')
    p.fill('#family [name=person]','Alex')
    p.tap('#family [type=submit]')
    p.locator('summary').first.tap()
    p.locator('[data-pick=c0]').check()
    p.get_by_text('Open board (1)').tap()
    p.wait_for_selector('.board')
    prefs(True)
    tap(p,'page:exercise')
    add('Sample walk')
    p.select_option('#xPlan [name=frequency]','count')
    p.fill('#xPlan [name=count]','2')
    save('#xPlan')
    p.locator('.indicator').first.tap()
    p.wait_for_selector('.marked')
    if old_app:
        tap(p,'page:health')
        add('Weekly plan')
        p.select_option('#xPlan [name=frequency]','count')
        p.fill('#xPlan [name=count]','3')
        save('#xPlan')
        p.locator('.indicator').first.tap()
        p.wait_for_selector('.marked')
        old=export()
        install(Path(__file__).resolve().parents[1],site)
        p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)')
        p.wait_for_function('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)')
        outside=context.new_page()
        outside.goto(url+'../')
        p.close()
        outside.wait_for_function('caches.keys().then(names=>names.length===1 && !names[0].endsWith(":11"))')
        outside.close()
        p=open_app()
        assert export()==old
        restore(old)
        assert export()==old
        tap(p,'page:health')
        p.get_by_role('button',name='Got it').tap()
        p.locator('.healthReview').tap()
        assert p.input_value('#xPlan [name=tracking]')==''
        assert p.input_value('#xPlan [name=count]')==''
        configure('once')
        save('#xPlan')
        expect(card('Weekly plan')).to_contain_text('0/1')
        expect(card('Weekly plan')).to_contain_text('Also recorded today')
        assert export()['week']['health'][0]['events']==old['week']['health'][0]['events']
        print('PASS real v11 database and file upgrade, earlier records kept separate')
    baseline=export()
    tap(p,'page:health')
    expect(p.locator('.dates')).to_contain_text('21 Dec')
    assert p.locator('.resetDate').count()==0
    add('One')
    configure('once')
    save('#xPlan')
    ticks('One').tap()
    tap(p, 'completed')
    expect(card('One')).to_contain_text('1/1')
    ticks('One').tap()
    p.get_by_role('button',name='Undo completion',exact=True).tap()
    expect(card('One')).to_contain_text('0/1')
    add('Stretch')
    configure('repeat')
    p.fill('#xPlan [name=count]','3')
    save('#xPlan')
    assert ticks('Stretch').count()==3
    ticks('Stretch').nth(1).evaluate('el=>{el.click();el.click()}')
    expect(card('Stretch')).to_contain_text('1/3')
    ticks('Stretch').nth(0).tap()
    ticks('Stretch').nth(2).tap()
    expect(card('Stretch')).to_contain_text('3/3')
    edit('Stretch')
    p.fill('#xPlan [name=count]','4')
    save('#xPlan')
    expect(card('Stretch')).to_contain_text('3/4')
    add('Named')
    configure('named','days')
    p.check('[name=days][value="1"]')
    for name in ['Breakfast','Lunch','Dinner']:
        p.check('[name=occasion][value="'+name+'"]')
    tap(p,'xAddLabel')
    p.fill('[name=custom]','After work')
    save('#xPlan')
    # One routine now has a card in each of its four display groups.
    expect(card('Named')).to_have_count(4)
    expect(ticks('Named')).to_have_count(4)
    ticks('Named').filter(has_text='Lunch').tap()
    expect(card('Named').locator('[aria-checked=true]')).to_have_count(1)
    expect(p.locator('#notice')).to_be_hidden()
    assert card('Named').locator('[aria-checked=true]').inner_text().strip()=='Lunch'
    ticks('Named').filter(has_text='After work').tap()
    expect(card('Named').locator('[aria-checked=true]')).to_have_count(2)
    expect(card('Named').locator('[aria-checked=false]')).to_have_count(2)
    for box in ticks('Named').all():
        expect(box).to_be_visible()
        size=box.bounding_box()
        assert size['width']>=44 and size['height']>=44
    p.set_viewport_size({'width':720,'height':960})
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    assert card('Named').evaluate_all('cards=>cards.every(c=>c.scrollWidth<=c.clientWidth)')
    p.set_viewport_size({'width':1024,'height':740})
    edit('One')
    p.check('#xPlan [name=hidden]')
    save('#xPlan')
    assert not card('One').count()
    p.tap('.hiddenPlans')
    p.get_by_role('button',name='One',exact=True).tap()
    p.locator('#overlay .healthTick').tap()
    p.wait_for_selector('#overlay',state='hidden')
    current=export()
    for key in ['exercise','rows','reset','start','activity']:
        assert current['week'][key]==baseline['week'][key]
    prefs(False)
    prefs(True)
    assert export()==current
    restore(current)
    assert export()==current
    print('PASS touch, hidden, named, repeat, rapid duplicate, undo, target edit and full backup equality')
    context.set_offline(True)
    tap(p,'page:health')
    # The household clock reaches midnight while the device is at 13:00 UTC.
    p.clock.set_fixed_time(datetime.fromisoformat('2026-12-22T00:00:02+11:00'))
    expect(p.locator('.dates')).to_contain_text('22 Dec',timeout=20000)
    expect(card('Stretch')).to_contain_text('0/4')
    assert card('Named').count()==0
    ticks('Stretch').first.tap()
    expect(card('Stretch')).to_contain_text('1/4')
    p.close()
    p=open_app('2026-12-23T00:00:02+11:00')
    tap(p,'page:health')
    expect(card('Stretch')).to_contain_text('0/4')
    tap(p,'page:history')
    tap(p,'xTab:2')
    p.get_by_role('button',name='Previous day').tap()
    expect(p.locator('.panel h2')).to_have_text('1 completion')
    p.get_by_role('button',name='Previous day').tap()
    expect(p.locator('.panel')).to_contain_text('Lunch')
    expect(p.locator('.panel')).to_contain_text('After work')
    p.get_by_role('button',name='Next day').tap()
    expect(p.locator('.panel h2')).to_have_text('1 completion')
    p.select_option('#xFilters [name=period]','all')
    expect(p.locator('.panel').first).to_contain_text('After work')
    tap(p,'xTab:1')
    expect(p.locator('#xFilters [name=period]')).to_have_value('')
    tap(p,'page:exercise')
    expect(p.locator('.marked')).to_have_count(1)
    print('PASS offline date changes, closed midnight, scheduled weekdays and daily history')


if __name__=='__main__':
    main(check, zone='UTC')
