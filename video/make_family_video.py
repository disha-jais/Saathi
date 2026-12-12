"""Make the family walkthrough video: static/video/saathi-family.mp4 (9:16 for a phone, English voice and subtitles).

    /opt/anaconda3/bin/python3 video/make_family_video.py

Priya follows Sharma ji (Papa) on the app's real Family View, on a throwaway database: the past month is the app's own
sample data (seed_demo.py), today's two check-ins are real calls with typed answers, and nothing on screen is drawn over
except the highlight rings. Voices and layout are shared with make_elder_video.py.
"""
import asyncio
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_elder_video as m

OUT = m.ROOT / 'static' / 'video' / 'saathi-family.mp4'


async def talk(page, answers, start):
    """One real check-in: start it and answer each of Saathi's lines in turn."""
    await page.evaluate(start)
    seen = ''
    for said in answers:
        seen = await m.wait_line(page, seen)
        await m.say(page, said)
    await page.wait_for_selector('#doneTitle', timeout=20000)


async def scroll_to(page, sel, gap=12):
    await page.evaluate('([sel, gap]) => { const el = document.querySelector(sel); el.style.scrollMarginTop = gap + "px"; el.scrollIntoView({block: "start"}); }', [sel, gap])
    await page.wait_for_timeout(300)


async def marks(page, *sels):
    """Where to ring, kept to the part of each element that is on the screen."""
    out = []
    for sel in sels:
        r = await page.locator(sel).first.bounding_box()
        top, bottom = max(r['y'], 4), min(r['y'] + r['height'], 696)
        if bottom > top:
            out.append(dict(x=r['x'], y=top, width=r['width'], height=bottom - top))
    return out


async def capture():
    shots, rects = {}, {}
    elder = m.api('/api/elders', {'name': 'Sharma', 'family_label': 'Papa', 'phone': '9876543210', 'call_time': '09:00', 'language': 'hinglish',
                                  'consent_calls': True, 'consent_share': True, 'consent_record': False})
    priya = m.api('/api/link', {'code': elder['elder']['link_code'], 'name': 'Priya'})['token']
    # the app's own sample month, then the sample neighbour from its demo mode
    subprocess.run([sys.executable, str(m.ROOT / 'seed_demo.py'), '--days', '30'], check=True, stdout=subprocess.DEVNULL)
    m.api('/api/contacts', {'name': 'Mehra ji', 'relation': 'Neighbour, flat 4B', 'phone': '9811000111'}, token=priya)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        papa = await m.phone(browser, 'elder', elder['token'])
        # the morning call: fine, medicine taken, one BP reading
        await talk(papa, ['Main theek hoon beta', 'Haan, dawai le li hai', 'BP', '130 over 85', 'Haan', 'Nahi, bas'], "startCall('checkin')")

        fam = await m.phone(browser, 'family', priya, 'Papa', ui='en')

        async def take(name, *sels):
            await m.shot(fam, name, shots)
            rects[name] = await marks(fam, *sels) if sels else []

        await take('dash')
        await scroll_to(fam, '#weekCard')
        await take('week', '#weekCard')
        await scroll_to(fam, '#today')
        await take('today', '#today dl.facts')

        # later the same day: he reports a headache, while Priya's screen is open
        papa = await m.phone(browser, 'elder', elder['token'])
        await talk(papa, ['Aaj meri tabiyat theek nahi hai. Mere sar mein bahut dard hai.', 'Kal se dard hai', 'Haan, le li hai', 'Nahi', 'Nahi, bas'],
                   "startCall('checkin')")
        await fam.wait_for_selector('#todayBody .next', timeout=15000)
        await scroll_to(fam, '#today')
        await take('alert', '#todayBody .badge', '#todayBody dl.facts')
        await fam.wait_for_timeout(3500)                       # let the passing "New check-in" message leave the screen
        await scroll_to(fam, '#todayBody .next', 90)
        await take('actions', '#todayBody a.callbtn', '#todayBody .actions')
        await fam.click('#todayBody [data-review="contacted"]')
        await fam.wait_for_selector('#todayBody .reviewed', timeout=10000)
        await scroll_to(fam, '#todayBody .next', 90)
        await take('contacted', '#todayBody .reviewed')
        await scroll_to(fam, '#contactsCard')
        await take('nearby', '#contactList')

        await fam.click('#openHistory')
        await fam.wait_for_selector('#bpChart svg', timeout=10000)
        await fam.wait_for_timeout(800)
        await take('history', '#histBack + .eyebrow + h1')
        await scroll_to(fam, '#bpCard')
        await take('bp', '#bpCard')
        await scroll_to(fam, '#doctorCard')
        await take('doctor', '#copySummary')
        await browser.close()
    return shots, rects


# ---------- the pictures ----------
# Priya at home in another city, looking at her phone (a drawing: there is no photo of her)
PRIYA = '''<svg viewBox="0 0 800 800" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
<rect width="800" height="800" fill="#e9eef0"/>
<rect x="70" y="70" width="660" height="330" rx="16" fill="#fff"/><rect x="88" y="88" width="624" height="294" fill="#bcd8ea"/>
<g fill="#7d9bb0"><rect x="110" y="230" width="70" height="152"/><rect x="195" y="170" width="86" height="212"/><rect x="300" y="260" width="60" height="122"/><rect x="520" y="200" width="80" height="182"/><rect x="618" y="140" width="72" height="242"/></g>
<g fill="#eaf4fb"><rect x="212" y="192" width="16" height="20"/><rect x="246" y="192" width="16" height="20"/><rect x="212" y="232" width="16" height="20"/><rect x="636" y="166" width="14" height="20"/><rect x="662" y="206" width="14" height="20"/><rect x="540" y="226" width="16" height="20"/></g>
<path d="M400 88V382" stroke="#fff" stroke-width="14"/><rect y="640" width="800" height="160" fill="#c9a27c"/>
<path d="M290 330 Q250 450 300 560 L520 560 Q560 440 505 320 Z" fill="#2b2320"/>
<path d="M230 700 Q240 520 340 480 H460 Q560 520 575 700 Z" fill="#c8674a"/>
<rect x="376" y="430" width="48" height="68" fill="#b97f57"/>
<ellipse cx="400" cy="360" rx="80" ry="94" fill="#cd936b"/>
<path d="M318 350 Q312 248 405 250 Q495 252 482 356 Q455 300 420 285 Q375 325 318 350 Z" fill="#2b2320"/>
<path d="M352 352 q16 8 32 0 M416 352 q16 8 32 0" stroke="#3a2c25" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M372 405 Q400 422 428 405" stroke="#8d4a36" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M270 560 Q250 660 380 640" stroke="#b75a40" stroke-width="54" fill="none" stroke-linecap="round"/><path d="M535 560 Q560 660 440 645" stroke="#b75a40" stroke-width="54" fill="none" stroke-linecap="round"/>
<g transform="rotate(-6 410 600)"><rect x="366" y="535" width="90" height="142" rx="16" fill="#1f2b29"/><rect x="374" y="546" width="74" height="112" rx="8" fill="#dff1ea"/></g>
<circle cx="372" cy="636" r="24" fill="#cd936b"/><circle cx="450" cy="640" r="24" fill="#cd936b"/>
</svg>'''


def storyboard(shots, rects):
    out = []
    badge = 'DEMO · sample data'

    def add(scene, body, text, after=0.35, sub=None):
        out.append((scene, m.page_html(body, sub or text, badge), ('narrator', text), after))

    def screen(title, small, name):
        head = (f'<div class="head"><div class="face">{PRIYA}</div><div><b>{title}</b><small>{small}</small></div></div>')
        return head + m.mobile(shots, name, marks=rects[name])

    hello = (f'<div class="art" style="left:60px;top:130px;width:960px;height:960px">{PRIYA}</div>'
             '<div class="mid" style="top:1170px"><h1>Priya lives in another city.</h1><p style="margin-top:24px">Her father, Sharma ji, gets a daily call from Saathi.</p></div>')
    add(1, hello, "This is Priya, Sharma ji's daughter. She lives in another city, and wants to know how her father is doing.", 0.5)

    add(2, screen('Family View', "Priya's phone", 'dash'), 'On her phone, she opens the Saathi Family View. It shows how Papa has been doing.')
    add(2, screen('This week', 'Compared with the week before', 'week'),
        'At a glance: check-ins, blood pressure and medicine for the week, as Papa reported them.', 0.45)

    add(3, screen("Today's check-in", 'Self-reported by Papa', 'today'),
        'Today he said he is fine, and that he took his medicine. He also reported a BP reading of 130 over 85.', 0.6)

    add(4, screen('Needs attention', 'Later the same day', 'alert'),
        'Later, Sharma ji says he has a bad headache. A new check-in appears on her screen. It needs attention, and shows his words.', 0.4)
    add(4, screen('A suggested next step', 'Call and ask', 'actions'),
        'Priya can call him straight away. Saathi is not a doctor or an emergency service.', 0.4)
    add(4, screen('Family coordination', 'Everyone knows who followed up', 'contacted'),
        'After they talk, she taps "I contacted Papa", so the rest of the family knows.', 0.4)
    add(5, screen('People nearby', 'Someone who can check on him', 'nearby'), 'A neighbour she has added is one tap away.', 0.4)

    add(5, screen('History', 'The past month, sample data', 'history'), 'In History, she can look back over days and weeks.', 0.3)
    add(5, screen('Trends', 'Readings Papa reported', 'bp'), 'Charts show the readings he reported over time.', 0.3)
    add(5, screen('For the next visit', 'Summary for the doctor', 'doctor'),
        'And she can copy a summary to show the doctor. It is self-reported, not a medical record.', 0.5)

    closing = (f'<div class="mid" style="top:520px"><div>{m.LOGO.format(s=190)}</div><h1 style="margin-top:40px">Saathi –<br>Roz ki baat.<br>Apno ka saath.</h1>'
               '<p style="margin-top:50px">Stay close, even from another city.</p></div>')
    add(6, closing, 'Saathi. A daily talk, and your loved ones by your side.', 1.4)
    return out


def main():
    m.CACHE.mkdir(parents=True, exist_ok=True)
    for old in [*m.CACHE.glob('frame-*.png'), *m.CACHE.glob('screen-*.png')]:
        old.unlink()
    tmp = Path(tempfile.mkdtemp())
    os.environ['SAATHI_DB'] = str(tmp / 'video.db')      # for the server and for seed_demo.py
    server = subprocess.Popen([sys.executable, '-m', 'uvicorn', '--app-dir', str(m.ROOT), 'main:app', '--port', str(m.PORT), '--log-level', 'warning'])
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(m.BASE, timeout=2)
                break
            except OSError:
                time.sleep(0.3)
        shots, rects = asyncio.run(capture())
    finally:
        server.terminate()
        server.wait()
        shutil.rmtree(tmp, ignore_errors=True)
    board = storyboard(shots, rects)
    total = m.render(board, asyncio.run(m.pictures(board, 'family')), OUT)
    print(f'{OUT.name} · {total:.1f}s · {OUT.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
