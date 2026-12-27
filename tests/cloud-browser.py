"""Two isolated Chromium profiles, local Auth + Firestore emulators only."""
import json
import os
from datetime import datetime
from pathlib import Path
from secrets import token_hex
import subprocess
from urllib.request import Request, urlopen, build_opener, ProxyHandler
from playwright.sync_api import expect
from maintenance import main, tap, backup
from dashboard import fixture

def account():
    email=token_hex(7)+'@example.invalid'
    password=token_hex(22)
    open_local=build_opener(ProxyHandler({})).open
    r=Request('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',
        data=json.dumps(dict(email=email,password=password,returnSecureToken=True)).encode(),
        headers={'Content-Type':'application/json'})
    uid=json.load(open_local(r))['localId']
    r=Request('http://127.0.0.1:8080/v1/projects/demo-rhythm/databases/(default)/documents/pilots/'+uid,
        data=b'{"fields":{"enabled":{"booleanValue":true}}}',method='PATCH',
        headers={'Content-Type':'application/json','Authorization':'Bearer owner'})
    open_local(r).read()
    return email,password,uid

def check(context,url,site):
    root=Path(__file__).resolve().parents[1]
    import shutil
    build=site.parent/'build'
    subprocess.run(['node','cloud/build.mjs','--emulator',str(build)],check=True)
    shutil.copytree(build,site,dirs_exist_ok=True)
    data=fixture(Path(os.getenv('OLD_APP',root)))
    alex,sam=account(),account()
    second=context.browser.new_context(viewport={'width':768,'height':1024},is_mobile=True,has_touch=True,timezone_id='Australia/Melbourne')
    errors=[]
    def device(ctx):
        p=ctx.new_page()
        p.set_default_timeout(11000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time(datetime.fromisoformat('2026-12-21T12:00:00+11:00'))
        p.goto(url)
        p.wait_for_selector('.board')
        p.evaluate('navigator.serviceWorker.ready.then(r=>r.scope)')
        return p
    def sign_in(p,user):
        tap(p,'page:settings')
        tap(p,'cloud-connect')
        p.fill('#cloud-login [name=email]',user[0])
        p.fill('#cloud-login [name=password]',user[1])
        with p.expect_navigation():
            p.tap('#cloud-login button[type=submit]')
        tap(p,'page:settings')
        expect(p.locator('.cloud')).to_contain_text(user[2])
    def synced(p):
        expect(p.locator('.syncBadge')).to_have_text('Up to date',timeout=18000)
    def join(p,h):
        tap(p,'cloud-join')
        p.fill('#cloud-open [name=houseCode]',h)
        with p.expect_navigation():
            p.tap('#cloud-open button[type=submit]')
        synced(p)
    def create(p):
        tap(p,'cloud-upload')
        with p.expect_download() as f:
            tap(p,'cloud-prepare')
        assert json.loads(f.value.path().read_text())==data
        with p.expect_navigation():
            tap(p,'cloud-publish')
        synced(p)
        tap(p,'page:settings')
        assert backup(p)==data
        return p.locator('.cloud code').last.inner_text()
    a=device(context)
    a.set_input_files('#restore',{'name':'sample.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    tap(a,'confirmRestore')
    a.wait_for_selector('#overlay',state='hidden')
    sign_in(a,alex)
    assert backup(a)==data
    h=create(a)
    b=device(second)
    sign_in(b,sam)
    tap(a,'cloud-manage')
    a.fill('#cloud-invite [name=uid]',sam[2])
    a.tap('#cloud-invite button[type=submit]')
    expect(a.locator('#overlay')).to_contain_text('invited')
    tap(a,'close')
    join(b,h)
    tap(b,'page:settings')
    assert backup(b)==data
    print('PASS email sign-in, consent, v16 migration, invitation, second-device hydration, full backup equality',flush=True)
    for p in [a,b]:
        tap(p,'page:health')
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
    a.locator('[data-lane=a] .card').filter(has_text='Stretch').locator('.healthTick').tap()
    expect(b.locator('.completedToggle')).to_have_text('Show completed (1)',timeout=18000)
    second.set_offline(True)
    b.locator('[data-lane=a] .card').filter(has_text='Read').locator('.healthTick').tap()
    expect(b.locator('.syncBadge')).to_have_text('Changes waiting to sync')
    b.reload()
    tap(b,'page:health')
    expect(b.locator('.completedToggle')).to_have_text('Show completed (2)')
    a.locator('[data-lane=a] .card').filter(has_text='Wind down').locator('.healthTick').tap()
    expect(a.locator('.completedToggle')).to_have_text('Show completed (2)')
    second.set_offline(False)
    for p in [a,b]:
        expect(p.locator('.completedToggle')).to_have_text('Show completed (3)',timeout=25000)
        synced(p)
        tap(p,'page:settings')
    backup_snapshot=backup(a)
    assert backup_snapshot==backup(b)
    print('PASS real-time delivery, offline edit and restart, divergent changes and automatic catch-up',flush=True)
    # Two independent event IDs for the same named occasion must never
    # become two checks. Keep both exports before resolving on the device.
    for p in [a,b]:
        tap(p,'page:health')
    second.set_offline(True)
    for p in [b,a]:
        p.locator('[data-lane=b] .healthTick').first.tap()
        expect(p.locator('[data-lane=b] .healthTick').first).to_have_attribute("aria-checked","true")
    expect(b.locator('.syncBadge')).to_have_text('Changes waiting to sync')
    synced(a)
    second.set_offline(False)
    expect(b.locator('.syncBadge')).to_contain_text('Needs attention',timeout=25000)
    for p in [a,b]:
        tap(p,'page:settings')
    backup_snapshot=backup(a)
    local=backup(b)
    assert local!=backup_snapshot
    tap(b,'cloud-review')
    for action,expected in [('cloud-copies',local),('cloud-remoteCopy',backup_snapshot)]:
        with b.expect_download() as f:
            tap(b,action)
        assert json.loads(f.value.path().read_text())==expected
    with b.expect_navigation():
        tap(b,'cloud-resolve')
    synced(b)
    tap(b,'page:settings')
    assert backup(b)==backup_snapshot
    print('PASS duplicate occasion, saved both versions before explicit conflict resolution',flush=True)
    with b.expect_navigation():
        tap(b,'cloud-logout')
        tap(b,'cloud-end')
    expect(b.locator('.welcome')).to_be_visible()
    with a.expect_navigation():
        tap(a,'cloud-disconnect')
        tap(a,'cloud-leave')
    tap(a,'page:settings')
    assert backup(a)==data
    other=create(a)
    assert other!=h
    join(a,h)
    tap(a,'page:health')
    expect(a.locator('.completedToggle')).to_have_text('Show completed (3)')
    tap(a,'page:settings')
    tap(a,'cloud-forget')
    with a.expect_download() as f:
        tap(a,'cloud-exportBeforeErase')
    assert json.loads(f.value.path().read_text())==backup_snapshot
    with a.expect_navigation():
        tap(a,'cloud-erase')
    tap(a,'page:settings')
    assert backup(a)==data
    join(a,h)
    tap(a,'page:settings')
    assert backup(a)==backup_snapshot
    print('PASS scoped offline copy removal and reopening from server',flush=True)
    assert not errors, errors
    print('PASS sign-out, disconnect, untouched local board and switching between independent homes',flush=True)
    second.close()

if __name__=='__main__':
    main(check)
