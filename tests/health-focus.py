"""Time-aware personal view with synthetic data, independent of the device zone."""
from datetime import datetime
import json
import os
from pathlib import Path
from playwright.sync_api import expect
from dashboard import fixture
from maintenance import main, tap, backup


def check(context, url, site):
    data = fixture(Path(os.getenv('OLD_APP', Path(__file__).resolve().parents[1])))
    plans = data['health']['plans']
    # Keep a saved First check, including its original amount.
    for plan, labels in zip(plans, [
            ['First', 'Breakfast', 'Dinner', 'After work'], ['Bedtime'],
            ['Morning'], ['Lunch'], ['Bedtime']]):
        plan['tracking'].update(mode='named', labels=labels)
        if plan == plans[0]:
            plan['tracking']['amount'] = dict(value='2.25', unit='mL')
        next(row for row in data['week']['health'] if row['id']==plan['id']).update(plan)

    p=context.new_page()
    p.set_default_timeout(6000)
    def at(time, day=21):
        return datetime.fromisoformat(f'2026-12-{day}T{time}+11:00')
    p.clock.install(time=at('10:58:00'))
    p.clock.pause_at(at('10:59:55'))
    p.goto(url)
    p.wait_for_selector('.board')
    p.evaluate('navigator.serviceWorker.ready.then(r=>r.scope)')

    def restore(d):
        p.set_input_files('#restore',{'name':'old.json','mimeType':'application/json',
                                      'buffer':json.dumps(d).encode()})
        tap(p,'confirmRestore')
        expect(p.locator('#overlay')).to_be_hidden()
    def mode(value):
        tap(p,'period:'+value)
        expect(p.locator('.periods [aria-pressed=true]')).to_have_attribute('data-act','period:'+value)
    def heading(name):
        expect(p.locator('.timeGroup h3:visible')).to_have_text(name)
    def box(text):
        return p.locator('.healthPage .healthTick').filter(has_text=text)
    def layout(w,h):
        p.set_viewport_size(dict(width=w,height=h))
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        assert p.locator('.board').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert p.locator('.periods button,.healthTick:visible').evaluate_all(
            'els=>els.every(el=>el.offsetHeight>=44&&el.offsetWidth>=44&&el.scrollWidth<=el.clientWidth+1)')
        if os.getenv('CAPTURE'):
            p.screenshot(path=os.environ['CAPTURE']+str(w)+'.png')

    restore(data)
    tap(p,'page:settings')
    assert backup(p)==data
    tap(p,'page:health')
    expect(p.locator('.periods')).to_have_count(0)
    tap(p,'focus:a')
    heading(['Not allocated','Breakfast / morning','Lunch','Dinner / evening'])
    expect(box('First')).to_have_text('First · 1.5 mL')
    expect(box('Breakfast')).to_have_text('Breakfast · 2.25 mL')
    expect(box('Dinner')).to_have_text('Dinner · 2.25 mL')
    assert not p.get_by_text('Private',exact=True).count()
    mode('auto')
    heading('Breakfast / morning')
    assert not box('Dinner').count()
    p.locator('.unassigned summary').tap()
    expect(box('After work')).to_be_visible()
    p.locator('.unassigned summary').tap()
    box('Breakfast').tap()
    expect(p.locator('.completedToggle')).to_have_text('Show completed (1)')
    tap(p,'completed')
    expect(box('Breakfast')).to_have_attribute('aria-checked','true')
    tap(p,'completed')
    context.set_offline(True)
    p.clock.fast_forward(5100)
    heading('Lunch')
    earlier=p.locator('.earlierList')
    expect(earlier.locator('summary')).to_have_text('1 earlier routine not recorded')
    earlier.locator('summary').tap()
    expect(earlier).to_contain_text('Stretch')
    assert not earlier.locator('button').count()
    layout(1024,740)
    layout(768,1024)
    layout(390,844)
    mode('evening')
    expect(box('Dinner')).to_have_attribute('aria-checked','false')
    box('Dinner').tap()
    expect(p.locator('.completedToggle')).to_have_text('Show completed (1)')
    mode('all')
    expect(p.locator('.completedToggle')).to_have_text('Show completed (2)')
    tap(p,'completed')
    expect(box('Dinner')).to_have_attribute('aria-checked','true')
    box('Dinner').tap()
    p.get_by_role('button',name='Undo completion',exact=True).tap()
    expect(box('Dinner')).to_have_attribute('aria-checked','false')
    expect(box('Breakfast')).to_have_attribute('aria-checked','true')
    tap(p,'completed')
    print('PASS scheduled groups, saved/current quantities, offline Auto, earlier review, manual filters and independent undo')
    p.set_viewport_size(dict(width=1024,height=740))
    # Explicitly group just one custom label and override Dinner.
    box('Dinner').locator('xpath=ancestor::article').locator('.cardname').tap()
    p.tap('[data-act^="xEdit:"]')
    p.locator('.customRow').last.locator('select').select_option('lunch')
    p.get_by_label('Display group for Dinner').select_option('none')
    p.tap('#xPlan [type=submit]')
    expect(p.locator('[data-time=lunch]')).to_contain_text('After work')
    expect(p.locator('[data-time=none]')).to_contain_text('Dinner')
    mode('auto')
    tap(p,'focus:b')
    expect(p.locator('.periods [aria-pressed=true]')).to_have_text('All day')
    tap(p,'focus:a')
    heading('Lunch')
    tap(p,'focus:')
    tap(p,'page:settings')
    saved=backup(p)
    for key in ['archives','chores','exercise','members']:
        assert saved[key]==data[key]
    for key in ['rows','start','reset','exercise','activity']:
        assert saved['week'][key]==data['week'][key]
    row=saved['week']['health'][0]
    assert row['id']==plans[0]['id']
    assert row['tracking']['labels']==plans[0]['tracking']['labels']
    assert row['events'][0]==data['week']['health'][0]['events'][0]
    assert len(row['events'])==2 and row['events'][1]['occasion']=='Breakfast'
    assert row['events'][1]['plannedAmount']==plans[0]['tracking']['amount']
    p.locator('#healthHours summary').tap()
    p.fill('[name=period2]','11:00')
    p.tap('#prefs [type=submit]')
    expect(p.locator('#notice')).to_contain_text('increasing')
    p.fill('[name=period2]','14:30')
    p.tap('#prefs [type=submit]')
    expect(p.locator('#notice')).to_contain_text('Settings saved')
    saved=backup(p)
    assert saved['health']['starts']==['05:00','11:00','14:30']
    restore(saved)
    tap(p,'page:settings')
    assert backup(p)==saved
    tap(p,'page:health')
    tap(p,'focus:a')
    expect(p.locator('.periods [aria-pressed=true]')).to_have_text('Auto')
    p.reload()
    tap(p,'page:health')
    heading('Lunch')
    expect(box('After work')).to_be_visible()
    mode('morning')
    p.clock.fast_forward(210*60000)
    heading('Breakfast / morning')
    mode('auto')
    heading('Dinner / evening')
    expect(earlier.locator('summary')).to_have_text('3 earlier routines not recorded')
    p.clock.set_system_time(at('00:01:00',22))
    p.evaluate("window.dispatchEvent(new Event('pageshow'))")
    expect(p.locator('.dates')).to_contain_text('22 Dec')
    heading('Dinner / evening')
    expect(earlier).to_have_count(0)
    assert not box('After work').count()
    p.clock.set_system_time(at('05:01:00',22))
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    heading('Breakfast / morning')
    expect(box('Morning')).to_have_attribute('aria-checked','false')
    print('PASS overrides, independent views, backup round trip, offline restart, custom periods, sleep and household date')


if __name__=='__main__':
    main(check,zone='UTC')
