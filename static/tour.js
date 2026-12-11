// The two guided walkthroughs ("See how Saathi works"): a big mouse arrow moves to each button, a voice explains it, subtitles
// follow along, and the arrow presses it. They run on the real screens (a sample family), with a transparent shield so nothing
// else can be tapped meanwhile. Each is about a minute. Pause, replay and close are always there.
const tour = { on: false, run: 0, paused: false, role: 'elder' };

// say: the line in i18n.js · at: the button or card it points at · click: press it · until: wait for this to show up
// hold: how long to stay on the screen it opened (ms) · after: tidy up · opt: skip the step if it isn't on screen
const TOURS = {
  // 1. Elder: start the daily call, answer, say how they feel, reach the family or ask for help. Hindi voice.
  elder: [
    { say: 'tr30', at: '#hello' },
    { say: 'tr31', at: '#startCall' },
    { say: 'tr32' },
    { say: 'tr33', at: '#imOk', opt: true },
    { say: 'tr34', at: '#helpCall' },
    { say: 'tr35', at: '.sos-card' },
    { say: 'tr36' },
  ],
  // 2. Family: add a parent, the daily check-in, call history, what needs attention. English or Hindi voice.
  family: [
    { say: 'tr40' },
    { say: 'tr41', at: '#famTitle' },
    { say: 'tr42', at: '#weekCard' },
    { say: 'tr43', at: '#today' },
    { say: 'tr44', at: '#openHistory', click: true, until: '#histBack', hold: 2500, after: () => $('#histBack')?.click() },
    { say: 'tr45', at: '#openConcerns', opt: true },
    { say: 'tr46' },
  ],
};

// the language picked on the welcome screen: 0 Hinglish, 1 Hindi, 2 English. Subtitles follow it; the elder's voice is always Hindi.
const tl = () => { const i = ['hinglish', 'hindi', 'english'].indexOf(localStorage.getItem('saathi.lang')); return i < 0 ? 2 : i; };
const voiceLang = () => tour.role === 'elder' || tl() !== 2 ? 'hindi' : 'english';
const frame = () => ($('.phone') || document.documentElement).getBoundingClientRect();   // the phone's screen

const sleep = ms => new Promise(done => setTimeout(done, ms));
// waiting that stands still while paused
async function hold(ms) { for (let t = 0; t < ms; t += 100) { await sleep(100); while (tour.paused && tour.on) await sleep(100); } }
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
    <div id="tourCursor"><svg width="46" height="54" viewBox="0 0 24 28" aria-hidden="true"><path d="M3 2 L3 22 L8.5 17 L12.5 26 L16 24.5 L12 15.8 L19.5 15.8 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i></div>
    <div id="tourCaption" role="status"><span id="tourText"></span>
      <div class="tourbar"><span id="tourCount"></span><span class="tourbtns"><button id="tourPause" type="button"></button><button id="tourReplay" type="button"></button><button id="tourSkip" type="button"></button></span></div></div>`;
  ($('.phone') || document.body).appendChild(box);
  $('#tourSkip').onclick = () => endTour(true);
  $('#tourReplay').onclick = () => startTour(tour.role);
  $('#tourPause').onclick = () => setPaused(!tour.paused);
  return box;
}

function setPaused(p) {
  tour.paused = p;
  $('#tourPause').textContent = T[p ? 'tourPlay' : 'tourPause'][tl()];
  if (p) { player.pause(); if ('speechSynthesis' in window) speechSynthesis.pause(); }
  else { if (player.src && !player.ended && player.currentTime > 0) player.play().catch(() => {}); if ('speechSynthesis' in window) speechSynthesis.resume(); }
}

// Fixed elements measure from the phone frame on a computer and from the screen on a phone, and the frame moves when the page
// scrolls: so find where (0, 0) is each time, with a probe that sits there.
function place(el, x, y, w, h) {
  const o = $('#tourProbe').getBoundingClientRect();
  el.style.transform = `translate(${x - o.left}px, ${y - o.top}px)`;
  if (w !== undefined) { el.style.width = w + 'px'; el.style.height = h + 'px'; }
}
// the arrow's tip: the middle of a button, the upper part of a big card (the arrow's tip is 6px in, 4px down from its corner)
const pointOn = r => ({ x: r.left + (r.width > 220 ? r.width * 0.62 : r.width / 2) - 6, y: r.top + Math.min(r.height / 2, 60) - 4 });
function aim(el, cursor, ring) {
  const r = el.getBoundingClientRect(), to = pointOn(r);
  place(cursor, to.x, to.y);
  place(ring, r.left - 7, r.top - 7, r.width + 14, r.height + 14);
  return r;
}

async function tourSay(key) {
  stopSpeaking();
  const audio = await api(`/api/guide-voice?key=${key}&lang=${voiceLang()}`).then(r => r.audio, () => []);
  while (tour.paused && tour.on) await sleep(100);
  if (!tour.on) return;
  await speak({ latin: T[key][0], deva: T[key][1], en: T[key][2], audio });   // the phone's own voice if the clip isn't there
}

// the phone the walkthrough is about: Mummy's for the elder, Priya's for the family
async function showPhone(role) {
  const want = role === 'elder' ? 'elder' : 'family';
  if (store.role !== want || !$(want === 'elder' ? '#startCall' : '#todayBody')) {
    await waitFor(() => $(`[data-demo-view="${want}"]`));
    $(`[data-demo-view="${want}"]`)?.click();
  }
  await waitFor(() => want === 'elder' ? shown($('#startCall')) : $('#todayBody')?.children.length);
}

async function startTour(role) {
  if (kp()) return;
  if (tour.on) { tour.run++; stopSpeaking(); }   // a replay: the old run ends at its next check
  role = role || (store.role === 'elder' ? 'elder' : 'family');
  const me = ++tour.run; tour.on = true; tour.role = role; tour.paused = false;
  const alive = () => tour.on && me === tour.run;
  closeSettings(); const bar = $('#demoBar'); if (bar) bar.open = false;
  const box = tourDom(); box.hidden = false;
  const cursor = $('#tourCursor'), ring = $('#tourRing'), cap = $('#tourCaption');
  box.classList.remove('done'); cap.style.opacity = 0;
  $('#tourPause').textContent = T.tourPause[tl()]; $('#tourReplay').textContent = T.tourReplay[tl()]; $('#tourSkip').textContent = T.tourClose[tl()];
  cursor.style.opacity = 0; ring.style.opacity = 0;

  await showPhone(role);
  if (!alive()) return;
  scrollTo({ top: 0 }); $('.phone-screen')?.scrollTo({ top: 0 });
  await sleep(300);
  { const f = frame(); place(cursor, f.left + f.width / 2, f.top + f.height * 0.45); }
  cursor.style.opacity = 1;

  const steps = TOURS[role].filter(st => !st.opt || shown($(st.at)));
  let n = 0;
  for (const step of steps) {
    if (!alive()) return;
    const el = step.at ? $(step.at) : null;
    $('#tourText').textContent = T[step.say][tl()];   // the subtitle
    $('#tourCount').textContent = `${++n} / ${steps.length}`;
    let rect = null;
    if (shown(el)) {
      const f = frame(), r0 = el.getBoundingClientRect();
      if (Math.abs((r0.top + r0.height / 2) - (f.top + f.height * 0.42)) > 30) {   // not in the middle yet: scroll there, slowly
        el.scrollIntoView({ block: r0.height > f.height * 0.55 ? 'start' : 'center', behavior: 'smooth' });
        for (let i = 0, last = null, still = 0; i < 40 && still < 4; i++) { await sleep(100); const k = Math.round(el.getBoundingClientRect().top); still = k === last ? still + 1 : 0; last = k; }
      }
      if (!alive()) return;
      cursor.classList.remove('press');
      aim(el, cursor, ring); ring.style.opacity = 1;
      await hold(800); if (!alive()) return;       // the arrow takes about this long to arrive
      rect = aim(el, cursor, ring);                 // and once more, in case the screen was still settling
    } else ring.style.opacity = 0;
    // the subtitle goes on the side of the screen away from the thing being pointed at
    const f = frame();
    cap.classList.toggle('top', !!rect && rect.top > f.top + f.height * 0.5);
    cap.style.opacity = 1;
    await Promise.all([tourSay(step.say), hold(2200)]);
    if (!alive()) return;
    if (step.click && shown(el)) {
      cursor.classList.add('press'); await hold(350);
      el.click(); await hold(500);
      cursor.classList.remove('press');
    }
    if (step.until) await waitFor(() => shown($(step.until)));
    if (step.hold) await hold(step.hold);
    if (!alive()) return;
    step.after?.();
    await hold(300);
  }
  endTour(false);
}

// done: the arrow and the shield go, the subtitle stays with Replay and Close · closed: everything goes
function endTour(closed) {
  const was = tour.on; tour.run++; tour.paused = false;
  stopSpeaking(); closeSettings();
  const bar = $('#demoBar'); if (bar) bar.open = false;
  const box = $('#tourBox'); if (!box) return;
  if (closed || !was) { box.hidden = true; tour.on = false; return; }
  box.classList.add('done');
  $('#tourRing').style.opacity = 0; $('#tourCursor').style.opacity = 0;
  $('#tourCaption').classList.remove('top'); $('#tourCaption').style.opacity = 1;
  $('#tourPause').textContent = ''; $('#tourCount').textContent = '';
}
