"""Browser regression checks. All household data and caches are temporary."""
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


def tap(page, action):
    page.locator(f'[data-act="{action}"]').first.tap()


def backup(page):
    with page.expect_download() as saved:
        tap(page, 'backup')
    return json.loads(saved.value.path().read_text(encoding='utf-8'))


def check(context, url, site):
    def open_app():
        page = context.new_page()
        page.clock.set_fixed_time(datetime.fromisoformat('2026-12-21T12:00:00+11:00'))
        page.goto(url)
        page.wait_for_selector('.board')
        return page

    a = open_app()
    tap(a, 'start')
    a.fill('#family [name=name]', 'Test household')
    a.fill('#family [name=person]', 'Alex')
    a.tap('#family [type=submit]')
    a.locator('summary').first.tap()
    a.locator('[data-pick=c0]').check()
    a.get_by_text('Open board (1)').tap()
    a.wait_for_selector('.board')
    tap(a, 'page:settings')
    expect(a.locator('#cacheState')).to_have_text('Offline files are ready.')
    original = backup(a)
    b = open_app()
    tap(b, 'page:settings')

    # Keep a valid preview open across a save in a different tab.
    pending = open_app()
    tap(pending, 'page:settings')
    pending.set_input_files('#restore', {'name': 'original.json', 'mimeType': 'application/json',
                                         'buffer': json.dumps(original).encode()})
    expect(pending.locator('[data-act="confirmRestore"]')).to_be_visible()

    # Save a tick and archive it while B still has the original household open.
    tap(a, 'page:board')
    tap(a, 'log:c0:2026-12-21')
    a.locator('#completion .people span').first.tap()
    a.tap('#completion [type=submit]')
    a.wait_for_selector('.marked')
    a.clock.set_fixed_time(datetime.fromisoformat('2026-12-22T12:00:00+11:00'))
    tap(a, 'cycle')
    tap(a, 'startNow')
    tap(a, 'confirmCycle')
    a.wait_for_selector('#overlay', state='hidden')
    tap(a, 'page:settings')
    current = backup(a)
    assert current['archives'][0]['rows'][0]['events'][0]['by'] == current['members'][0]['id']
    assert current['week']['start'] == '2026-12-22'
    assert backup(b) == current
    expect(b.locator('#notice')).to_contain_text('newer changes')
    # The old tab still has the first cycle in memory. Do not present those
    # totals as the current device or offer a restore that cannot commit.
    b.set_input_files('#restore', {'name': 'earlier.json', 'mimeType': 'application/json',
                                   'buffer': json.dumps(original).encode()})
    expect(b.locator('#notice')).to_contain_text('Reload before restoring')
    expect(b.locator('[data-act="confirmRestore"]')).to_have_count(0)
    assert backup(a) == current
    print('PASS stale restore comparison blocked without changing the household')
    b.tap('#prefs [type=submit]')
    expect(b.locator('main')).to_contain_text('Another tab saved changes')
    assert backup(a) == current
    b.close()
    tap(pending, 'confirmRestore')
    expect(pending.locator('main')).to_contain_text('Another tab saved changes')
    assert backup(a) == current
    pending.close()
    print('PASS save during an open restore preview still blocks replacement')
    print('PASS latest backup from stale tab and continued write protection')

    context.set_offline(True)
    a.reload()
    a.wait_for_selector('.board')
    tap(a, 'page:settings')
    expect(a.locator('#cacheState')).to_have_text('Offline files are ready.')
    a.set_input_files('#restore', {'name': 'original.json', 'mimeType': 'application/json',
                                   'buffer': json.dumps(original).encode()})
    expect(a.locator('#overlay')).to_contain_text('earlier cycle')
    with a.expect_download() as before:
        a.get_by_role('button', name='Save current backup').tap()
    assert json.loads(before.value.path().read_text()) == current
    a.get_by_role('button', name='Cancel').tap()
    assert backup(a) == current
    print('PASS offline restart, pre-restore export and cancellation')

    # Remove a single asset only in this disposable localhost browser context.
    assert a.evaluate("""async () => {
        const cache = await caches.open((await caches.keys())[0])
        return cache.delete('./distribution.mjs')
    }""")
    tap(a, 'page:board')
    tap(a, 'page:settings')
    expect(a.locator('#cacheState')).to_contain_text('incomplete')
    assert backup(a) == current
    context.set_offline(False)
    # Trigger an update in the temporary test copy while A remains open.
    with (site / 'sw.js').open('a') as worker:
        worker.write('\n// Test update\n')
    a.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)')
    expect(a.locator('#cacheState')).to_contain_text('An update is ready')
    assert backup(a) == current
    print('PASS missing asset detection and pending update guidance')


def main(run=check, zone='Australia/Melbourne'):
    root = Path(__file__).resolve().parents[1]
    with TemporaryDirectory() as temp, sync_playwright() as playwright:
        site = Path(temp) / 'home-rhythm'
        site.mkdir()
        for asset in root.iterdir():
            if asset.is_file() and not asset.name.startswith('.'):
                shutil.copyfile(asset, site / asset.name)
        handler = partial(Handler, directory=temp)
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
            try:
                context = browser.new_context(has_touch=True, is_mobile=True,
                    viewport={'width': 1024, 'height': 740}, timezone_id=zone)
                errors = []
                context.on('page', lambda p: p.on('pageerror', lambda e: errors.append(str(e))))
                run(context, f'http://127.0.0.1:{server.server_port}/home-rhythm/', site)
                assert not errors, errors
            finally:
                browser.close()
                server.shutdown()


if __name__ == '__main__':
    main()
