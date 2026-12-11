"""End-to-end browser tests (Playwright/Chromium). Run: python3 tests/e2e.py
Serves the app on localhost, then exercises Student Mode, Smart Teacher, exams/timer,
Parent Mode, offline mode and persistence on iPad mini, phone and desktop viewports."""
import json, os, subprocess, sys, time, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = 8765
results = []
def rec(name, ok, detail=''):
    results.append((name, bool(ok), detail)); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else ' :: ' + str(detail)))

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://localhost:{PORT}/index.html'

INIT = """
window.__spoken=[];
const _S=window.speechSynthesis; if(_S){ _S.speak=function(u){window.__spoken.push(u.lang+'|'+u.text.slice(0,40));}; }
"""

def answer_current(page, correct=True):
    """Answer the current question through real clicks. Returns question type."""
    q = page.evaluate("()=>{const q=__SP_UI.ui.run.q;return {type:q.type,answer:q.answer,tiles:q.tiles||null,pairs:q.pairs||null,n:(q.choices||[]).length}}")
    t = q['type']
    if t in ('mc', 'tf'):
        i = q['answer'] if correct else (q['answer'] + 1) % q['n']
        page.click(f'.ch[data-i="{i}"]')
    elif t == 'input':
        val = str(q['answer'] if correct else q['answer'] + 1)
        for d in val: page.click(f'.keypad button[data-k="{d}"]')
        page.click('.keypad button[data-k="ok"]')
    elif t == 'order':
        order = q['answer'] if correct else list(reversed(q['answer']))
        used = set()
        for w in order:
            idx = next(i for i, x in enumerate(q['tiles']) if x == w and i not in used); used.add(idx)
            page.click(f'.tiles .tl[data-i="{idx}"]')
        page.click('[data-act="orderCheck"]')
    elif t == 'match':
        for i in range(len(q['pairs'])):
            page.click(f'.mt[data-act="mL"][data-i="{i}"]'); page.click(f'.mt[data-act="mR"][data-i="{i}"]')
    elif t == 'speak':
        page.click('[data-act="spoke"]')
    return t

def all_acts(page):
    return page.evaluate("()=>{const A=__SP_UI.A;return Array.from(document.querySelectorAll('[data-act]')).map(e=>e.dataset.act).filter(a=>!A[a])}")

def run_device(p, name, ctx_args):
    errs = []
    browser = p.chromium.launch()
    ctx = browser.new_context(**ctx_args)
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and 'status of 504' not in m.text else None)
    page.goto(URL); page.wait_for_selector('#wname', timeout=8000)
    rec(f'[{name}] app opens (welcome screen)', True)
    sw = page.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1")
    rec(f'[{name}] no horizontal overflow on welcome', sw)
    page.fill('#wname', 'น้องทดสอบ'); page.fill('#wpin', '1234'); page.click('#wf button[type=submit]')
    page.wait_for_selector('text=เริ่มเกมประเมิน')
    rec(f'[{name}] onboarding → Student Mode home', True)
    bad = all_acts(page); rec(f'[{name}] every home button has a handler', not bad, bad)
    # --- initial assessment
    page.click('text=เริ่มเกมประเมิน'); page.wait_for_selector('.qcard')
    n = 0
    while page.evaluate("()=>!!(__SP_UI.ui.run)") and n < 80:
        answer_current(page, correct=(n % 3 != 2)); n += 1
        page.click('.tutor [data-act="next"]')
    rec(f'[{name}] initial assessment completes ({n} items, adaptive)', page.is_visible('text=ประเมินเสร็จแล้ว'), n)
    done = page.evaluate("()=>Engine.load().meta.assessmentDone")
    rec(f'[{name}] assessment flag saved', done)
    page.click('[data-act="home"] >> nth=-1')
    # --- plan block + Smart Teacher wrong-answer flow
    page.wait_for_selector('.plan')
    blocks = page.locator('.plan [data-act="planBlock"]').count()
    rec(f'[{name}] daily plan shows blocks', blocks >= 3, blocks)
    page.click('.plan [data-act="planBlock"] >> nth=0'); page.wait_for_selector('.qcard')
    # make sure current question is MC for tutor flow test
    for _ in range(12):
        if page.evaluate("()=>__SP_UI.ui.run.q.type")=='mc': break
        answer_current(page, True); page.click('.tutor [data-act="next"]')
    t = page.evaluate("()=>__SP_UI.ui.run.q.type")
    if t == 'mc':
        answer_current(page, correct=False)
        hint_ok = page.is_visible('.tutor >> text=คำใบ้')
        rec(f'[{name}] 1st wrong → no "Wrong" only; hint + retry offered', hint_ok and not page.is_visible('text=Incorrect'))
        # wrong again with a different option
        q = page.evaluate("()=>({a:__SP_UI.ui.run.q.answer,n:__SP_UI.ui.run.q.choices.length,d:__SP_UI.ui.run.disabled})")
        other = next(i for i in range(q['n']) if i != q['a'] and i not in q['d'])
        page.click(f'.ch[data-i="{other}"]')
        rec(f'[{name}] 2nd wrong → step-by-step explanation + correct answer', page.is_visible('.tutor >> text=ทีละขั้น') and page.is_visible('.tutor >> text=คำตอบที่ถูก'))
        rec(f'[{name}] similar-question button offered', page.is_visible('[data-act="similar"]'))
        sk = page.evaluate("()=>__SP_UI.ui.run.q.skill")
        page.click('[data-act="similar"]'); page.wait_for_selector('.qcard')
        sim = page.evaluate("()=>({s:__SP_UI.ui.run.items[__SP_UI.ui.run.i].similar,k:__SP_UI.ui.run.q.skill})")
        rec(f'[{name}] similar question uses same skill', sim['s'] and sim['k'] == sk, sim)
        # fail the similar one twice → alternative explanation
        if page.evaluate("()=>__SP_UI.ui.run.q.type") == 'mc':
            answer_current(page, False)
            q = page.evaluate("()=>({a:__SP_UI.ui.run.q.answer,n:__SP_UI.ui.run.q.choices.length,d:__SP_UI.ui.run.disabled})")
            other = next(i for i in range(q['n']) if i != q['a'] and i not in q['d'])
            page.click(f'.ch[data-i="{other}"]')
            rec(f'[{name}] failing similar → different explanation (not repeated)', page.is_visible('.tutor >> text=ลองคิดอีกแบบ'))
    spoken = page.evaluate("()=>window.__spoken")
    rec(f'[{name}] Thai voice requested', any(s.startswith('th-TH') for s in spoken), spoken[:3])
    page.click('[data-act="quitRun"]')
    # English voice: open en lesson & press speaker
    page.click('[data-act="lessons"]'); page.click('[data-act="lessonSubj"][data-id="en"]'); page.click('[data-act="openLesson"][data-id="en.vocab"]')
    page.click('[data-act="practiceSkill"][data-id="en.vocab"] >> nth=0'); page.wait_for_selector('.qcard')
    page.click('.prompt [data-act="say"]')
    spoken = page.evaluate("()=>window.__spoken")
    rec(f'[{name}] English voice requested', any(s.startswith('en-US') for s in spoken), spoken[-3:])
    page.click('[data-act="quitRun"]')
    # --- lessons for every subject
    ok_all = True; detail = []
    for sj in ['th', 'en', 'ma', 'sc', 'iq', 'gk', 'mep']:
        page.click('[data-act="lessons"]')
        if page.is_visible('[data-act="lessonSubj"][data-id=""]'): page.click('[data-act="lessonSubj"][data-id=""]')
        page.click(f'[data-act="lessonSubj"][data-id="{sj}"]')
        ids = page.evaluate("()=>Array.from(document.querySelectorAll('[data-act=openLesson]')).map(e=>e.dataset.id)")
        for sid in ids:
            page.click(f'[data-act="openLesson"][data-id="{sid}"]')
            if not page.is_visible('text=ตัวอย่างจากครู'): ok_all = False; detail.append(sid)
            page.click('[data-act="lessonSubj"].back')
        page.click('[data-act="home"] >> nth=-1')
    rec(f'[{name}] every lesson in all 7 subjects opens', ok_all, detail)
    # --- practice per subject: 3 questions each
    page.click('[data-act="practice"]')
    for sj in ['th', 'en', 'ma', 'sc', 'iq', 'gk', 'mep']:
        page.click(f'[data-act="practiceSubj"][data-id="{sj}"]'); page.wait_for_selector('.qcard')
        for _ in range(3):
            answer_current(page, True); page.click('.tutor [data-act="next"]')
        page.click('[data-act="quitRun"]'); page.click('[data-act="practice"]')
    rec(f'[{name}] exercises work in every subject', True)
    # --- exam: subject test with auto-submit
    page.click('[data-act="home"] >> nth=-1'); page.click('[data-act="exam"]')
    page.click('[data-act="exam"][data-k="subject"][data-s="ma"]'); page.click('#goExam'); page.wait_for_selector('#timer')
    t1 = page.inner_text('#timer'); time.sleep(1.6); t2 = page.inner_text('#timer')
    rec(f'[{name}] exam countdown runs', t1 != t2, (t1, t2))
    for _ in range(2):
        tp = page.evaluate("()=>__SP_UI.ui.run.q.type")
        if tp == 'mc':
            answer_current(page, True); page.click('[data-act="examNext"]')
        else:
            answer_current(page, True)
    # reload mid-exam → resume
    page.reload(); page.wait_for_selector('#timer', timeout=6000)
    rec(f'[{name}] exam resumes after reload (no data loss)', page.evaluate("()=>__SP_UI.ui.run.answers.filter(Boolean).length>=2"))
    page.evaluate("()=>{__SP_UI.ui.run.deadline=Date.now()-10}"); page.wait_for_selector('text=ส่งอัตโนมัติเมื่อหมดเวลา', timeout=5000)
    rec(f'[{name}] time up → exam auto-submitted', True)
    ex = page.evaluate("()=>{const e=Engine.load().exams.slice(-1)[0];return {s:e.score,t:e.total,auto:e.auto,ms:e.items.filter(i=>i.answered).map(i=>i.ms)}}")
    rec(f'[{name}] score & per-question time saved', ex['auto'] and ex['t'] == 10 and ex['s'] >= 2 and all(m > 0 for m in ex['ms']), ex)
    page.click('[data-act="explainItem"] >> nth=0'); rec(f'[{name}] exam explanation modal', page.is_visible('.modal >> text=คำตอบที่ถูก')); page.click('.modal [data-act="closeModal"]')
    # --- timed practice: per-question timeout advances
    page.click('[data-act="exam"].back'); page.click('[data-act="exam"][data-k="timed"]'); page.click('#goExam'); page.wait_for_selector('#timer')
    page.evaluate("()=>{__SP_UI.ui.run.qStart=Date.now()-60000}"); time.sleep(0.8)
    rec(f'[{name}] timed practice: question auto-advances at 0s', page.evaluate("()=>__SP_UI.ui.run && __SP_UI.ui.run.i===1 && __SP_UI.ui.run.answers[0].timeout"))
    page.click('[data-act="quitRun"]'); page.click('#qx'); page.wait_for_selector('text=คะแนน')
    # full mock + mep mock start
    for k in ['full', 'mep', 'review']:
        page.click('[data-act="exam"].back') if page.is_visible('[data-act="exam"].back') else None
        page.click(f'[data-act="exam"][data-k="{k}"]')
        if page.is_visible('#goExam'):
            page.click('#goExam'); page.wait_for_selector('.qcard')
            total = page.evaluate("()=>__SP_UI.ui.run.items.length")
            rec(f'[{name}] {k} exam starts ({total} items)', total >= 1)
            page.click('[data-act="quitRun"]'); page.click('#qx'); page.wait_for_selector('text=คะแนน')
    # history visible
    page.click('[data-act="exam"].back'); rec(f'[{name}] exam history listed', page.locator('[data-act="showExam"]').count() >= 3)
    # --- review
    page.click('[data-act="home"] >> nth=-1'); page.click('[data-act="review"]')
    wn = page.evaluate("()=>Engine.derive().wrong.length")
    if wn:
        page.click('[data-act="reviewWrong"]'); page.wait_for_selector('.qcard')
        rec(f'[{name}] review of wrong answers starts', page.evaluate("()=>__SP_UI.ui.run.items[0].review===true"))
        page.click('[data-act="quitRun"]')
    page.click('[data-act="rewards"]'); rec(f'[{name}] rewards page', page.is_visible('text=เหรียญรางวัล'))
    # --- parent mode
    page.click('[data-act="parent"]'); page.wait_for_selector('.pinpad')
    for d in '9999': page.click(f'.pinpad [data-k="{d}"]')
    rec(f'[{name}] wrong PIN rejected', page.is_visible('.pinpad'))
    for d in '1234': page.click(f'.pinpad [data-k="{d}"]')
    page.wait_for_selector('text=โหมดผู้ปกครอง')
    tab_ok = True
    for tb in ['dash', 'report', 'skills', 'history', 'plan', 'advice', 'settings']:
        page.click(f'[data-act="ptab"][data-id="{tb}"]')
        if page.is_visible('text=เกิดข้อผิดพลาด'): tab_ok = False
        bad = all_acts(page)
        if bad: tab_ok = False
    rec(f'[{name}] all Parent Mode tabs render, all buttons wired', tab_ok)
    page.click('[data-act="ptab"][data-id="advice"]')
    rec(f'[{name}] parent report separates facts vs assumptions', page.is_visible('text=สิ่งที่ระบบสังเกตได้') and page.is_visible('text=ข้อสันนิษฐาน'))
    rec(f'[{name}] no diagnosis claims (ADHD)', 'ADHD' not in page.content())
    page.click('[data-act="ptab"][data-id="report"]'); page.click('[data-act="rdays"][data-d="30"]')
    rec(f'[{name}] monthly report', page.is_visible('text=5 มิติการประเมิน'))
    page.click('[data-act="lockParent"]')
    rec(f'[{name}] child cannot open parent mode without PIN', (page.click('[data-act="parent"]') or page.is_visible('.pinpad')))
    page.click('.pinpad [data-act="home"]')
    rec(f'[{name}] no JS errors', not errs, errs[:5])
    ov = page.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1")
    rec(f'[{name}] no horizontal overflow on home', ov)
    page.screenshot(path=os.path.join(ROOT, 'tests', f'shot-{name}.png'), full_page=False)
    browser.close()

def run_offline(p):
    browser = p.chromium.launch(); ctx = browser.new_context(viewport={'width': 768, 'height': 1024}, is_mobile=True, has_touch=True)
    ctx.add_init_script(INIT); page = ctx.new_page()
    page.goto(URL); page.wait_for_selector('#wname')
    page.fill('#wname', 'ออฟไลน์'); page.fill('#wpin', '1111'); page.click('#wf button[type=submit]')
    page.wait_for_function("()=>navigator.serviceWorker && navigator.serviceWorker.controller!==null", timeout=10000) if page.evaluate("()=>!!navigator.serviceWorker") else None
    page.reload(); page.wait_for_function("()=>navigator.serviceWorker.controller!==null", timeout=10000)
    ctx.set_offline(True)
    page.reload(); page.wait_for_selector('text=เริ่มเกมประเมิน', timeout=8000)
    rec('[offline] app loads with no internet (service worker)', True)
    rec('[offline] status shows ออฟไลน์', page.inner_text('#net') == 'ออฟไลน์')
    page.click('[data-act="smart"]'); page.wait_for_selector('.qcard')
    for _ in range(4): answer_current(page, True); page.click('.tutor [data-act="next"]')
    page.click('[data-act="quitRun"]')
    page.click('[data-act="exam"]'); page.click('[data-act="exam"][data-k="subject"][data-s="th"]'); page.click('#goExam'); page.wait_for_selector('#timer')
    page.evaluate("()=>{__SP_UI.ui.run.deadline=Date.now()-10}"); page.wait_for_selector('text=คะแนน', timeout=5000)
    rec('[offline] exam + timer + auto-submit work offline', True)
    n1 = page.evaluate("()=>Engine.load().attempts.length")
    page.reload(); page.wait_for_selector('.top')
    n2 = page.evaluate("()=>Engine.load().attempts.length")
    rec('[offline] answers persist across reload while offline', n1 == n2 and n1 >= 4, (n1, n2))
    ctx.set_offline(False); page.evaluate("()=>window.dispatchEvent(new Event('online'))")
    rec('[offline] back online detected', page.inner_text('#net') != 'ออฟไลน์')
    browser.close()

with sync_playwright() as p:
    run_device(p, 'ipad-mini', dict(viewport={'width': 768, 'height': 1024}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'))
    run_device(p, 'phone', dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True))
    run_device(p, 'desktop', dict(viewport={'width': 1280, 'height': 800}))
    run_offline(p)
httpd.shutdown()
passed = sum(1 for r in results if r[1]); print(f'\n{passed}/{len(results)} passed')
json.dump([{'test': r[0], 'pass': r[1], 'detail': str(r[2])} for r in results], open(os.path.join(ROOT, 'tests', 'e2e-results.json'), 'w'), ensure_ascii=False, indent=1)
sys.exit(0 if passed == len(results) else 1)
