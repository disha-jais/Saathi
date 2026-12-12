"""Make the family walkthrough videos: static/video/saathi-family-{en,hinglish,hindi}.mp4 (9:16 for a phone).

Headings and subtitles are in the chosen language. The English video has an English voice; the other two have a Hindi
voice, or the English one if ElevenLabs cannot make the Hindi lines (run this again once it can). The Family View
itself is English in the app.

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
import urllib.error
import urllib.request
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_elder_video as m

OUT = m.ROOT / 'static' / 'video'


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


# what Papa says in the morning call and in the later one
MORNING = {'hinglish': ['Main theek hoon beta', 'Haan, dawai le li hai', 'BP', '130 over 85', 'Haan', 'Nahi, bas'],
           'hindi': ['मैं ठीक हूँ बेटा', 'हाँ, दवाई ले ली है', 'BP', '130 over 85', 'हाँ', 'नहीं, बस']}


async def capture(ui):
    shots, rects = {}, {}
    A = m.ANSWERS[ui]
    elder = m.api('/api/elders', {'name': 'शर्मा' if ui == 'hindi' else 'Sharma', 'family_label': 'Papa', 'phone': '9876543210', 'call_time': '09:00', 'language': ui,
                                  'consent_calls': True, 'consent_share': True, 'consent_record': False})
    priya = m.api('/api/link', {'code': elder['elder']['link_code'], 'name': 'Priya'})['token']
    # the app's own sample month, then the sample neighbour from its demo mode
    subprocess.run([sys.executable, str(m.ROOT / 'seed_demo.py'), '--days', '30'], check=True, stdout=subprocess.DEVNULL)
    m.api('/api/contacts', {'name': 'Mehra ji', 'relation': 'Neighbour, flat 4B', 'phone': '9811000111'}, token=priya)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        papa = await m.phone(browser, 'elder', elder['token'], ui=ui)
        # the morning call: fine, medicine taken, one BP reading
        await talk(papa, MORNING[ui], "startCall('checkin')")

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
        papa = await m.phone(browser, 'elder', elder['token'], ui=ui)
        await talk(papa, A[4:], "startCall('checkin')")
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
# Priya at home in another city, looking at her phone
PRIYA = f'<img src="{m.uri(m.ROOT / "video" / "priya.jpg")}">'
# the same photo brought closer to her face, for the small round picture above the app screens
PRIYA_FACE = PRIYA.replace('<img ', '<img style="transform:scale(1.8);transform-origin:52% 30%" ')


# every line of the video in the three languages: (English, Hinglish, Hindi). The Hindi one is also what the Hindi voice says.
SAY = {
    'hello': ("This is Priya, Sharma ji's daughter. She lives in another city, and wants to know how her father is doing.",
              'Yeh hain Priya, Sharma ji ki beti. Woh doosre shehar mein rehti hain, aur jaanna chahti hain ki papa kaise hain.',
              'यह हैं प्रिया, शर्मा जी की बेटी। वह दूसरे शहर में रहती हैं, और जानना चाहती हैं कि पापा कैसे हैं।'),
    'dash': ('On her phone, she opens the Saathi Family View. It shows how Papa has been doing.',
             'Apne phone par woh Saathi ka Family View kholti hain. Yahan dikhta hai ki Papa kaise rahe hain.',
             'अपने फ़ोन पर वह साथी का फ़ैमिली व्यू खोलती हैं। यहाँ दिखता है कि पापा कैसे रहे हैं।'),
    'week': ('At a glance: check-ins, blood pressure and medicine for the week, as Papa reported them.',
             'Ek nazar mein: is hafte ki check-in, BP aur dawai, jaisa Papa ne bataya.',
             'एक नज़र में: इस हफ़्ते की बातचीत, बीपी और दवाई, जैसा पापा ने बताया।'),
    'today': ('Today he said he is fine, and that he took his medicine. He also reported a BP reading of 130 over 85.',
              'Aaj unhone kaha ki woh theek hain, aur dawai le li hai. BP bhi bataya: 130 over 85.',
              'आज उन्होंने कहा कि वह ठीक हैं, और दवाई ले ली है। बीपी भी बताया: 130 ओवर 85।'),
    'alert': ('Later, Sharma ji says he has a bad headache. A new check-in appears on her screen. It needs attention, and shows his words.',
              'Baad mein Sharma ji batate hain ki sar mein bahut dard hai. Priya ki screen par nayi check-in aati hai: dhyan dene ki zaroorat, unke apne shabdon ke saath.',
              'बाद में शर्मा जी बताते हैं कि सर में बहुत दर्द है। प्रिया की स्क्रीन पर नई जानकारी आती है: ध्यान देने की ज़रूरत, उनके अपने शब्दों के साथ।'),
    'actions': ('Priya can call him straight away. Saathi is not a doctor or an emergency service.',
                'Priya turant unhe phone kar sakti hain. Saathi doctor ya emergency seva nahi hai.',
                'प्रिया तुरंत उन्हें फ़ोन कर सकती हैं। साथी डॉक्टर या इमरजेंसी सेवा नहीं है।'),
    'contacted': ('After they talk, she taps "I contacted Papa", so the rest of the family knows.',
                  'Baat karne ke baad woh "I contacted Papa" dabati hain, taaki baaki parivaar ko bhi pata chale.',
                  'बात करने के बाद वह "I contacted Papa" दबाती हैं, ताकि बाकी परिवार को भी पता चले।'),
    'nearby': ('A neighbour she has added is one tap away.', 'Jo padosi unhone joda hai, woh ek tap door hai.',
               'जो पड़ोसी उन्होंने जोड़ा है, वह एक टैप दूर है।'),
    'history': ('In History, she can look back over days and weeks.', 'History mein woh pichhle din aur hafte dekh sakti hain.',
                'हिस्ट्री में वह पिछले दिन और हफ़्ते देख सकती हैं।'),
    'bp': ('Charts show the readings he reported over time.', 'Chart mein unki batayi readings waqt ke saath dikhti hain.',
           'चार्ट में उनकी बताई रीडिंग वक़्त के साथ दिखती हैं।'),
    'doctor': ('And she can copy a summary to show the doctor. It is self-reported, not a medical record.',
               'Aur doctor ko dikhane ke liye summary copy kar sakti hain. Yeh unki batayi baatein hain, medical record nahi.',
               'और डॉक्टर को दिखाने के लिए सारांश कॉपी कर सकती हैं। ये उनकी बताई बातें हैं, मेडिकल रिकॉर्ड नहीं।'),
    'bye': ('Saathi. A daily talk, and your loved ones by your side.', 'Saathi. Roz ki baat, apno ka saath.', 'साथी। रोज़ की बात, अपनों का साथ।'),
}

# the headings above each app screen: (title, line under it) in English, Hinglish, Hindi
HEADS = {
    'dash': (('Family View', "Priya's phone"), ('Family View', 'Priya ka phone'), ('फ़ैमिली व्यू', 'प्रिया का फ़ोन')),
    'week': (('This week', 'Compared with the week before'), ('Yeh hafta', 'Pichhle hafte ke mukable'), ('यह हफ़्ता', 'पिछले हफ़्ते के मुक़ाबले')),
    'today': (("Today's check-in", 'Self-reported by Papa'), ('Aaj ka haal', 'Papa ne khud bataya'), ('आज का हाल', 'पापा ने खुद बताया')),
    'alert': (('Needs attention', 'Later the same day'), ('Dhyan dijiye', 'Usi din, baad mein'), ('ध्यान दीजिए', 'उसी दिन, बाद में')),
    'actions': (('A suggested next step', 'Call and ask'), ('Agla kadam', 'Phone karke poochiye'), ('अगला कदम', 'फ़ोन करके पूछिए')),
    'contacted': (('Family coordination', 'Everyone knows who followed up'), ('Parivaar saath mein', 'Sabko pata, kisne baat ki'), ('परिवार साथ में', 'सबको पता, किसने बात की')),
    'nearby': (('People nearby', 'Someone who can check on him'), ('Aas-paas ke log', 'Jo unhe dekh sakein'), ('आस-पास के लोग', 'जो उन्हें देख सकें')),
    'history': (('History', 'The past month, sample data'), ('History', 'Pichhla mahina, namoona data'), ('हिस्ट्री', 'पिछला महीना, नमूना डेटा')),
    'bp': (('Trends', 'Readings Papa reported'), ('Badlaav', 'Papa ki batayi readings'), ('बदलाव', 'पापा की बताई रीडिंग')),
    'doctor': (('For the next visit', 'Summary for the doctor'), ('Agli visit ke liye', 'Doctor ke liye summary'), ('अगली विज़िट के लिए', 'डॉक्टर के लिए सारांश')),
}


def storyboard(shots, rects, lang, hindi_voice):
    out = []
    n = m.LANGS.index(lang)
    L = lambda *three: three[n]
    badge = L('DEMO · sample data', 'DEMO · namoona data', 'डेमो · नमूना डेटा')

    def add(scene, body, key, after=0.35):
        spoken = SAY[key][2 if hindi_voice else 0]
        sub = SAY[key][n]
        if len(sub) > 105:   # a long one is set a little smaller, so it does not cover the phone
            sub = f'<i style="font-style:normal;font-size:42px">{sub}</i>'
        out.append((scene, m.page_html(body, sub, badge), ('narrator', spoken), after))

    def screen(name):
        title, small = HEADS[name][n]
        head = f'<div class="head"><div class="face">{PRIYA_FACE}</div><div><b>{title}</b><small>{small}</small></div></div>'
        return head + m.mobile(shots, name, marks=rects[name])

    hello = (f'<div class="art" style="left:60px;top:130px;width:960px;height:960px">{PRIYA}</div><div class="mid" style="top:1170px"><h1>'
             + L('Priya lives in another city.', 'Priya doosre shehar mein rehti hain.', 'प्रिया दूसरे शहर में रहती हैं।') + '</h1><p style="margin-top:24px">'
             + L('Her father, Sharma ji, gets a daily call from Saathi.', 'Unke papa, Sharma ji, ko Saathi roz call karta hai.', 'उनके पापा, शर्मा जी, को साथी रोज़ कॉल करता है।') + '</p></div>')
    add(1, hello, 'hello', 0.5)
    for scene, name, after in [(2, 'dash', 0.35), (2, 'week', 0.45), (3, 'today', 0.6), (4, 'alert', 0.4), (4, 'actions', 0.4), (4, 'contacted', 0.4),
                               (5, 'nearby', 0.4), (5, 'history', 0.3), (5, 'bp', 0.3), (5, 'doctor', 0.5)]:
        add(scene, screen(name), name, after)
    closing = (f'<div class="mid" style="top:520px"><div>{m.LOGO.format(s=190)}</div><h1 style="margin-top:40px">'
               + L('Saathi –<br>A daily talk.<br>Your loved ones by your side.', 'Saathi –<br>Roz ki baat.<br>Apno ka saath.', 'साथी –<br>रोज़ की बात।<br>अपनों का साथ।')
               + '</h1><p style="margin-top:50px">' + L('Stay close, even from another city.', 'Door rehkar bhi saath.', 'दूर रहकर भी साथ।') + '</p></div>')
    add(6, closing, 'bye', 1.4)
    return out


def can_say_hindi():
    """Make (or find already saved) every Hindi line. False if ElevenLabs refuses, e.g. the key's limit is used up."""
    try:
        for _, _, hindi in SAY.values():
            m.speech('narrator', hindi)
        return True
    except urllib.error.HTTPError as ex:
        print(f'Hindi voice not made (ElevenLabs {ex.code}); the Hindi and Hinglish videos keep the English voice for now')
        return False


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
        captured = {ui: asyncio.run(capture(ui)) for ui in ('hinglish', 'hindi')}
    finally:
        server.terminate()
        server.wait()
        shutil.rmtree(tmp, ignore_errors=True)
    hindi = can_say_hindi()
    for lang in m.LANGS:
        shots, rects = captured['hindi' if lang == 'hindi' else 'hinglish']
        board = storyboard(shots, rects, lang, hindi and lang != 'en')
        out = OUT / f'saathi-family-{lang}.mp4'
        total = m.render(board, asyncio.run(m.pictures(board, f'family-{lang}')), out)
        print(f'{out.name} · {total:.1f}s · {out.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
