"""Local A4 and privacy regressions. Uses Chromium, Node and PyMuPDF for tests only."""
from copy import deepcopy
from datetime import datetime
import json
from pathlib import Path
import fitz
from dashboard import fixture
from maintenance import main, tap, backup, expect


def check(context, url, site):
    page=context.new_page()
    page.set_default_timeout(6500)
    page.clock.set_fixed_time(datetime.fromisoformat('2026-12-21T12:00:00+11:00'))
    page.goto(url)
    data=fixture(Path(__file__).resolve().parents[1])

    def restore(value):
        page.set_input_files('#restore',{'name':'test.json','mimeType':'application/json',
                                        'buffer':json.dumps(value).encode()})
        tap(page,'confirmRestore')
        page.wait_for_selector('#overlay',state='hidden')
        tap(page,'page:settings')

    def open_form():
        tap(page,'planOpen')
        expect(page.locator('#planForm')).to_be_visible()

    def mark(field,value=True):
        page.locator('#planForm '+field).set_checked(value)

    def select(name,v):
        page.select_option('#planForm [name='+name+']',v)

    def preview(portrait=False):
        select('orientation','portrait' if portrait else 'landscape')
        page.tap('#planForm [type=submit]')
        page.wait_for_selector('.paper')
        assert page.locator('.paper').evaluate_all("""pages=>pages.every(p=>
            p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1&&
            [...p.querySelectorAll('.planGrid>div,.paperBody,.planNote')].every(
            e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1))""")
        papers=page.locator('.paper').count()
        doc=fitz.open(stream=page.pdf(prefer_css_page_size=True),filetype='pdf')
        assert len(doc)==papers,(len(doc),papers)
        texts=[]
        for i,pg in enumerate(doc):
            width,height=(595,842) if portrait else (842,595)
            assert abs(pg.rect.width-width)<2 and abs(pg.rect.height-height)<2
            text=pg.get_text()
            assert 'Handwritten checks' in text and f'{i+1} / {papers}' in text
            assert 'Print preview' not in text and 'Save settings' not in text
            assert all(x>24 and y>24 and x1<width-24 and y1<height-24
                       for x,y,x1,y1,*_ in pg.get_text('words'))
            texts.append(text)
        return texts

    restore(data)
    expect(page.locator('#cacheState')).to_have_text('Offline files are ready.')
    original=backup(page)
    context.set_offline(True)
    page.reload()
    tap(page,'page:settings')
    open_form()
    mark('[value=b]',False)
    blank=' '.join(preview())
    assert 'Alex' in blank and 'Sam' not in blank
    assert 'Exercise' not in blank and 'Health' not in blank and 'Unallocated' not in blank
    assert 'Make dinner' in blank and blank.count('Make dinner')==1
    assert not page.locator('.paper .done').count()
    page.evaluate('()=>{window.printCount=0;window.print=()=>window.printCount++}')
    tap(page,'planPrint')
    assert page.evaluate('window.printCount')==1
    tap(page,'planBack')
    mark('[value=chores]',False)
    mark('[value=exercise]')
    select('mode','progress')
    assert 'Walk' in ' '.join(preview())
    assert page.locator('.paper .done').count()==1
    tap(page,'planBack')
    mark('[value=exercise]',False)
    mark('[value=health]')
    page.set_viewport_size({'width':768,'height':1024})
    assert 'Private' not in page.locator('#routineChoices').inner_text()
    page.locator('#routineChoices label').filter(has_text='Read').locator('input').uncheck()
    text=' '.join(preview(True))
    assert 'Routine' in text and '1.5 mL' in text and 'Read' not in text and 'Private' not in text
    assert 'Example' not in text and page.locator('.paper .done').count()==2
    tap(page,'planBack')
    for field in ['[value=b]','[value=chores]','[value=exercise]','[name=pool]','[name=other]','[name=notes]']:
        mark(field)
    mark('[name=minutes]',False)
    pages=preview()
    full=' '.join(pages)
    assert all(v in full for v in ['Alex','Sam','Unallocated','Other','Health','Exercise','Chores','Example'])
    assert all(v not in full for v in ['Read','Private',' min'])
    tap(page,'planBack')
    select('pages','separate')
    separate=preview(True)
    assert len(separate)>=8 and len(separate)>len(pages)
    for pg in separate:
        assert sum(label+' · ' in pg for label in ['Alex','Sam','Unallocated','Other'])==1
        assert sum('· '+name in pg for name in ['Chores','Exercise','Health'])==1
    tap(page,'close')
    assert backup(page)==original
    print('PASS offline PDF, three individual modules, combined and split, privacy, progress, A4 and unchanged backup')

    large=deepcopy(data)
    h=large['health']
    for i in range(65):
        p=deepcopy(h['plans'][2])
        p.update(id=f'pl{i}',name=f'Item-{i:03} '+('LongLabel'*9 if i%8==0 else 'test'),
                 activity=f'act{i}',timeGroup=['none','morning','lunch','evening'][i%4],
                 notes='End of long note' if i==64 else '')
        if i==0:
            p['notes']='a'*1800+' <em>plain text</em>'
            p['tracking']={'mode':'repeat','count':3,'on':''}
        h['activities'].append(dict(id=p['activity'],name=p['name'],category='Custom'))
        h['plans'].append(p)
        large['week']['health'].append(dict(p,events=[]))
    restore(large)
    stored=backup(page)
    open_form()
    mark('[value=chores]',False)
    mark('[value=health]')
    mark('[name=notes]')
    mark('[value=b]',False)
    for portrait,month in [(True,'2028-02'),(False,'2027-01')]:
        page.fill('[name=month]',month)
        pages=preview(portrait)
        text=' '.join(pages)
        assert len(pages)>3 and all(f'Item-{i:03}' in text for i in range(65))
        assert 'End of long note' in text and '<em>plain text</em>' in text
        assert not page.locator('.paper em').count()
        assert all('Alex' in pg and 'Health' in pg for pg in pages)
        assert page.locator('.paper .planBox').count()>65*27
        tap(page,'planBack')
    tap(page,'close')
    assert backup(page)==stored
    print('PASS large plans, repeated date headers, long names, long notes and no clipping')

    data['health']['enabled']=False
    data['exercise']['enabled']=False
    restore(data)
    open_form()
    assert page.locator('[name=modules]').count()==1
    assert page.locator('#routineChoices input').count()==0
    mark('[value=chores]',False)
    page.tap('#planForm [type=submit]')
    expect(page.locator('.planMessage')).to_contain_text('Choose at least one section')
    mark('[value=chores]')
    second=context.new_page()
    second.clock.set_fixed_time(datetime.fromisoformat('2026-12-21T12:00:00+11:00'))
    second.goto(url)
    tap(second,'focus:a')
    expect(second.locator('#app.personal')).to_be_visible()
    page.tap('#planForm [type=submit]')
    expect(page.locator('.planMessage')).to_contain_text('another tab')
    assert not page.locator('.paper').count()
    print('PASS disabled modules, empty selection and stale-tab guard')


if __name__=='__main__':
    main(check)
