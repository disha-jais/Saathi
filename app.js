'use strict';
// Saathi prototype: simulated call, browser speech only, no keys, no backend.
const KEY = 'saathi-demo-v1';
const $ = id => document.getElementById(id);
const LIMITS = { sysHi: 160, diaHi: 100, sysLo: 90, diaLo: 60, sugarHi: 250, sugarLo: 70 }; // illustrative, not medical advice
const URGENT = ['chest', 'seene', 'seena', 'sine', 'saans', 'breath', 'behosh', 'gir gaya', 'सीने', 'सांस', 'बेहोश'];
const ATTN = ['chakkar', 'dard', 'kamzori', 'ulti', 'bukhar', 'dizzy', 'pain', 'weak', 'चक्कर', 'दर्द', 'कमज़ोरी', 'बुखार'];
const YES = ['haan', 'han', 'ha', 'yes', 'li', 'le', 'sahi', 'theek', 'हाँ', 'हां', 'ली', 'सही', 'ठीक'];
const NO = ['nahi', 'nahin', 'no', 'bhool', 'nai', 'नहीं', 'भूल'];
let LANG = 'hi-IN';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

let S = load() || { consent: { calls: false, share: false }, records: [], alert: null };
let timerId = null;
let call = null, rec = null, silenceTimer = null, convoRef = null;
S.prefs = S.prefs || { size: 'normal', slow: false };
S.profile = S.profile || { conditions: '', meds: '', allergies: '', doctor: '', doctorPhone: '', limits: { sysHi: 160, diaHi: 100, sysLo: 90, diaLo: 60, sugarHi: 250, sugarLo: 70 } };
Object.assign(LIMITS, S.profile.limits);
S.sched = S.sched || { main: '09:00', eve: { on: false, t: '19:00' }, bed: { on: false, t: '21:30' }, fired: {} };

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable: demo still works */ } }
let recorder = null, chunks = [], recStream = null;
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('saathi-audio', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function audioOp(mode, fn) { try { const db = await idb(); return await new Promise((res, rej) => { const t = db.transaction('a', mode), q = fn(t.objectStore('a')); t.oncomplete = () => res(q.result === undefined ? true : q.result); t.onerror = () => rej(t.error); }); } catch (e) { return null; } }
const putAudio = (k, b) => audioOp('readwrite', st => st.put(b, k));
const getAudio = k => audioOp('readonly', st => st.get(k));
const delAudio = k => audioOp('readwrite', st => st.delete(k));
function stopRecording() {
  return new Promise(res => {
    const off = () => { recStream && recStream.getTracks().forEach(t => t.stop()); recStream = null; };
    if (!recorder || recorder.state === 'inactive') { off(); recorder = null; return res(null); }
    const type = recorder.mimeType || 'audio/webm', r = recorder; recorder = null;
    r.onstop = () => { off(); res(chunks.length ? new Blob(chunks, { type }) : null); };
    try { r.stop(); } catch (e) { off(); res(null); }
  });
}
async function hydrateAudio() {
  for (const el of document.querySelectorAll('.aud')) {
    const k = +el.dataset.k, blob = await getAudio(k);
    el.innerHTML = blob ? `<h4>Voice recording</h4><audio controls src="${URL.createObjectURL(blob)}"></audio><p class="note">Papa's voice, recorded with his consent. It may also pick up Saathi's voice.</p><button data-delaud="${k}">Delete recording</button>` : '<p class="note">Recording not available.</p>';
  }
}
const spokenSummary = x => `Check-in on ${when(x.ts)}. Medicine: ${medOf(x).toLowerCase()}, self-reported. Symptoms: ${x.symptoms.length ? (x.symptoms.filter(t => t !== 'No concern reported').join('. ') || 'none reported') : 'not collected'}. Confirmed readings: ${x.readings.length ? x.readings.map(fmt).join(', ') : 'none'}. This is what Papa reported, not a medical assessment.`;
document.addEventListener('click', async e => {
  const d = e.target.dataset || {};
  if (d.delaud) { await delAudio(+d.delaud); const r = S.records.find(x => x.audio === +d.delaud); if (r) delete r.audio; save(); const v = document.body.dataset.view; if (v === 'family') renderDash(); if (v === 'history') renderHistory(); }
  if (d.listen) { const x = S.records.find(r => r.ts === +d.listen); if (x && 'speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(spokenSummary(x)); u.lang = 'en-IN'; u.rate = 0.95; speechSynthesis.speak(u); } }
});
const words = t => t.toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter(Boolean);
const UNWELL = /(theek|thik|achha|accha)\s+(nahi|nahin|nai|nhi)|kharab|bimar|beemar|bemaar|unwell|\bsick\b|not\s+(feeling\s+)?(well|good|fine)|pareshan|bechain|ghabra|ठीक\s+नहीं|ठीक\s+नही|खराब|बीमार|परेशान|अच्छा\s+नहीं|घबराहट|बेचैन/i;
const FINE = /\b(theek|thik|achha|accha|badhiya|mast|fine|good|ok|okay|alright)\b|ठीक|अच्छा|बढ़िया|मस्त/i;
const yes = t => /\b(haan|han|haa|yes|yeah|ok|okay|sahi|theek|thik|ji|le li|li hai|liya|le liya)\b/.test(t) || /हाँ|हां|हा |ले ली|ली है|लिया|सही|ठीक|जी/.test(t);
const no = t => /\b(nahi|nahin|nai|nhi|no|nope|bhool)\b/.test(t) || /नहीं|नही|नहि|भूल/.test(t);
const hasAny = (t, list) => list.some(k => t.includes(k));
const hasWord = (t, list) => words(t).some(w => list.includes(w));
const clock = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

// ---------- parsing ----------
function parseReading(t) {
  t = t.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
  const nums = (t.match(/\d{2,3}/g) || []).map(Number);
  if (/sugar|शुगर|glucose/i.test(t) && nums.length) {
    const v = nums[0];
    return v >= 20 && v <= 600 ? { type: 'sugar', v } : { type: 'invalid' };
  }
  if (nums.length >= 2) {
    const [s, d] = nums;
    return s >= 60 && s <= 300 && d >= 30 && d <= 200 && s > d ? { type: 'bp', s, d } : { type: 'invalid' };
  }
  return null;
}
const fmt = r => r.type === 'bp' ? `${r.s} over ${r.d}` : `sugar ${r.v} mg/dL`;
function outOfRange(r) {
  if (r.type === 'bp') return r.s > LIMITS.sysHi || r.d > LIMITS.diaHi || r.s < LIMITS.sysLo || r.d < LIMITS.diaLo;
  return r.v > LIMITS.sugarHi || r.v < LIMITS.sugarLo;
}

// ---------- speech ----------
let VOICE = null, VOICE_EN = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^hi/i.test(v.lang));
  VOICE = vs.find(v => v.localService && /swara|lekha|kalpana|neerja/i.test(v.name)) || vs.find(v => /google/i.test(v.name)) || vs.find(v => v.localService) || vs[0] || null;
  VOICE_EN = speechSynthesis.getVoices().find(v => /^en-IN/i.test(v.lang)) || null;
  updateSupport();
}
if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); }
const DEVA = {
  'Namaste Sharma ji!': 'नमस्ते शर्मा जी!', 'Aaj aap kaise hain?': 'आज आप कैसे हैं?', 'Boliye Sharma ji, aap apne ghar walon ko kya batana chahte hain?': 'बोलिए शर्मा जी, आप अपने घर वालों को क्या बताना चाहते हैं?', 'Ye emergency service nahi hai.': 'ये इमरजेंसी सेवा नहीं है।', 'Ye kab se lag raha hai?': 'ये कब से लग रहा है?', 'Thoda aur bataiye, aap kaisa mehsoos kar rahe hain?': 'थोड़ा और बताइए, आप कैसा महसूस कर रहे हैं?', 'Achha, maine note kar liya.': 'अच्छा, मैंने नोट कर लिया।', 'Main hoon Saathi.': 'मैं हूँ साथी।',
  'Aaj aapka din kaisa raha?': 'आज आपका दिन कैसा रहा?', 'Aapne dawai li?': 'आपने दवाई ली?',
  'Tabiyat kaisi hai?': 'तबीयत कैसी है?', 'Maaf kijiye, phir se boliye.': 'माफ़ कीजिए, फिर से बोलिए।',
  'Mujhe samajh nahi aaya.': 'मुझे समझ नहीं आया।', 'Ghar walon ko bata diya jayega.': 'घर वालों को बता दिया जाएगा।',
  'Sharma ji, aap sun pa rahe hain?': 'शर्मा जी, आप सुन पा रहे हैं?', 'Ye doctor se poochhna theek rahega.': 'ये डॉक्टर से पूछना ठीक रहेगा।',
  'Ab batayiye.': 'अब बताइए।', 'Kal phir baat karenge.': 'कल फिर बात करेंगे।', 'Apna khayal rakhiye.': 'अपना ख़याल रखिए।',
  'Theek hai, aap jab chahein baat kar sakte hain.': 'ठीक है, आप जब चाहें बात कर सकते हैं।',
  'Ye number theek nahi lag raha.': 'ये नंबर ठीक नहीं लग रहा।', 'Phir se boliye.': 'फिर से बोलिए।',
  'Theek hai, sahi reading phir se bataiye.': 'ठीक है, सही रीडिंग फिर से बताइए।', 'Sahi hai?': 'सही है?', 'Theek hai, maine note kar liya.': 'ठीक है, मैंने नोट कर लिया।', 'Ye sunkar chinta hui.': 'ये सुनकर चिंता हुई।',
  'Kya takleef hai?': 'क्या तकलीफ़ है?', 'Thoda bataiye.': 'थोड़ा बताइए।', 'Koi BP ya sugar reading hai?': 'कोई बी पी या शुगर रीडिंग है?', 'Nahi hai to nahi boliye.': 'नहीं है तो नहीं बोलिए।',
  'Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye.': 'कृपया तुरंत डॉक्टर को दिखाइए, ज़रूरत हो तो 112 पर कॉल कीजिए।',
  'Aaj BP ya sugar check kiya?': 'आज बी पी या शुगर चेक किया?', 'Reading bataiye, jaise 150 over 95, ya nahi boliye.': 'रीडिंग बताइए, जैसे 150 ओवर 95, या नहीं बोलिए।'
};
function toDeva(p) {
  const m = p.match(/^Maine (.+) suna\.$/);
  if (m) return 'मैंने ' + m[1].replace(/over/g, 'ओवर').replace(/sugar/g, 'शुगर').replace(/mg\/dL/g, 'एम जी') + ' सुना।';
  return DEVA[p] || p; // Devanagari is read far more naturally by Hindi voices
}
function speak(text, quiet) {
  if (!quiet) addMsg('s', text);
  setMic('Saathi is speaking...', false);
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res();
    const av = $('avatar'), wave = $('wave'), parts = text.split(/(?<=[.?!])\s+/).map(p => VOICE ? toDeva(p) : p); // Devanagari only if a Hindi voice exists
    let i = 0, over = false, keep = null;
    const done = () => { if (over) return; over = true; clearInterval(keep); av.classList.remove('speaking'); wave.classList.remove('speaking'); res(); };
    const say = tries => { // one sentence at a time; Chrome drops long or queued speech
      if (over) return;
      if (i >= parts.length) return done();
      const u = new SpeechSynthesisUtterance(parts[i]); let started = false, moved = false;
      u.lang = 'hi-IN'; u.rate = (S.prefs && S.prefs.slow) ? 0.72 : 0.88; u.pitch = 1.05; if (VOICE) u.voice = VOICE; else { u.lang = 'en-IN'; if (VOICE_EN) u.voice = VOICE_EN; }
      const go = () => { if (moved) return; moved = true; i++; setTimeout(() => say(0), 120); };
      u.onstart = () => { started = true; }; u.onend = go; u.onerror = go;
      speechSynthesis.speak(u);
      setTimeout(() => { // never started: reset the engine and retry this sentence once
        if (!started && !moved && !over && !speechSynthesis.speaking) {
          moved = true; try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
          if (tries < 1) setTimeout(() => say(tries + 1), 200); else { i++; setTimeout(() => say(0), 100); }
        }
      }, 3000);
    };
    try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    av.classList.add('speaking'); wave.classList.add('speaking');
    keep = setInterval(() => { try { if (speechSynthesis.speaking) { speechSynthesis.pause(); speechSynthesis.resume(); } } catch (e) { /* ignore */ } }, 9000);
    setTimeout(() => say(0), 150);
    setTimeout(done, 30000); // never block the demo
  });
}
function listen() {
  if (!call) return;
  call.waiting = true;
  clearTimeout(silenceTimer); silenceTimer = setTimeout(onSilence, 8000);
  if (!SR) return setMic('Speech recognition is not supported here. Please type below.', false);
  startRec();
}
function startRec() {
  if (!call || !call.waiting || call.blocked) return;
  try { rec && rec.abort(); } catch (e) { /* ignore */ }
  const me = rec = new SR();
  me.lang = (call && (call.step === 'reading' || call.step === 'confirm')) ? 'en-IN' : LANG; me.interimResults = true; me.maxAlternatives = 1;
  me.onresult = e => {
    if (!call) return;
    const r = e.results[e.results.length - 1], t = r[0].transcript;
    $('said').textContent = t + (r.isFinal ? '' : ' ...');
    if (r.isFinal) { call.waiting = false; clearTimeout(silenceTimer); handle(t); }
  };
  me.onerror = e => {
    if (!call) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { call.blocked = true; setMic('Microphone blocked. Allow it in the browser, or type below.', false); }
    if (e.error === 'language-not-supported' && LANG !== 'en-IN') { LANG = 'en-IN'; setMic('Hindi not supported here, using English. Speak again.', true); }
    else if (!['no-speech', 'aborted', 'not-allowed', 'service-not-allowed', 'network'].includes(e.error)) setMic('Microphone problem: ' + e.error + '. Tap to speak, or type below.', false);
    if (e.error === 'network') { call.blocked = true; setMic('Chrome speech needs internet. Please type below.', false); }
  };
  me.onend = () => { // Chrome ends recognition after a few quiet seconds, so restart while we wait for a reply
    if (me !== rec) return;
    if (call && call.waiting && !call.blocked) setTimeout(startRec, 250); else if (!call || !call.blocked) setMic('Waiting', false);
  };
  try { me.start(); setMic('Listening... speak now', true); } catch (e) { setMic('Could not start the microphone. Tap to speak, or type below.', false); }
}
function updateSupport() {
  const el = $('supportNote'); if (!el) return;
  el.textContent = (SR ? 'Speech is available. Hindi works best in Chrome.' : 'Speech recognition is not available here. You can type every reply.')
    + (VOICE ? ' Voice: ' + VOICE.name + '.' : ' No Hindi voice is installed on this device, so Saathi speaks Hinglish in an Indian-English voice. Install a Hindi voice for a natural sound.');
}
function stopListening() {
  clearTimeout(silenceTimer);
  if (call) call.waiting = false;
  const old = rec; rec = null;
  try { old && old.abort(); } catch (e) { /* ignore */ }
  setMic('Listening is off', false);
}
function setMic(msg, on) { $('mic').textContent = msg; $('mic').classList.toggle('on', on); $('wave').classList.toggle('listening', on); }
function addMsg(who, text) { $(who === 's' ? 'asked' : 'said').textContent = text; if (convoRef) convoRef.push({ w: who, t: text, ts: Date.now() }); }

async function ask(text) { if (call) call.lastAsked = text; stopListening(); await speak(text); listen(); }
function onSilence() {
  if (!call) return;
  call.silence++;
  if (call.silence >= 2) return finish('Unanswered (no response)', true);
  ask('Sharma ji, aap sun pa rahe hain?');
}
$('replay').onclick = () => { if (!call || !call.lastAsked) return; stopListening(); speak(call.lastAsked, true).then(listen); };
$('speakBtn').onclick = () => { if (!call) return; call.blocked = false; call.waiting = true; try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } listen(); };

// ---------- call flow ----------
function startCall(help) {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: true }).then(st => {
    if (S.consent.record && S.consent.share && window.MediaRecorder && call) { try { chunks = []; recorder = new MediaRecorder(st); recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; recorder.start(); recStream = st; return; } catch (e) { /* recording unavailable */ } }
    st.getTracks().forEach(t => t.stop());
  }).catch(() => setMic('Microphone blocked. Allow it in the browser, or type below.', false));
  call = { step: help ? 'help' : 'feel', med: null, symptoms: [], readings: [], pending: null, level: 'routine', silence: 0, fails: 0, flagged: false, notes: [], convo: [] };
  convoRef = call.convo;
  $('asked').textContent = ''; $('said').textContent = ''; show('incall');
  call.t0 = Date.now(); clearInterval(timerId);
  const tick = () => { if (!call) return clearInterval(timerId); const q = Math.floor((Date.now() - call.t0) / 1000); $('timer').textContent = 'Call connected · ' + String(Math.floor(q / 60)).padStart(2, '0') + ':' + String(q % 60).padStart(2, '0'); };
  timerId = setInterval(tick, 1000); tick();
  ask(help ? 'Boliye Sharma ji, aap apne ghar walon ko kya batana chahte hain?' : 'Namaste Sharma ji! Main hoon Saathi. Aaj aap kaise hain?');
}
function fail() {
  call.fails++; call.notes.push('Saathi did not understand: "' + call.lastRaw + '"');
  if (call.fails >= 2) {
    call.flagged = true; call.notes.push('Saathi could not understand twice; family informed');
    return speak('Mujhe samajh nahi aaya. Ghar walon ko bata diya jayega.').then(() => finish('Answered', false));
  }
  ask('Maaf kijiye, phir se boliye.');
}
function handle(raw) {
  if (!call) return;
  clearTimeout(silenceTimer); stopListening(); call.silence = 0;
  const t = raw.toLowerCase();
  addMsg('u', raw);
  if (/doctor|dose|kitni goli|do goli|extra|zyada/.test(t) && call.step !== 'confirm' && call.step !== 'help') {
    call.notes.push('Elder asked a medicine question');
    return ask('Ye doctor se poochhna theek rahega. Ghar walon ko bata diya jayega. Ab batayiye.');
  }
  call.lastRaw = raw;
  const prompts = { med: 'Aapne dawai li?', feel: 'Tabiyat kaisi hai?', reading: 'Koi BP ya sugar reading hai? Nahi hai to nahi boliye.' };
  const ADVICE = 'Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye. ';
  if (call.step === 'help') { // "Need help" button: a free message for the family, not an emergency call
    const urgent = hasAny(t, URGENT);
    call.helpMsg = raw; call.level = urgent ? 'urgent' : 'attention'; call.step = 'closing';
    return speak((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. Ye emergency service nahi hai.').then(() => finish('Help request', true));
  }
  if (call.step === 'detail') { // free description after "I am not well": accept it, whatever it is
    const urgent = hasAny(t, URGENT);
    call.symptoms.push(raw);
    if (urgent) call.level = 'urgent'; else if (call.level !== 'urgent') call.level = 'attention';
    const next = call.resume; call.resume = null; call.step = next; call.fails = 0;
    return ask((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. ' + prompts[next]);
  }
  if (call.step === 'since') { // follow-up after a named symptom: how long / more detail
    const urgent = hasAny(t, URGENT);
    call.symptoms.push('Details: ' + raw); if (urgent) call.level = 'urgent';
    call.step = 'med'; call.fails = 0;
    return ask((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. Aapne dawai li?');
  }
  if (call.step !== 'confirm' && UNWELL.test(t)) {
    const urgent = hasAny(t, URGENT);
    call.symptoms.push(raw); call.notes.push('Elder said they are not well');
    if (urgent) call.level = 'urgent'; else if (call.level !== 'urgent') call.level = 'attention';
    call.resume = call.step === 'feel' ? 'med' : call.step; call.step = 'detail'; call.fails = 0;
    return ask((urgent ? ADVICE : '') + 'Ye sunkar chinta hui. Kya takleef hai? Thoda bataiye.');
  }
  if ((call.step === 'med' || call.step === 'reading') && hasAny(t, URGENT)) {
    call.symptoms.push(raw); call.level = 'urgent'; call.notes.push('Serious symptom mentioned');
    return ask(ADVICE + prompts[call.step]);
  }
  if (call.step === 'med') {
    if (no(t)) call.med = 'missed (self-reported)';
    else if (yes(t)) call.med = 'taken (self-reported)';
    else return fail();
    call.fails = 0; call.step = 'reading';
    return ask('Theek hai, maine note kar liya. Aaj BP ya sugar check kiya? Reading bataiye, jaise 150 over 95, ya nahi boliye.');
  }
  if (call.step === 'feel') {
    if (hasAny(t, URGENT)) { call.symptoms.push(raw); call.level = 'urgent'; call.notes.push('Serious symptom mentioned'); call.step = 'med'; call.fails = 0; return ask(ADVICE + 'Theek hai, maine note kar liya. Aapne dawai li?'); }
    if (hasAny(t, ATTN)) { call.symptoms.push(raw); if (call.level !== 'urgent') call.level = 'attention'; call.step = 'since'; call.fails = 0; return ask('Theek hai, maine note kar liya. Ye kab se lag raha hai?'); }
    if (FINE.test(t)) { call.symptoms.push('No concern reported'); call.step = 'med'; call.fails = 0; return ask('Achha, maine note kar liya. Aapne dawai li?'); }
    if (!call.clarified) { call.clarified = true; return ask('Thoda aur bataiye, aap kaisa mehsoos kar rahe hain?'); }
    call.symptoms.push(raw); call.notes.push('Answer about how he feels was unclear'); call.step = 'med'; call.fails = 0;
    return ask('Theek hai, maine note kar liya. Aapne dawai li?');
  }
  if (call.step === 'reading') {
    const r = parseReading(t);
    if (!r && (no(t))) return finish('Answered', false);
    if (!r) return fail();
    if (r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    call.pending = r; call.step = 'confirm'; call.fails = 0;
    renderDash();
    return ask(`Maine ${fmt(r)} suna. Sahi hai?`);
  }
  if (call.step === 'confirm') {
    const r = parseReading(t);
    if (r && r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    if (r) { call.pending = r; return ask(`Maine ${fmt(r)} suna. Sahi hai?`); }
    if (no(t)) return ask('Theek hai, sahi reading phir se bataiye.');
    if (yes(t)) {
      call.readings.push(call.pending); // saved as confirmed only now
      if (outOfRange(call.pending) && call.level === 'routine') call.level = 'attention';
      call.pending = null;
      return finish('Answered', false);
    }
    return fail();
  }
}
async function finish(status, silent) {
  if (!call) return;
  const c = call; call = null; stopListening();
  if (!silent && status === 'Answered') await speak('Kal phir baat karenge. Apna khayal rakhiye.');
  const reasons = status === 'Help request' ? ['Papa asked to tell the family something: "' + (c.helpMsg || '') + '"'] : status !== 'Answered' ? ['Check-in not completed (' + status + ')'] : [];
  if (status === 'Answered') {
    if (/missed/.test(c.med || '')) reasons.push('Medicine reported as missed');
    c.symptoms.filter(x => x !== 'No concern reported').forEach(x => reasons.push('Reported: "' + x + '"'));
    c.readings.filter(outOfRange).forEach(q => reasons.push('Reading ' + fmt(q) + ' is outside the set limits'));
    if (c.flagged) reasons.push('Saathi could not understand some answers');
  }
  const ts = Date.now(); let audio; const blob = await stopRecording();
  if ((status === 'Answered' || status === 'Help request') && blob && blob.size > 0 && await putAudio(ts, blob)) audio = ts;
  if (c.med === 'missed (self-reported)' && c.level === 'routine') c.level = 'attention';
  record({ ts, audio, reasons, helpMsg: c.helpMsg, status, level: (status === 'Answered' || status === 'Help request') ? c.level : 'none', med: c.med || 'not reported',
    symptoms: c.symptoms, readings: c.readings, awaiting: c.pending, flagged: c.flagged, notes: c.notes, convo: c.convo });
  clearInterval(timerId); convoRef = null;
  if (status === 'Answered' || status === 'Help request') { renderDone(S.records[0]); show('done'); } else show('idle');
}
function record(r) {
  S.records.unshift(r); S.records = S.records.slice(0, 200);
  if (r.level === 'urgent') S.alert = { ts: r.ts, claimedBy: null, claimedAt: null, resolvedBy: null, resolvedAt: null, deadline: r.ts + 120000 };
  save(); renderDash();
}

// ---------- dashboard ----------
const ICON = { routine: '✓', attention: '▲', urgent: '!', none: '○' };
const LABEL = { routine: 'Routine', attention: 'Attention', urgent: 'Urgent', none: 'Not completed (not an emergency)' };
function badge(l) { return `<span class="badge ${l}"><span aria-hidden="true">${ICON[l]}</span>${LABEL[l]}</span>`; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = ts => new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
function chart(b) {
  if (b.length < 2) return '';
  const W = 300, H = 90, x = i => 10 + i * (W - 20) / (b.length - 1), y = v => H - 8 - (v - 40) * (H - 16) / 160;
  const line = k => b.map((p, i) => `${x(i)},${y(p.q[k])}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Confirmed blood pressure readings over time" class="chart"><polyline points="${line('s')}" fill="none" stroke="#2a3a33" stroke-width="2"/><polyline points="${line('d')}" fill="none" stroke="#b5651d" stroke-width="2"/></svg><p class="note">Dark line: upper number. Orange line: lower number. mmHg. Confirmed readings only.</p>`;
}
const convoText = x => (x.convo && x.convo.length)
  ? '<div class="convo"><h4>Full conversation, word for word</h4>' + x.convo.map(m => `<p class="${m.w}"><span class="k">${m.w === 's' ? 'Saathi asked' : 'Papa replied'} · ${clock(m.ts)}</span>${esc(m.t)}</p>`).join('') + '<p class="note">Shown exactly as Saathi heard it. It can contain speech-recognition errors.</p></div>'
  : '<p class="note">No conversation recorded.</p>';
const audioBlock = x => (x.status === 'Answered' ? `<p><button data-listen="${x.ts}">Listen to summary</button></p>` : '') + (x.audio ? `<div class="aud" data-k="${x.audio}"></div>` : '');
const convoHtml = x => audioBlock(x) + convoText(x);
const dayOf = ts => new Date(ts).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const medOf = x => /missed/.test(x.med) ? 'Missed' : /taken/.test(x.med) ? 'Taken' : 'Not collected';
const symOf = x => { const real = x.symptoms.filter(s => s !== 'No concern reported'); return !x.symptoms.length ? 'Not collected' : real.length ? real.map(esc).join('; ') : 'No symptoms or concerns reported'; };
const recDetail = x => `<p><b>Medicine:</b> ${medOf(x)} (self-reported)<br><b>Symptoms:</b> ${symOf(x)}<br><b>Confirmed readings:</b> ${x.readings.length ? x.readings.map(q => esc(fmt(q))).join(', ') : 'None'}</p>` + convoHtml(x);
function doctorText() {
  const p = S.profile, L = ['Self-reported check-in log from Saathi (prototype, sample data). Not a medical record.'];
  if (p.conditions) L.push('Conditions (entered by family): ' + p.conditions);
  if (p.meds) L.push('Medicines (entered by family): ' + p.meds);
  S.records.slice().reverse().forEach(x => L.push(`${dayOf(x.ts)} ${clock(x.ts)} | ${x.status} | medicine: ${medOf(x)} | symptoms: ${x.symptoms.length ? x.symptoms.join('; ') : 'not collected'} | confirmed readings: ${x.readings.length ? x.readings.map(fmt).join(', ') : 'none'}`));
  return L.join('\n');
}
function renderHistory() {
  const box = $('histBody');
  if (!S.consent.share) { box.innerHTML = '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>'; return; }
  if (!S.records.length) { box.innerHTML = '<p class="note">No check-ins yet.</p>'; return; }
  const pts = []; S.records.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q })));
  let h = '<h3>Status over time</h3><div class="chips">' + S.records.slice(0, 10).reverse().map(x => `<span class="chip">${new Date(x.ts).toLocaleDateString([], { day: 'numeric', month: 'short' })} ${clock(x.ts)} · ${(x.status === 'Answered' || x.status === 'Help request') ? LABEL[x.level] : 'Not completed'}</span>`).join('') + '</div><h3>Confirmed readings</h3>' + (pts.length
    ? chart(pts.filter(p => p.q.type === 'bp').slice(-14)) + '<table class="tbl"><thead><tr><th>Date</th><th>Time</th><th>Reading</th></tr></thead><tbody>' + pts.slice().reverse().map(p => `<tr><td>${dayOf(p.ts)}</td><td>${clock(p.ts)}</td><td>${esc(fmt(p.q))}${p.q.type === 'bp' ? ' mmHg' : ''}</td></tr>`).join('') + '</tbody></table>'
    : '<p class="note">No confirmed readings yet. Unconfirmed readings are never shown.</p>');
  const days = {}; S.records.forEach(x => (days[dayOf(x.ts)] = days[dayOf(x.ts)] || []).push(x));
  h += '<h3>Check-ins by day</h3>' + Object.keys(days).map(d => `<h4>${d}</h4><ul>` + days[d].map(x => `<li><details><summary>${clock(x.ts)} · ${esc(x.status)}${(x.status === 'Answered' || x.status === 'Help request') ? ' · ' + LABEL[x.level] : ''}</summary>${recDetail(x)}</details></li>`).join('') + '</ul>').join('');
  h += '<h3>Share with a doctor</h3><button id="copyDoc">Copy summary for doctor</button><p class="note">Share only with Sharma ji\'s consent. This is a self-reported log, not a medical record.</p>';
  box.innerHTML = h; hydrateAudio();
  $('copyDoc').onclick = () => { const t = doctorText(); navigator.clipboard.writeText(t).then(() => { $('copyDoc').textContent = 'Copied'; }, () => prompt('Copy this text:', t)); };
}
function renderProfile() {
  const p = S.profile, f = (id, label, val, ph) => `<label class="fld">${label}<textarea id="${id}" rows="2" placeholder="${ph}">${esc(val)}</textarea></label>`;
  $('profBody').innerHTML = '<p class="soft2">Entered by the family. Not verified by a doctor. Only add what Sharma ji has agreed to share. Not a secure health-record system.</p>'
    + f('pf-cond', 'Health conditions', p.conditions, 'e.g. high blood pressure, diabetes') + f('pf-meds', 'Regular medicines (name, dose, time)', p.meds, 'e.g. Amlodipine 5 mg, morning') + f('pf-all', 'Allergies', p.allergies, '')
    + `<label class="fld">Doctor's name<input id="pf-doc" value="${esc(p.doctor)}"></label><label class="fld">Doctor's phone<input id="pf-ph" value="${esc(p.doctorPhone)}" inputmode="tel"></label>`
    + '<h3>Alert limits</h3><p class="note">Illustrative values that flag a reading as Attention. Ask Sharma ji\'s doctor before changing them. Not medical advice.</p><div class="lims">'
    + [['sysHi', 'Upper BP number: high above'], ['diaHi', 'Lower BP number: high above'], ['sysLo', 'Upper BP number: low below'], ['diaLo', 'Lower BP number: low below'], ['sugarHi', 'Sugar: high above (mg/dL)'], ['sugarLo', 'Sugar: low below (mg/dL)']].map(([k, l]) => `<label class="fld">${l}<input type="number" id="lim-${k}" value="${p.limits[k]}"></label>`).join('') + '</div>';
  const map = { 'pf-cond': 'conditions', 'pf-meds': 'meds', 'pf-all': 'allergies', 'pf-doc': 'doctor', 'pf-ph': 'doctorPhone' };
  Object.keys(map).forEach(id => { $(id).onchange = () => { S.profile[map[id]] = $(id).value; save(); }; });
  Object.keys(p.limits).forEach(k => { $('lim-' + k).onchange = () => { const v = +$('lim-' + k).value; if (v > 0 && v < 1000) { S.profile.limits[k] = v; Object.assign(LIMITS, S.profile.limits); save(); } }; });
}
function renderDone(r) {
  const help = r.status === 'Help request', shared = S.consent.share ? 'Shared with family' : 'Not shared (sharing is off)';
  let d = r.level === 'urgent' ? '<div class="alertbox"><b>Please get medical help now. Call 112 if you need to.</b><br>Your family has been told.</div>' : '';
  d += `<div class="k">${help ? 'Your message' : "Today's check-in"}</div><div class="big">${help ? 'Message sent' : 'Completed'}</div>`;
  d += `<p class="lead">${help ? 'Aapka sandesh ghar walon ko bhej diya gaya.' : 'Shabash, Sharma ji! Aapki aaj ki baat-cheet poori ho gayi.'}</p><dl>`;
  d += help ? `<dt>You said</dt><dd>${esc(r.helpMsg || '')}</dd>` : `<dt>Medicine</dt><dd>${medOf(r)}</dd><dt>Health reading</dt><dd>${r.readings.length ? 'Confirmed' : 'None given'}</dd>`;
  d += `<dt>Family update</dt><dd>${shared}</dd></dl><p class="note">Your responses are self-reported.${help ? ' This is not an emergency service. For urgent help, call 112.' : ''}</p><button id="doneBtn" class="pill">Back to home</button>`;
  $('donebody').innerHTML = d; $('doneBtn').onclick = () => show('idle');
}
function followUp(r) {
  if (r.level === 'urgent') return 'Check on Papa now. If you cannot reach him, ask a neighbour to go, or call 112.';
  if (r.status === 'Help request') return 'Call Papa and listen to what he wants to tell you. This is not an emergency service.';
  if (r.level === 'attention') return 'Call Papa today and ask how he is feeling. Consider telling his doctor if you are worried.';
  if (r.status !== 'Answered') return 'Try calling Papa. A missed check-in is not an emergency by itself.';
  return 'No follow-up suggested.';
}
function summaryText(x) {
  if (x.status === 'Help request') return 'Papa left a message for the family: "' + (x.helpMsg || '') + '"';
  if (x.status !== 'Answered') return 'The check-in was not completed, so nothing was collected.';
  const real = x.symptoms.filter(q => q !== 'No concern reported' && !/^Details: /.test(q)), det = x.symptoms.filter(q => /^Details: /.test(q)).map(q => q.slice(9));
  const p = [real.length ? `Papa said: "${real.join('; ')}"${det.length ? ' (' + det.join('; ') + ')' : ''}.` : x.symptoms.length ? 'Papa reported no concerns.' : 'How he feels was not collected.'];
  p.push(/taken/.test(x.med) ? 'He says he took his medicine.' : /missed/.test(x.med) ? 'He says he did not take his medicine.' : 'Medicine: not collected.');
  p.push(x.readings.length ? 'Confirmed reading: ' + x.readings.map(fmt).join(', ') + '.' : 'No readings confirmed.');
  return p.join(' ');
}
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' h ago' : Math.round(h / 24) + ' d ago';
}
function glance(r) { // the 5-second view: what Papa reported, when he last spoke, does anyone need to respond
  const last = S.records.find(x => x.status === 'Answered'), open = S.alert && !S.alert.resolvedAt;
  let said = 'Nothing reported yet';
  if (last) {
    const p = [], real = last.symptoms.filter(x => x !== 'No concern reported');
    if (/taken/.test(last.med)) p.push('medicine taken'); else if (/missed/.test(last.med)) p.push('medicine missed');
    if (real.length) p.push(real.join('; ')); else if (last.symptoms.length) p.push('no concerns reported');
    if (last.readings.length) p.push(last.readings.map(fmt).join(', ') + ' (confirmed)');
    said = p.join(' · ') || 'Call answered, nothing collected';
  }
  let need = 'No open alert', cls = 'routine';
  if (open) { cls = 'urgent'; need = S.alert.claimedBy ? S.alert.claimedBy + ' is responding' : 'Yes: please check on Papa now'; }
  else if (r.status === 'Help request') { cls = 'attention'; need = 'Papa left a message for the family'; }
  else if (r.level === 'attention') { cls = 'attention'; need = 'Worth a call: something was reported'; }
  else if (r.status !== 'Answered') { cls = 'none'; need = 'Check-in not completed. Not an alert, but consider calling.'; }
  const why = (r.reasons || []).join(' · ');
  const extra = (r.level === 'attention' || r.level === 'urgent' || r.status !== 'Answered') ? `<div class="g"><span class="k">Why flagged</span><span class="gv">${esc(why || 'See the details below')}</span></div><div class="g"><span class="k">Suggested follow-up</span><span class="gv">${esc(followUp(r))}</span></div>` : '';
  return `<div class="glance ${cls}"><div class="g"><span class="k">Papa reported</span><span class="gv">${esc(said)} <span class="tag">Self-reported</span></span></div>
    <div class="g"><span class="k">Last spoke</span><span class="gv">${last ? when(last.ts) + ' (' + ago(last.ts) + ')' : 'No completed check-in yet'}</span></div>
    <div class="g"><span class="k">Does anyone need to respond?</span><span class="gv big2">${esc(need)}</span></div>${extra}</div>`;
}
function renderDash() {
  const hr = new Date().getHours();
  $('h-fam').textContent = `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, Priya`;
  $('history').innerHTML = S.records.slice(0, 6).map(x => (x.status === 'Answered' || x.status === 'Help request') ? `<li><details><summary>${when(x.ts)} · ${esc(x.status)} · ${LABEL[x.level]}</summary>${convoHtml(x)}</details></li>` : `<li>${when(x.ts)} · ${esc(x.status)}</li>`).join('') || '<li class="note">No activity yet.</li>';
  const r = S.records[0], box = $('dash');
  if (!r) { box.innerHTML = '<div class="status none"><p class="note">No check-in yet. Switch to Elder view and start today\'s call.</p></div>'; return; }
  if (!S.consent.share && r.level !== 'urgent') { box.innerHTML = '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>'; return; }
  const ok = r.status === 'Answered', today = new Date(r.ts).toDateString() === new Date().toDateString();
  let h = glance(r);
  if (S.alert && !S.alert.resolvedAt) h += alertHtml();
  h += `<div class="status ${r.level}"><div class="k">${today ? "Today's check-in" : 'Latest check-in'}</div><div class="big">${ok ? 'Completed' : r.status === 'Help request' ? 'Message from Papa' : 'Not completed'}</div><div class="note">${clock(r.ts)} · Simulated call${today ? '' : ' · ' + when(r.ts)} · ${esc(r.status)}</div><p>${badge(r.level)}</p>`;
  h += ok ? '<p>Papa answered the check-in. This reflects what he reported during the conversation, not an independent health assessment.</p>' + (r.flagged ? '<p>Saathi could not understand some answers. Please call him.</p>' : '')
          : r.status === 'Help request' ? '<p>Papa used the help button to tell the family something. This is not an emergency call.</p>' : '<p>The check-in was not completed. This is not automatically an emergency, and an unanswered call cannot tell Saathi whether Sharma ji is safe.</p>';
  h += '<p><b>Summary:</b> ' + esc(summaryText(r)) + '</p></div>';
  const med = /missed/.test(r.med) ? 'Missed' : /taken/.test(r.med) ? 'Taken' : 'Not collected';
  const real = r.symptoms.filter(x => x !== 'No concern reported');
  const sym = !r.symptoms.length ? 'Not collected' : real.length ? real.map(esc).join('; ') : 'No symptoms or concerns reported';
  const rd = r.readings.length ? r.readings.map(x => esc(fmt(x))).join(', ') : 'No readings yet';
  h += `<h3>Today's update</h3><div class="grid3">
    <div class="card2"><div class="k">Medicine</div><div class="metric">${med}</div>${med === 'Not collected' ? '' : '<span class="tag">Self-reported</span>'}</div>
    <div class="card2"><div class="k">Symptoms</div><div class="metric">${sym}</div>${r.symptoms.length ? '<span class="tag">Reported by Papa</span>' : ''}</div>
    <div class="card2"><div class="k">Confirmed readings</div><div class="metric">${rd}</div>${r.readings.length ? '' : '<p class="note">No BP or sugar readings have been confirmed.</p>'}</div>
    ${(call && call.pending) ? `<div class="card2"><div class="k">Awaiting confirmation</div><div class="metric">${esc(fmt(call.pending))}</div></div>` : ''}</div>`;
  if (ok) h += `<details class="card2" open><summary>Call summary and conversation</summary>${med !== 'Not collected' ? '<p>Papa ne call par baat ki. Goli lene ki jaankari (self-reported): ' + med + '. ' + (r.level === 'routine' && r.symptoms.length ? 'Koi dikkat report nahi ki.' : r.level !== 'routine' ? 'Dhyan dene wali baat report hui.' : '') + '</p>' : ''}${r.notes.length ? '<ul>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : ''}${convoHtml(r)}</details>`;
  const wk = S.records.filter(x => Date.now() - x.ts < 7 * 864e5 && x.status !== 'Help request');
  const days = new Set(wk.filter(x => x.status === 'Answered').map(x => new Date(x.ts).toDateString())).size;
  const done = wk.filter(x => x.status === 'Answered').length, dec = wk.filter(x => /declined/.test(x.status)).length;
  const last = S.records.find(x => x.status === 'Answered');
  h += `<h3>This week</h3><div class="card2"><div class="metric">${days} of 7 days with a completed check-in</div><p class="note">${wk.length} attempts: ${done} completed · ${dec} declined · ${wk.length - done - dec} not completed. Several attempts on one day count as one day.</p><p class="note">Last completed check-in: ${last ? when(last.ts) : 'None yet'}</p></div>`;
  const pts = []; S.records.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q })));
  if (pts.length) h += '<h3>Reading history</h3><div class="card2">' + chart(pts.filter(p => p.q.type === 'bp').slice(-8)) + '<ul>' + pts.slice(-6).reverse().map(p => `<li>${when(p.ts)}: ${esc(fmt(p.q))}${p.q.type === 'bp' ? ' mmHg' : ''}</li>`).join('') + '</ul></div>';
  h += `<h3>Family coordination</h3><div class="card2"><div class="chips"><span class="chip"><b>Priya</b> · Daughter</span><span class="chip"><b>Rohit</b> · Son</span></div>${S.alert ? (S.alert.resolvedAt ? alertHtml() : '<p class="note">Alert open. See the top of this page.</p>') : '<p class="note">No active alert.</p>'}</div>`;
  box.innerHTML = h; hydrateAudio();
}
function alertHtml() {
  const a = S.alert; let h = '<div class="alertbox"><strong>Urgent alert, raised ' + clock(a.ts) + ' (simulated)</strong><br>Elder was told to seek medical help and call 112. Saathi cannot call an ambulance.';
  if (a.resolvedAt) return h + `<br>Resolved by ${a.resolvedBy} at ${clock(a.resolvedAt)}.</div>`;
  if (a.claimedBy) h += `<br>${a.claimedBy} is responding since ${clock(a.claimedAt)}. Acknowledged does not mean resolved.<div class="row wrap"><button data-resolve="1">Mark resolved</button></div>`;
  else {
    h += Date.now() > a.deadline ? '<br>No one claimed it in 2 minutes: backup contact notified (simulated).' : '<br>Waiting for a family member to claim it. Backup is notified after 2 minutes (simulated).';
    h += '<div class="row wrap"><button data-claim="Priya">I\'m responding (Priya)</button><button data-claim="Rohit">I\'m responding (Rohit)</button></div>';
  }
  return h + '</div>';
}
$('dash').addEventListener('click', e => {
  const a = S.alert; if (!a) return;
  if (e.target.dataset.claim && !a.claimedBy) { a.claimedBy = e.target.dataset.claim; a.claimedAt = Date.now(); }
  if (e.target.dataset.resolve && a.claimedBy) { a.resolvedBy = a.claimedBy; a.resolvedAt = Date.now(); }
  save(); renderDash();
});

// ---------- wiring ----------
const SUB = { done: 'Call completed', idle: 'Aapka apna health companion', ring: 'Calling you... (simulated)', incall: 'On call (simulated)' };
function show(which) { ['idle', 'ring', 'incall', 'done'].forEach(id => $(id).classList.toggle('hidden', id !== which)); $('callsub').textContent = SUB[which]; }
function syncConsent() {
  S.consent.calls = $('c-calls').checked; S.consent.share = $('c-share').checked; S.consent.record = $('c-rec').checked; save(); if ($('nextcall')) applySched();
  $('start').disabled = !S.consent.calls; renderDash();
}
$('c-calls').checked = S.consent.calls; $('c-share').checked = S.consent.share; $('c-rec').checked = !!S.consent.record;
$('c-calls').onchange = $('c-share').onchange = $('c-rec').onchange = syncConsent;
$('start').onclick = () => { if (!S.consent.calls) return; show('ring'); };
$('answer').onclick = () => startCall(false);
$('helpBtn').onclick = () => startCall(true);
$('decline').onclick = () => { speak('Theek hai, aap jab chahein baat kar sakte hain.'); record({ ts: Date.now(), status: 'Unanswered (declined, simulated)', level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] }); show('idle'); };
$('end').onclick = () => finish(call && (call.med || call.symptoms.length || call.readings.length || call.helpMsg) ? (call.helpMsg ? 'Help request' : 'Answered') : 'Call ended early', true);
$('typed').onsubmit = e => { e.preventDefault(); const v = $('typedText').value.trim(); $('typedText').value = ''; if (v && call) { clearTimeout(silenceTimer); handle(v); } };
document.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => {
  if (!S.consent.calls) return alert('Tick the calls consent first.');
  record({ ts: Date.now(), status: b.dataset.sim, level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] });
});
$('reset').onclick = () => { try { indexedDB.deleteDatabase('saathi-audio'); } catch (e) { /* ignore */ } S = { consent: { calls: false, share: false }, records: [], alert: null, prefs: S.prefs, sched: S.sched, profile: S.profile }; save(); $('c-calls').checked = $('c-share').checked = $('c-rec').checked = false; syncConsent(); };
updateSupport(); setTimeout(pickVoice, 1500);
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => { pickVoice(); });
setInterval(() => { if (S.alert && !S.alert.claimedBy && !S.alert.resolvedAt) renderDash(); }, 5000);
function setView(v) {
  document.body.dataset.view = v;
  ['elder', 'family', 'history', 'profile'].forEach(k => $('tab-' + k).setAttribute('aria-pressed', k === v));
  if (v === 'family') { renderDash(); applySched(); }
  if (v === 'history') renderHistory();
  if (v === 'profile') renderProfile();
}
['elder', 'family', 'history', 'profile'].forEach(k => { $('tab-' + k).onclick = () => setView(k); });
function applyPrefs() { document.body.dataset.size = S.prefs.size; $('p-size').value = S.prefs.size; $('p-speed').value = S.prefs.slow ? 'slow' : 'normal'; }
$('p-size').onchange = () => { S.prefs.size = $('p-size').value; save(); applyPrefs(); };
$('p-speed').onchange = () => { S.prefs.slow = $('p-speed').value === 'slow'; save(); };
const times = () => [S.sched.main].concat(S.sched.eve.on ? [S.sched.eve.t] : [], S.sched.bed.on ? [S.sched.bed.t] : []).sort();
const t12 = x => { const [h, m] = x.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }); };
function nextCall() {
  const d = new Date(), cur = d.getHours() * 60 + d.getMinutes(), mins = x => +x.slice(0, 2) * 60 + +x.slice(3, 5), t = times();
  const later = t.find(x => mins(x) > cur);
  return later ? 'today at ' + t12(later) : 'tomorrow at ' + t12(t[0]);
}
function slotStatus(t) { // status of today's scheduled check-in at time t
  const d = new Date(), at = ts => { const [h, m] = ts.split(':').map(Number); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime(); };
  const all = times(), i = all.indexOf(t), start = at(t), end = i < all.length - 1 ? at(all[i + 1]) : start + 864e5;
  if (Date.now() < start) return 'Upcoming';
  const recs = S.records.filter(x => x.ts >= start && x.ts < end && x.status !== 'Help request');
  return recs.some(x => x.status === 'Answered') ? 'Completed' : recs.length ? 'Not completed' : 'Due: no call yet';
}
function applySched() {
  $('t-main').value = S.sched.main; $('x-eve').checked = S.sched.eve.on; $('t-eve').value = S.sched.eve.t; $('x-bed').checked = S.sched.bed.on; $('t-bed').value = S.sched.bed.t;
  const sl = times().map(t => ({ t, st: slotStatus(t) }));
  $('slots').innerHTML = sl.map(x => `<li>${t12(x.t)}: ${x.st}</li>`).join('');
  const due = sl.find(x => x.st === 'Due: no call yet');
  const txt = !S.consent.calls ? 'Calls are paused' : due ? `Your ${t12(due.t)} check-in is waiting. Tap Start today's call.` : 'Next call: ' + nextCall();
  $('nextcall').textContent = txt; $('nextline').textContent = txt;
}
function schedChanged() {
  S.sched.main = $('t-main').value || '09:00'; S.sched.eve = { on: $('x-eve').checked, t: $('t-eve').value || '19:00' }; S.sched.bed = { on: $('x-bed').checked, t: $('t-bed').value || '21:30' };
  save(); applySched();
}
['t-main', 'x-eve', 't-eve', 'x-bed', 't-bed'].forEach(id => $(id).onchange = schedChanged);
setInterval(() => { // demo: a scheduled call rings while this page is open and calls are consented
  applySched();
  if (call || !S.consent.calls) return;
  const d = new Date(), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), key = d.toDateString() + ' ' + hm;
  if (times().includes(hm) && !S.sched.fired[key]) { S.sched.fired[key] = 1; save(); setView('elder'); show('ring'); }
}, 15000);
applyPrefs(); applySched(); syncConsent(); show('idle'); setView('elder');
