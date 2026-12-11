// The guided tour of the demo: a mouse arrow moves to each button, the male voice explains it, and the arrow presses it.
// Runs on top of the real screens (it really clicks), with a transparent shield so nothing else can be tapped meanwhile.
const tour = { on: false, run: 0 };

// say: the line in i18n.js (tr1..tr12) · at: the button or card it points at · click: press it · after: tidy up
const TOUR = [
  { say: 'tr1' },
  { say: 'tr2', at: '#weekCard' },
  { say: 'tr3', at: '#today' },
  { say: 'tr4', at: '#openHistory' },
  { say: 'tr5', at: '[data-settings]', click: true, after: () => closeSettings() },
  { say: 'tr6', at: '#demoBar summary', click: true },
  { say: 'tr7', at: '[data-demo-view="elder"]', click: true, until: '#startCall', after: () => { $('#demoBar').open = false; } },
  { say: 'tr8', at: '#startCall' },
  { say: 'tr9', at: '#imOk' },
  { say: 'tr10', at: '#helpCall' },
  { say: 'tr11', at: '.sos-card' },
  { say: 'tr12' },
];

// the tour speaks in the language picked on the welcome screen (0 Hinglish, 1 Hindi, 2 English), on both phones
const tl = () => { const i = ['hinglish', 'hindi', 'english'].indexOf(localStorage.getItem('saathi.lang')); return i < 0 ? 2 : i; };
const frame = () => ($('.phone') || document.documentElement).getBoundingClientRect();   // the phone's screen

const sleep = ms => new Promise(done => setTimeout(done, ms));
const shown = el => !!el && el.getClientRects().length > 0 && !el.closest('[hidden]');
async function waitFor(test, ms = 6000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const r = test(); if (r) return r; await sleep(150); }
  return null;
}

function tourDom() {
  let box = $('#tourBox');
  if (box) return box;
  box = document.createElement('div'); box.id = 'tourBox'; box.hidden = true;
  box.innerHTML = `<i id="tourProbe"></i><div id="tourShield"></div><div id="tourRing"></div>
    <div id="tourCursor"><svg width="30" height="36" viewBox="0 0 24 28" aria-hidden="true"><path d="M3 2 L3 22 L8.5 17 L12.5 26 L16 24.5 L12 15.8 L19.5 15.8 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i></div>
    <div id="tourCaption" role="status"><span id="tourText"></span><button id="tourSkip" type="button"></button></div>`;
  ($('.phone') || document.body).appendChild(box);
  $('#tourSkip').onclick = () => endTour();
  return box;
}

// where the arrow's tip should land on an element: the middle of a button, the upper part of a big card
const pointOn = r => ({ x: r.left + (r.width > 220 ? r.width * 0.62 : r.width / 2), y: r.top + Math.min(r.height / 2, 60) });

// Fixed elements measure from the phone frame on a computer and from the screen on a phone, and the frame moves when the page
// scrolls: so find where (0, 0) is each time, with a probe that sits there.
function place(el, x, y, w, h) {
  const o = $('#tourProbe').getBoundingClientRect();
  el.style.transform = `translate(${x - o.left}px, ${y - o.top}px)`;
  if (w !== undefined) { el.style.width = w + 'px'; el.style.height = h + 'px'; }
}

async function tourSay(key) {
  stopSpeaking();
  const audio = await api(`/api/guide-voice?key=${key}&lang=${tl() === 2 ? 'english' : 'hindi'}`).then(r => r.audio, () => []);
  if (!tour.on) return;
  await speak({ latin: T[key][0], deva: T[key][1], en: T[key][2], audio });   // the phone's voice if Eric's isn't there
}

async function startTour() {
  if (tour.on || kp()) return;
  const me = ++tour.run; tour.on = true;
  const alive = () => tour.on && me === tour.run;
  closeSettings(); const bar = $('#demoBar'); if (bar) bar.open = false;
  const box = tourDom(); box.hidden = false;
  const cursor = $('#tourCursor'), ring = $('#tourRing'), cap = $('#tourCaption');
  $('#tourSkip').textContent = T.tourSkip[tl()];
  cursor.style.opacity = 0; ring.style.opacity = 0; cap.style.opacity = 0;

  // always start on Priya's phone, with her screen drawn
  if (store.role !== 'family') { await waitFor(() => $('[data-demo-view="family"]')); $('[data-demo-view="family"]')?.click(); }
  await waitFor(() => $('#todayBody')?.children.length);
  if (!alive()) return;
  { const f = frame(); place(cursor, f.left + f.width / 2, f.top + f.height * 0.45); }
  cursor.style.opacity = 1;

  for (const step of TOUR) {
    if (!alive()) return;
    const el = step.at ? $(step.at) : null;
    $('#tourText').textContent = T[step.say][tl()];
    let rect = null;
    if (shown(el)) {
      const f = frame(), r0 = el.getBoundingClientRect();
      if (r0.top < f.top + 60 || r0.bottom > f.bottom - 130) {   // not comfortably in view: scroll it to the middle and wait until it stops
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        for (let i = 0, last = null; i < 25; i++) { await sleep(100); const k = Math.round(el.getBoundingClientRect().top); if (k === last && i > 2) break; last = k; }
      }
      if (!alive()) return;
      rect = el.getBoundingClientRect();
      const to = pointOn(rect);
      cursor.classList.remove('press');
      place(cursor, to.x - 4, to.y - 3);                       // the arrow's tip is 4px in, 3px down from its corner
      place(ring, rect.left - 6, rect.top - 6, rect.width + 12, rect.height + 12);
      ring.style.opacity = 1;
      await sleep(900); if (!alive()) return;                   // the arrow takes about this long to arrive
    } else ring.style.opacity = 0;
    // the caption goes on the side of the screen away from the thing being pointed at
    const f = frame();
    cap.classList.toggle('top', !!rect && rect.top > f.top + f.height * 0.5);
    cap.style.opacity = 1;
    await Promise.all([tourSay(step.say), sleep(2200)]);
    if (!alive()) return;
    if (step.click && shown(el)) {
      cursor.classList.add('press'); await sleep(350);
      el.click(); await sleep(500);
      cursor.classList.remove('press');
    }
    if (step.until) await waitFor(() => shown($(step.until)));
    step.after?.();
    await sleep(500);
  }
  endTour();
}

function endTour() {
  tour.on = false; tour.run++;
  stopSpeaking(); closeSettings();
  const bar = $('#demoBar'); if (bar) bar.open = false;
  const box = $('#tourBox'); if (box) box.hidden = true;
}
