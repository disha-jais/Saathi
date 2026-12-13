"""Make the elder walkthrough videos: static/video/saathi-elder-{en,hinglish,hindi}.mp4 (9:16 for a phone, Hindi voices).

The app plays the one for the language chosen: headings, subtitles and app screens are all in that language. The voices
speak Hindi in all three.

    /opt/anaconda3/bin/python3 video/make_elder_video.py

The app screens are the real ones: a second copy of Saathi runs on a throwaway database with a sample "Sharma ji",
a headless browser drives it, and every Saathi line is what the call logic really says. Only the microphone is
stood in for (the sample answers are fed to the app as if they were heard). A photo at video/sharma.jpg, if there
is one, replaces the drawing of Sharma ji.
"""
import asyncio, base64, hashlib, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / 'video' / '.cache'
OUT = ROOT / 'static' / 'video'
LANGS = ['en', 'hinglish', 'hindi']
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
PORT = 8765
BASE = f'http://127.0.0.1:{PORT}'
W, H, FPS, RATE = 1080, 1920, 25, 44100

for line in (ROOT / '.env').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        k, v = line.split('=', 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

sys.path.insert(0, str(ROOT))
import tts  # noqa: E402  (the app's own voice settings)

VOICES = {'narrator': tts.DEFAULT_GUIDE_VOICE,          # Amit
          'saathi': tts.voice(),                        # the voice Saathi really calls with
          'sharma': 'LuN0fbpldemhhWn9yLaT'}             # Dr. Sahni, an elderly Indian man


def speech(who, text):
    CACHE.mkdir(parents=True, exist_ok=True)
    voice = VOICES[who]
    p = CACHE / f"{hashlib.sha1(f'{voice}|{text}'.encode()).hexdigest()[:20]}.mp3"
    if not p.exists():
        body = json.dumps({'text': re.sub(r'नहीं|नही(?!ं)', 'न-हीं', text), 'model_id': tts.MODEL, 'voice_settings': tts.SETTINGS}).encode()
        req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128', data=body,
                                     headers={'xi-api-key': tts.key(), 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
        with urllib.request.urlopen(req, timeout=120) as r:
            p.write_bytes(r.read())
    raw = subprocess.run([FFMPEG, '-v', 'error', '-i', str(p), '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16)


def api(path, body=None, token=None, method=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method or ('POST' if body is not None else 'GET'),
                                 headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + token} if token else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b'null')


# ---------- the real app, photographed ----------
STUB = """
  delete window.speechSynthesis;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { window.__rec = this; }
    stop() { setTimeout(() => this.onend && this.onend(), 30); }
    abort() { this.stop(); }
  };
  window.__say = text => { const res = [{ transcript: text }]; res.isFinal = true; window.__rec.onresult({ results: [res] }); };
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no mic'));
  // the video has its own sound track: the app's clips "play" instantly and silently
  HTMLMediaElement.prototype.play = function () { setTimeout(() => this.onended && this.onended(), 150); return Promise.resolve(); };
"""


async def shot(page, name, shots):
    await page.wait_for_timeout(350)
    p = CACHE / f'screen-{len(list(CACHE.glob("screen-*.png"))):03d}-{name}.png'
    await page.screenshot(path=str(p))
    shots[name] = p


async def phone(browser, role, token, label=None, ui='hinglish'):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=3, is_mobile=True, has_touch=True)
    await ctx.add_init_script(STUB)
    page = await ctx.new_page()
    await page.goto(BASE)
    await page.evaluate("""([role, token, label, ui]) => {
        localStorage.setItem('saathi.lang', ui); localStorage.setItem('saathi.lang.family', ui); localStorage.setItem('saathi.guide.elder', '1');
        localStorage.setItem('saathi.guide.family', '1'); localStorage.setItem('saathi.guide.welcome', '1');
        store.role = role; store.setToken(role, token);
        if (role === 'family') store.saveFams([{ token, label }]);
    }""", [role, token, label, ui])
    await page.reload()
    await page.wait_for_timeout(1500)
    if await page.query_selector('#splash button'):   # the opening screen, shown on every launch
        await page.click('#splash button')
        await page.wait_for_timeout(500)
    return page


async def wait_line(page, seen):
    """Saathi's next line on the call screen, once it has been said and the app is listening."""
    for _ in range(150):
        state = await page.evaluate("() => ({ line: document.querySelector('#asked')?.textContent || '', listening: !!(typeof call !== 'undefined' && call.listening) })")
        if state['line'] and state['line'] != seen and state['listening']:
            return state['line']
        await page.wait_for_timeout(100)
    raise RuntimeError('Saathi never said the next line after: ' + seen)


async def say(page, text):
    await page.evaluate('t => window.__say(t)', text)


# what "Sharma ji" answers, as the app would hear it in each language
ANSWERS = {
    'english': ["I'm fine, dear", 'Yes, I have taken it', 'No', 'No, that is all',
                'I am not feeling well today. I have a bad headache.', 'It has been hurting since yesterday', 'Yes, I have taken it', 'No', 'No, that is all'],
    'hinglish': ['Main theek hoon beta', 'Haan, dawai le li hai', 'Nahi', 'Nahi, bas',
                 'Aaj meri tabiyat theek nahi hai. Mere sar mein bahut dard hai.', 'Kal se dard hai', 'Haan, le li hai', 'Nahi', 'Nahi, bas'],
    'hindi': ['मैं ठीक हूँ बेटा', 'हाँ, दवाई ले ली है', 'नहीं', 'नहीं, बस',
              'आज मेरी तबियत ठीक नहीं है। मेरे सर में बहुत दर्द है।', 'कल से दर्द है', 'हाँ, ले ली है', 'नहीं', 'नहीं, बस'],
}


async def capture(ui):
    shots, lines, rects = {}, {}, {}
    A = ANSWERS[ui]
    elder = api('/api/elders', {'name': 'शर्मा' if ui == 'hindi' else 'Sharma', 'family_label': 'पापा' if ui == 'hindi' else 'Papa', 'phone': '9876543210', 'call_time': '09:00',
                                'language': ui, 'consent_calls': True, 'consent_share': True, 'consent_record': False})
    code = elder['elder']['link_code']
    family = api('/api/link', {'code': code, 'name': 'Priya'})
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await phone(browser, 'elder', elder['token'], ui=ui)
        await page.set_viewport_size({'width': 390, 'height': 910})
        await shot(page, 'home', shots)
        for key, sel in [('lang', '#langSwitch'), ('aa', '.topbar [data-settings]')]:
            rects[key] = await page.locator(sel).bounding_box()
        await page.set_viewport_size({'width': 390, 'height': 700})
        await page.evaluate('ring({})')
        await shot(page, 'ring', shots)

        async def turn(name, seen):
            lines[name] = await wait_line(page, seen)
            await shot(page, name, shots)
            return lines[name]

        async def answer(name, text):
            await say(page, text)
            await shot(page, name, shots)

        # the everyday call
        await page.click('#answer')
        a = await turn('q1', '')
        await answer('a1', A[0])
        b = await turn('q2', a)
        await answer('a2', A[1])
        c = await turn('q3', b)
        await answer('a3', A[2])
        d = await turn('q4', c)
        await answer('a4', A[3])
        await page.wait_for_selector('#doneTitle', timeout=20000)
        await page.wait_for_timeout(800)
        fam = await phone(browser, 'family', family['token'], 'Papa', ui=ui)
        await fam.click('[data-page=today]')   # today's check-in has its own page
        await shot(fam, 'family-fine', shots)

        # the day he is unwell
        page2 = page = await phone(browser, 'elder', elder['token'], ui=ui)
        await page2.evaluate("startCall('checkin')")
        a = await turn('h1', '')
        await answer('hu1', A[4])
        b = await turn('h2', a)
        await answer('hu2', A[5])
        c = await turn('h3', b)
        await answer('hu3', A[6])
        d = await turn('h4', c)                    # the rest of the call, not shown in the video
        await answer('hu4', A[7])
        await turn('h5', d)
        await answer('hu5', A[8])
        await page.wait_for_selector('#doneTitle', timeout=20000)
        await page.wait_for_timeout(800)
        await fam.reload()
        await fam.wait_for_timeout(1500)
        if await fam.query_selector('#splash button'):
            await fam.click('#splash button')
            await fam.wait_for_timeout(500)
        await fam.click('[data-page=today]')
        await shot(fam, 'family-alert', shots)
        await fam.click('.tabs [data-go=settings]')
        await fam.wait_for_timeout(600)
        await shot(fam, 'family-settings', shots)

        # the elder's own controls
        page = await phone(browser, 'elder', elder['token'], ui=ui)
        await page.click('#elderMine')
        await page.wait_for_timeout(500)
        await page.evaluate("document.querySelector('#schedule').closest('.card').scrollIntoView({block:'center'})")
        await shot(page, 'choices', shots)
        for key, sel in [('calls', 'label.switch:has([data-consent="calls"])'), ('time', '#schedule'), ('share', 'label.switch:has([data-consent="share"])')]:
            rects[key] = await page.locator(sel).bounding_box()
        await browser.close()
    return shots, lines, rects


# ---------- the 16:9 pictures ----------
LOGO = '<svg viewBox="0 0 48 48" width="{s}" height="{s}"><g stroke="#193b36" stroke-width="4" stroke-linecap="round"><line x1="8" y1="20" x2="8" y2="28"/><line x1="16" y1="12" x2="16" y2="36"/><line x1="24" y1="6" x2="24" y2="42"/><line x1="32" y1="14" x2="32" y2="34"/><line x1="40" y1="19" x2="40" y2="29"/></g></svg>'

# Sharma ji at home: armchair, window, plant, a cup of chai, his phone
SHARMA = '''<svg viewBox="0 0 800 800" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
<rect width="800" height="800" fill="#f3e3c8"/><rect y="610" width="800" height="190" fill="#b98a61"/>
<rect x="60" y="80" width="250" height="300" rx="12" fill="#fff" /><rect x="76" y="96" width="218" height="268" fill="#bfe0ee"/>
<circle cx="240" cy="150" r="30" fill="#ffd772"/><path d="M76 300 Q150 250 220 300 T294 290 V364 H76Z" fill="#8dbd8b"/><path d="M185 96V364M76 230H294" stroke="#fff" stroke-width="12"/>
<path d="M45 70 Q95 230 45 400 L20 400 V70Z" fill="#c8674a"/><path d="M325 70 Q275 230 325 400 L350 400 V70Z" fill="#c8674a"/>
<rect x="585" y="110" width="150" height="120" rx="8" fill="#8a5a3b"/><rect x="598" y="123" width="124" height="94" fill="#fbf3e4"/><circle cx="660" cy="160" r="22" fill="#e0a33b"/><path d="M620 217 Q660 180 700 217Z" fill="#4c8a7a"/>
<g><rect x="650" y="540" width="90" height="100" rx="14" fill="#c8674a"/><path d="M695 540 Q640 430 660 390 Q705 450 695 540 Q700 420 750 380 Q760 470 695 540 Q720 470 780 470 Q750 530 695 540" fill="#3f7d63"/></g>
<rect x="185" y="300" width="450" height="380" rx="90" fill="#2f6b61"/><rect x="150" y="480" width="110" height="220" rx="45" fill="#37796e"/><rect x="560" y="480" width="110" height="220" rx="45" fill="#37796e"/>
<path d="M255 690 Q260 460 340 420 H470 Q550 460 565 690Z" fill="#fbf6ea"/><path d="M405 425 V600" stroke="#d9cfb8" stroke-width="6"/><circle cx="405" cy="470" r="6" fill="#c9b98f"/><circle cx="405" cy="515" r="6" fill="#c9b98f"/>
<path d="M300 470 Q270 560 370 590" stroke="#efe7d4" stroke-width="52" fill="none" stroke-linecap="round"/><path d="M510 470 Q560 540 480 575" stroke="#efe7d4" stroke-width="52" fill="none" stroke-linecap="round"/>
<rect x="372" y="535" width="70" height="112" rx="12" fill="#1f2b29" transform="rotate(-8 407 590)"/><circle cx="375" cy="592" r="24" fill="#c08660"/><circle cx="465" cy="578" r="24" fill="#c08660"/>
<rect x="378" y="370" width="54" height="66" fill="#b57b56"/>
<ellipse cx="405" cy="285" rx="92" ry="108" fill="#c78f68"/><circle cx="312" cy="295" r="20" fill="#c08660"/><circle cx="498" cy="295" r="20" fill="#c08660"/>
<path d="M314 275 Q300 190 355 190 Q330 225 336 280Z" fill="#e9e9e6"/><path d="M496 275 Q510 190 455 190 Q480 225 474 280Z" fill="#e9e9e6"/><path d="M350 190 Q405 160 460 190 Q405 178 350 190Z" fill="#e9e9e6"/>
<g fill="none" stroke="#3b3b3b" stroke-width="5"><rect x="335" y="262" width="56" height="42" rx="16"/><rect x="419" y="262" width="56" height="42" rx="16"/><path d="M391 278 H419"/></g>
<circle cx="363" cy="283" r="6" fill="#2a1c14"/><circle cx="447" cy="283" r="6" fill="#2a1c14"/>
<path d="M340 250 Q363 238 388 250M422 250 Q447 238 470 250" stroke="#dcdcd8" stroke-width="9" fill="none" stroke-linecap="round"/>
<path d="M405 290 Q392 325 408 330" stroke="#a96f4c" stroke-width="5" fill="none"/>
<path d="M352 352 Q380 326 405 345 Q430 326 458 352 Q430 366 405 354 Q380 366 352 352Z" fill="#f1f1ee"/>
<path d="M378 368 Q405 386 432 368" stroke="#8a4f35" stroke-width="6" fill="none" stroke-linecap="round"/>
<rect x="55" y="560" width="150" height="16" rx="8" fill="#7a4f33"/><path d="M75 576 V700M185 576 V700" stroke="#7a4f33" stroke-width="14"/>
<path d="M95 510 H155 L148 560 H102Z" fill="#fff"/><path d="M155 520 q28 2 2 26" stroke="#fff" stroke-width="8" fill="none"/><path d="M112 495 q-12 -20 4 -36M138 495 q-12 -20 4 -36" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
</svg>'''

CSS = '''*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;background:#f7f3ea;color:#193b36;font-family:-apple-system,"Helvetica Neue",sans-serif;position:relative}
.demo{position:absolute;top:36px;left:0;right:0;display:flex;justify-content:center;z-index:5}
.demo span{background:#193b36;color:#fff;border-radius:999px;padding:8px 28px;font-size:28px;font-weight:700}
.sub{position:absolute;left:40px;right:40px;top:1630px;height:250px;display:flex;justify-content:center;align-items:center;z-index:6}
.sub span{background:#0f1c1a;color:#fff;border-radius:26px;padding:22px 34px;font-size:48px;line-height:1.3;text-align:center}
.art{position:absolute;overflow:hidden;border-radius:44px;box-shadow:0 14px 40px rgba(25,59,54,.18)}
.art img{width:100%;height:100%;object-fit:cover}
.head{position:absolute;left:60px;right:60px;top:108px;height:170px;display:flex;align-items:center;justify-content:center;gap:30px}
.head .face{width:150px;height:150px;flex:none;border-radius:50%;overflow:hidden;border:6px solid #fff;box-shadow:0 8px 20px rgba(25,59,54,.2)}
.head .face img,.head .face svg{width:100%;height:100%;object-fit:cover;object-position:50% 20%}
.head b{font-size:52px;line-height:1.15}.head small{display:block;font-size:34px;color:#57716b;margin-top:6px}
.phone{position:absolute;background:#111;border-radius:76px;padding:16px;box-shadow:0 20px 50px rgba(25,59,54,.3)}
.screen{border-radius:62px;overflow:hidden;position:relative;background:#f4efe3}
.screen img{position:absolute;left:0;display:block}
.island{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:150px;height:36px;border-radius:24px;background:#000;z-index:2}
.ring{position:absolute;border:8px solid #e08a1e;border-radius:26px;box-shadow:0 0 0 8px rgba(224,138,30,.25);z-index:3}
h1{font-size:70px;line-height:1.16;letter-spacing:-1px} h2{font-size:54px;line-height:1.2} p{font-size:38px;line-height:1.45;color:#3f5a55}
.mid{position:absolute;left:70px;right:70px;text-align:center}
.card{position:absolute;left:60px;right:60px;background:#fff;border-radius:34px;padding:34px 44px;box-shadow:0 14px 40px rgba(25,59,54,.14)}
.row{display:flex;justify-content:space-between;gap:20px;font-size:40px;padding:18px 0;border-bottom:2px solid #ece6d8} .row b{color:#1f7a63}
.note{font-size:29px;color:#6b7f7a;margin-top:16px}
ul{list-style:none;display:inline-block;text-align:left} li{font-size:42px;padding:9px 0;display:flex;gap:18px;align-items:center} li i{width:20px;height:20px;border-radius:50%;background:#4c8a7a}
li.on{font-weight:800} li.on i{background:#e08a1e;box-shadow:0 0 0 8px rgba(224,138,30,.25)}'''


def uri(path):
    kind = 'jpeg' if path.suffix in ('.jpg', '.jpeg') else 'png'
    return f'data:image/{kind};base64,' + base64.b64encode(path.read_bytes()).decode()


def portrait_of_sharma():
    photo = ROOT / 'video' / 'sharma.jpg'
    return f'<img src="{uri(photo)}">' if photo.exists() else SHARMA


def art(x, y, w, h):
    return f'<div class="art" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{portrait_of_sharma()}</div>'


def head(title, small=''):
    return (f'<div class="head"><div class="face">{portrait_of_sharma()}</div><div><b>{title}</b>'
            + (f'<small>{small}</small>' if small else '') + '</div></div>')


def mobile(shots, name, top=298, width=688, marks=()):
    # app pixels (390 x 700) -> a drawn phone whose screen is `width` wide, with a status-bar strip above the app
    k = width / 390
    iw, ih = Image.open(shots[name]).size
    bar, high = round(34 * k), round(width * ih / iw)
    rings = ''.join(f'<div class="ring" style="left:{m["x"] * k - 8}px;top:{m["y"] * k + bar - 8}px;width:{m["width"] * k + 16}px;height:{m["height"] * k + 16}px"></div>' for m in marks)
    return (f'<div class="phone" style="left:{(W - width - 32) // 2}px;top:{top}px"><div class="screen" style="width:{width}px;height:{high + bar}px">'
            f'<div class="island"></div><img src="{uri(shots[name])}" style="top:{bar}px;width:{width}px;height:{high}px">{rings}</div></div>')


def page_html(body, sub, badge):
    return (f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body><div class="demo"><span>{badge}</span></div>{body}'
            + (f'<div class="sub"><span>{sub}</span></div>' if sub else '') + '</body>')


def storyboard(shots, rects, lines, spoken, lang):
    """[(scene, picture, voice or None, subtitle, pause after in seconds)]. L() picks the words: English, Hinglish, Hindi.

    Saathi's own lines are never typed here: the subtitle is what the app showed (lines), and the voice reads the Hindi
    one (spoken), so the video cannot drift from what Saathi really says."""
    out = []

    def L(en, hinglish, hindi):
        return {'en': en, 'hinglish': hinglish, 'hindi': hindi}[lang]

    badge = L('DEMO · sample data', 'DEMO · namoona data', 'डेमो · नमूना डेटा')
    saathi, sharma = L('Saathi', 'Saathi', 'साथी'), L('Sharma ji', 'Sharma ji', 'शर्मा जी')
    ui = {'en': 'english', 'hinglish': 'hinglish', 'hindi': 'hindi'}[lang]

    def add(scene, body, who=None, text=None, sub='', after=0.35):
        out.append((scene, page_html(body, sub, badge), (who, text) if who else None, after))

    def narrate(scene, body, hindi, en, hinglish, after=0.35):
        add(scene, body, 'narrator', hindi, L(en, hinglish, hindi), after)

    tagline = L('A trusted companion,<br>just a call away.', 'Bharosemand saathi,<br>bas ek call door.', 'एक भरोसेमंद साथी,<br>बस एक कॉल दूर।')
    hello = (art(60, 130, 960, 960) + '<div class="mid" style="top:1150px">'
             f'<div>{LOGO.format(s=110)}</div><h1 style="margin-top:20px">Saathi</h1><h2 style="margin-top:18px">{tagline}</h2></div>')
    narrate(1, hello, 'यह हैं शर्मा जी। और यह है साथी। एक भरोसेमंद साथी, बस एक कॉल दूर।',
            'This is Sharma ji. And this is Saathi, a trusted companion, just a call away.',
            'Yeh hain Sharma ji. Aur yeh hai Saathi, ek bharosemand saathi, bas ek call door.', 0.6)

    his_phone = L("Sharma ji's phone", 'Sharma ji ka phone', 'शर्मा जी का फ़ोन')
    talk = lambda name, title, width=688: head(title, his_phone) + mobile(shots, name, width=width)
    narrate(2, talk('home', L('Just one screen', 'Bas ek screen', 'बस एक स्क्रीन'), 540),
            'शर्मा जी के फ़ोन पर बस एक स्क्रीन है। बात शुरू करें, "आज सब ठीक है" दबाएँ, घर वालों को संदेश भेजें, या ज़रूरत में एक सौ बारह पर कॉल करें।',
            "Sharma ji has just one screen: start a talk, say I'm OK today, send the family a message, or call 112.",
            'Sharma ji ki bas ek screen: baat karein, "Aaj sab theek hai", sandesh bhejein, ya 112 call karein.')
    narrate(2, talk('ring', L('The daily call', 'Roz ki call', 'रोज़ की कॉल')),
            'तय समय पर साथी कॉल करता है। बस "उठाइए" दबाइए, और बात कीजिए।',
            'At the chosen time, Saathi calls in the app. Just press Answer and talk.',
            'Tay samay par Saathi app mein call karta hai. Bas "Uthaiye" dabaiye, aur baat kijiye.')

    def convo(scene, q, a, title, key, answer):
        add(scene, talk(q, title), 'saathi', spoken[key], f'<b>{saathi}:</b> ' + lines[key], 0.3)
        add(scene, talk(a, title), 'sharma', ANSWERS['hindi'][answer], f'<b>{sharma}:</b> ' + ANSWERS[ui][answer], 0.45)

    speaks = L('He simply speaks', 'Bas boliye', 'बस बोलिए')
    health = L('Health check-in', 'Sehat ka haal', 'सेहत का हाल')
    convo(2, 'q1', 'a1', speaks, 'q1', 0)
    convo(2, 'q2', 'a2', speaks, 'q2', 1)
    convo(3, 'q3', 'a3', health, 'q3', 2)

    family_phone = L("Priya's phone (family)", 'Priya ka phone (parivaar)', 'प्रिया का फ़ोन (परिवार)')
    seen = head(L('The family sees it', 'Parivaar dekhta hai', 'परिवार देखता है'), family_phone) + mobile(shots, 'family-fine')
    narrate(3, seen, 'परिवार अपने फ़ोन पर वही देखता है जो शर्मा जी ने बताया। ये उनके अपने जवाब हैं, कोई मेडिकल जाँच नहीं।',
            'The family sees what Sharma ji said. These are his own answers, not a medical check.',
            'Parivaar wahi dekhta hai jo Sharma ji ne bataya. Ye unke apne jawab hain, medical jaanch nahi.', 0.6)

    unwell = L('A day he feels unwell', 'Jab tabiyat theek na ho', 'जब तबियत ठीक न हो')
    narrate(4, talk('h1', unwell), 'अगर किसी दिन तबियत ठीक न हो, तो बस बोल दीजिए।',
            'If you are unwell one day, just say so.', 'Agar kisi din tabiyat theek na ho, to bas bol dijiye.', 0.2)
    add(4, talk('hu1', unwell), 'sharma', ANSWERS['hindi'][4], f'<b>{sharma}:</b> ' + ANSWERS[ui][4], 0.3)
    convo(4, 'h2', 'hu2', unwell, 'h2', 5)
    add(4, talk('h3', unwell), 'saathi', spoken['h3'], f'<b>{saathi}:</b> ' + lines['h3'], 0.4)
    alert = head(L('Needs attention', 'Dhyan dein', 'ध्यान दें'), family_phone) + mobile(shots, 'family-alert')
    narrate(4, alert, 'परिवार को यह "ध्यान दें" के साथ दिखता है, शर्मा जी के अपने शब्दों में। साथी डॉक्टर या इमरजेंसी सेवा नहीं है।',
            "The family sees it marked Needs attention, in Sharma ji's own words. Saathi is not a doctor or an emergency service.",
            'Parivaar ko "Dhyan dein" dikhta hai, unke apne shabdon mein. Saathi doctor ya emergency seva nahi hai.', 0.6)

    does = head(L('The family looks after the rest', 'Baaki parivaar sambhalta hai', 'बाकी परिवार संभालता है'), family_phone) + mobile(shots, 'family-settings')
    narrate(5, does, 'दवाई की याद और पास के लोगों के नंबर परिवार जोड़ता है।',
            'The family adds medicine reminders and the numbers of people nearby.',
            'Dawai ki yaad aur paas ke logon ke number parivaar jodta hai.', 0.4)

    def hers(title, shot_name, width, top, marks=()):
        return f'<div class="mid" style="top:130px"><h2>{title}</h2></div>' + mobile(shots, shot_name, top, width, marks)
    control = L('He stays in control', 'Faisla unka', 'फ़ैसला उनका')
    narrate(6, hers(control, 'choices', 640, 300, [rects['calls'], rects['share']]),
            'फ़ैसला शर्मा जी का है। वे रोज़ की कॉल या परिवार को बताना बंद कर सकते हैं, और अपना डेटा मिटा भी सकते हैं।',
            'He decides. He can stop the daily call, stop sharing with the family, or delete his data.',
            'Faisla Sharma ji ka hai. Woh roz ki call ya parivaar ko batana band kar sakte hain, aur apna data mita bhi sakte hain.', 0.3)
    narrate(6, hers(L('Easy to read', 'Padhne mein aasaan', 'पढ़ने में आसान'), 'home', 540, 300, [rects['lang'], rects['aa']]),
            'भाषा और अक्षरों का आकार, ऊपर के बटनों से बदलिए।',
            'Change the language and text size with the buttons at the top.',
            'Bhasha aur akshar ka size upar ke button se badaliye.', 0.5)

    closing = (art(60, 130, 960, 960) + '<div class="mid" style="top:1150px">'
               f'<div>{LOGO.format(s=130)}</div><h1 style="margin-top:20px">Saathi</h1><h2 style="margin-top:18px">{tagline}</h2></div>')
    narrate(7, closing, 'साथी। आपको सुनने, ख़याल रखने और अपनों से जोड़े रखने के लिए।',
            'Saathi. Here to listen, care and keep you connected.',
            'Saathi. Aapko sunne, khayal rakhne aur apnon se jode rakhne ke liye.', 1.4)
    return out


async def pictures(board, lang):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={'width': W, 'height': H})
        frames = []
        for i, (_, html, _, _) in enumerate(board):
            await page.set_content(html, wait_until='load')
            p = CACHE / f'frame-{lang}-{i:02d}.png'
            await page.screenshot(path=str(p))
            frames.append(p)
        await browser.close()
    return frames


def render(board, frames, out):
    sounds, spans, t = [], [], 0.0
    for scene, _, voice, after in board:
        audio = speech(*voice) if voice else np.zeros(0, dtype=np.int16)
        length = 0.15 + len(audio) / RATE + after * 0.75
        sounds.append((t + 0.15, audio))
        spans.append(length)
        t += length
    total = t
    track = np.zeros(int(total * RATE) + RATE, dtype=np.int16)
    for at, audio in sounds:
        i = int(at * RATE)
        track[i:i + len(audio)] = audio
    raw = CACHE / 'track.raw'
    track[:int(total * RATE)].tofile(raw)

    out.parent.mkdir(exist_ok=True)
    enc = subprocess.Popen([FFMPEG, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-i', str(raw), '-c:v', 'libx264', '-preset', 'medium', '-crf', '24',
                            '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
    images = [Image.open(f).convert('RGB') for f in frames]
    start, done, previous = 0.0, 0, Image.new('RGB', (W, H), (247, 243, 234))
    for i, (img, length) in enumerate(zip(images, spans)):
        fade = 0.5 if i == 0 or board[i][0] != board[i - 1][0] else 0.2     # slower between scenes
        end = start + length
        still = img.tobytes()
        while done < round(end * FPS):
            into = done / FPS - start
            enc.stdin.write(Image.blend(previous, img, max(into, 0) / fade).tobytes() if into < fade else still)
            done += 1
        start, previous = end, img
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError('ffmpeg failed')
    return total


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    for old in [*CACHE.glob('frame-*.png'), *CACHE.glob('screen-*.png')]:
        old.unlink()
    tmp = Path(tempfile.mkdtemp())
    env = {**os.environ, 'SAATHI_DB': str(tmp / 'video.db'), 'ELEVENLABS_API_KEY': '', 'AI_API_KEY': ''}
    server = subprocess.Popen([sys.executable, '-m', 'uvicorn', '--app-dir', str(ROOT), 'main:app', '--port', str(PORT), '--log-level', 'warning'], env=env)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(BASE, timeout=2)
                break
            except OSError:
                time.sleep(0.3)
        captured = {ui: asyncio.run(capture(ui)) for ui in ('english', 'hinglish', 'hindi')}
    finally:
        server.terminate()
        server.wait()
        shutil.rmtree(tmp, ignore_errors=True)
    for lang in LANGS:
        ui = 'english' if lang == 'en' else lang
        shots, lines, rects = captured[ui]
        board = storyboard(shots, rects, lines, captured['hindi'][1], lang)
        out = OUT / f'saathi-elder-{lang}.mp4'
        total = render(board, asyncio.run(pictures(board, lang)), out)
        print(f'{out.name} · {total:.1f}s · {out.stat().st_size / 1e6:.1f} MB')
    for ui, (_, lines, _) in captured.items():
        for name, line in lines.items():
            print(f'{ui} {name}: {line}')


if __name__ == '__main__':
    main()
