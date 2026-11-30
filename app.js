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

function seedState() { // first visit only: three days of clearly labelled sample history
  const at = (d, h, m) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x.getTime(); };
  const cv = (t0, rows) => rows.map(([w, t], i) => ({ w, t, ts: t0 + i * 9000 }));
  const rec = o => Object.assign({ reasons: [], helpMsg: undefined, level: 'routine', med: 'taken (self-reported)', symptoms: [], readings: [], awaiting: null, flagged: false, notes: [], convo: [], sample: true }, o);

  const chk = (t0, mood, bp, sg) => { // routine sample call with confirmed readings
    const rows = [['s', 'Namaste Sharma ji! Main hoon Saathi. Aaj aap kaise hain?'], ['u', mood], ['s', 'Achha, maine note kar liya. Aapne dawai li?'], ['u', 'haan le li'], ['s', 'Theek hai, maine note kar liya. Aaj aapne kya check kiya, BP, sugar, ya dono?'], ['u', bp && sg ? 'dono' : bp ? 'BP' : 'sugar']];
    const rd = [];
    if (bp) { rows.push(['s', 'Pehle BP ki reading bataiye, jaise 150 over 95.'], ['u', bp[0] + ' over ' + bp[1]], ['s', 'Maine ' + bp[0] + ' over ' + bp[1] + ' suna. Sahi hai?'], ['u', 'haan sahi hai']); rd.push({ type: 'bp', s: bp[0], d: bp[1] }); }
    if (sg) { rows.push(['s', 'Ab sugar ki reading bataiye, jaise 120.'], ['u', String(sg)], ['s', 'Maine sugar ' + sg + ' mg/dL suna. Sahi hai?'], ['u', 'haan sahi hai']); rd.push({ type: 'sugar', v: sg }); }
    rows.push(['s', 'Kal phir baat karenge. Apna khayal rakhiye.']);
    return rec({ ts: t0, status: 'Answered', symptoms: ['No concern reported'], readings: rd, convo: cv(t0, rows) });
  };
  const a = at(1, 9, 12), b = at(2, 9, 8), c = at(3, 9, 30), d = at(3, 9, 2);
  return { consent: { calls: true, share: true, record: false }, alert: null, records: [
    rec({ ts: a, status: 'Answered', symptoms: ['No concern reported'], readings: [{ type: 'bp', s: 138, d: 86 }], convo: cv(a, [['s', 'Namaste Sharma ji! Main hoon Saathi. Aaj aap kaise hain?'], ['u', 'main theek hoon'], ['s', 'Achha, maine note kar liya. Aapne dawai li?'], ['u', 'haan le li'], ['s', 'Theek hai, maine note kar liya. Aaj BP ya sugar check kiya? Reading bataiye, jaise 150 over 95, ya nahi boliye.'], ['u', '138 over 86'], ['s', 'Maine 138 over 86 suna. Sahi hai?'], ['u', 'haan sahi hai'], ['s', 'Kal phir baat karenge. Apna khayal rakhiye.']]) }),
    rec({ ts: b, status: 'Answered', level: 'attention', symptoms: ['sar dard ho raha hai', 'Details: kal se'], reasons: ['Reported: "sar dard ho raha hai"'], convo: cv(b, [['s', 'Namaste Sharma ji! Main hoon Saathi. Aaj aap kaise hain?'], ['u', 'sar dard ho raha hai'], ['s', 'Theek hai, maine note kar liya. Ye kab se lag raha hai?'], ['u', 'kal se'], ['s', 'Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. Aapne dawai li?'], ['u', 'haan le li']]) }),
    rec({ ts: c, status: 'Unanswered (no response)', level: 'none', med: 'not reported', reasons: ['Check-in not completed (Unanswered (no response))'] }),
    rec({ ts: d, status: 'Answered', symptoms: ['No concern reported'], convo: cv(d, [['s', 'Namaste Sharma ji! Main hoon Saathi. Aaj aap kaise hain?'], ['u', 'badhiya hoon'], ['s', 'Achha, maine note kar liya. Aapne dawai li?'], ['u', 'haan']]) }),
    chk(at(4, 9, 20), 'main theek hoon', [142, 90], 128), chk(at(5, 9, 5), 'badhiya hoon', [136, 84], 118), chk(at(6, 9, 15), 'theek hoon', [148, 92], 141), chk(at(7, 9, 10), 'sab theek hai', [134, 82], 112)] };
}
let S = load(); if (S && !S.records.length && !localStorage.getItem('saathi-noseed') && !S.consent.calls) S = null;
S = S || (localStorage.getItem('saathi-noseed') ? { consent: { calls: false, share: false }, records: [], alert: null } : seedState());
let timerId = null;
let call = null, rec = null, silenceTimer = null, convoRef = null;
S.prefs = S.prefs || { size: 'normal', slow: false };
S.profile = S.profile || { conditions: '', meds: '', allergies: '', doctor: '', doctorPhone: '', limits: { sysHi: 160, diaHi: 100, sysLo: 90, diaLo: 60, sugarHi: 250, sugarLo: 70 } };
Object.assign(S.profile, { contactName: S.profile.contactName || '', contactPhone: S.profile.contactPhone || '', contactRel: S.profile.contactRel || '', allergies: S.profile.allergies || '', allergyMode: S.profile.allergyMode || (S.profile.allergies ? 'list' : 'notprov'), conditions: S.profile.conditions || '', doctor: S.profile.doctor || '', doctorPhone: S.profile.doctorPhone || '' });
if (!Array.isArray(S.profile.medList)) S.profile.medList = (S.profile.meds || '').trim() ? [{ name: S.profile.meds.trim(), dose: '', time: '', freq: 'Daily' }] : [];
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
const spokenSummary = x => `Check-in on ${when(x.ts)}. Medicine: ${/taken|missed/.test(x.med) ? medOf(x).toLowerCase() + ', self-reported' : medOf(x).toLowerCase()}. Symptoms: ${x.symptoms.length ? (x.symptoms.filter(t => t !== 'No concern reported').join('. ') || 'none reported') : 'not collected'}. Confirmed readings: ${x.readings.length ? x.readings.map(fmt).join(', ') : 'none'}. This is what Papa reported, not a medical assessment.`;
document.addEventListener('click', async e => {
  const d = e.target.dataset || {};
  if (d.delaud) { await delAudio(+d.delaud); const r = S.records.find(x => x.audio === +d.delaud); if (r) delete r.audio; save(); const v = document.body.dataset.view; if (v === 'family') renderDash(); if (v === 'history') renderHistory(); }
  if (d.rev) { const r = S.records.find(x => x.ts === +d.ts); if (r) { const rv = { state: d.rev, by: S.actor, ts: Date.now() }; r.review = rv; S.records.forEach(k => { if (k.linkedTo === r.ts && !k.review) k.review = rv; }); save(); const v = document.body.dataset.view; if (v === 'family') renderDash(); if (v === 'history') renderHistory(); } }
  if (d.callpapa) { callHint = +d.callpapa; renderDash(); }
  if (d.addnote) { const t = $('noteText').value.trim(); if (t) { S.notes.unshift({ ts: Date.now(), by: S.actor, text: t }); S.notes = S.notes.slice(0, 50); noteDraft = ''; save(); renderDash(); } }
  if (d.listen) { const x = S.records.find(r => r.ts === +d.listen); if (x && 'speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(spokenSummary(x)); u.lang = 'en-IN'; u.rate = 0.95; speechSynthesis.speak(u); } }
});
const words = t => t.toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter(Boolean);
const UNWELL = /(theek|thik|achha|accha)\s+(nahi|nahin|nai|nhi)|kharab|bimar|beemar|bemaar|unwell|\bsick\b|not\s+(feeling\s+)?(well|good|fine)|pareshan|bechain|ghabra|ठीक\s+नहीं|ठीक\s+नही|खराब|बीमार|परेशान|अच्छा\s+नहीं|घबराहट|बेचैन/i;
const FINE = /\b(theek|thik|achha|accha|badhiya|mast|fine|good|ok|okay|alright)\b|ठीक|अच्छा|बढ़िया|मस्त/i;
const yes = t => /\b(haan|han|haa|yes|yeah|ok|okay|sahi|theek|thik|ji|le li|li hai|liya|le liya)\b/.test(t) || /हाँ|हां|हा |ले ली|ली है|लिया|सही|ठीक|जी/.test(t);
const no = t => /\b(nahi|nahin|nai|nhi|no|nope|bhool)\b/.test(t) || /नहीं|नही|नहि|भूल/.test(t);
const hasAny = (t, list) => list.some(k => t.includes(k));
const hasWord = (t, list) => words(t).some(w => list.includes(w));
const clock = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, m => m.toUpperCase());

// ---------- parsing ----------
function parseReading(t, kind) {
  t = t.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
  const nums = (t.match(/\d{2,3}/g) || []).map(Number);
  if ((kind === 'sugar' || /sugar|शुगर|glucose/i.test(t)) && nums.length) {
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
  const hi = (v, l) => l != null && v > l, lo = (v, l) => l != null && v < l; // an unset limit never flags a reading
  if (r.type === 'bp') return hi(r.s, LIMITS.sysHi) || hi(r.d, LIMITS.diaHi) || lo(r.s, LIMITS.sysLo) || lo(r.d, LIMITS.diaLo);
  return hi(r.v, LIMITS.sugarHi) || lo(r.v, LIMITS.sugarLo);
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
  'Boliye, main sun raha hoon.': 'बोलिए, मैं सुन रहा हूँ।', 'Aap neeche type bhi kar sakte hain.': 'आप नीचे टाइप भी कर सकते हैं।', 'Ghar walon ko bhej doon?': 'घर वालों को भेज दूँ?', 'Haan ya nahi boliye.': 'हाँ या नहीं बोलिए।', 'Theek hai, phir se boliye. Aap kya batana chahte hain?': 'ठीक है, फिर से बोलिए। आप क्या बताना चाहते हैं?',
  'Kya aap kuch aur kehna chahte hain, ya call band kar doon?': 'क्या आप कुछ और कहना चाहते हैं, या कॉल बंद कर दूँ?',
  'Aaj aapne kya check kiya, BP, sugar, ya dono?': 'आज आपने क्या चेक किया, बी पी, शुगर, या दोनों?',
  'BP ki reading bataiye, jaise 150 over 95.': 'बी पी की रीडिंग बताइए, जैसे 150 ओवर 95।', 'Pehle BP ki reading bataiye, jaise 150 over 95.': 'पहले बी पी की रीडिंग बताइए, जैसे 150 ओवर 95।',
  'Sugar ki reading bataiye, jaise 120.': 'शुगर की रीडिंग बताइए, जैसे 120।', 'Ab sugar ki reading bataiye, jaise 120.': 'अब शुगर की रीडिंग बताइए, जैसे 120।',
  'Reading bataiye, ya nahi boliye.': 'रीडिंग बताइए, या नहीं बोलिए।',
  'Aaj BP ya sugar check kiya?': 'आज बी पी या शुगर चेक किया?', 'Reading bataiye, jaise 150 over 95, ya nahi boliye.': 'रीडिंग बताइए, जैसे 150 ओवर 95, या नहीं बोलिए।'
};
function toDeva(p) {
  const m = p.match(/^Maine (.+) suna\.$/);
  if (m) return 'मैंने ' + m[1].replace(/over/g, 'ओवर').replace(/sugar/g, 'शुगर').replace(/mg\/dL/g, 'एम जी') + ' सुना।';
  const q = p.match(/^Maine suna: (.+)$/); if (q) return 'मैंने सुना: ' + q[1];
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
      try { speechSynthesis.speak(u); } catch (e) { go(); return; }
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
  el.textContent = (SR ? 'Your microphone and speech are ready. Hindi works best in Chrome.' : 'Speech recognition is not available in this browser, so you can type every reply.')
    + (VOICE ? ' Saathi\'s voice: ' + VOICE.name + ' (a Hindi voice that comes with this device).' : ' No Hindi voice is installed on this device, so Saathi speaks in an Indian-English voice. Install a Hindi voice for a more natural sound.');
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

async function ask(text) { if (call) { call.lastAsked = text; (call.askedAll = call.askedAll || []).push(text); } stopListening(); await speak(text); listen(); }
function onSilence() {
  if (!call) return;
  if (call.step === 'more' || call.step === 'moretext') return closeCall(); // nothing more to say: close normally, keep what was collected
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
const FILL = new Set(['boliye', 'bolo', 'boliyega', 'sharma', 'ji', 'namaste', 'haan', 'han', 'hello', 'hi', 'ok', 'okay', 'saathi', 'sathi', 'हाँ', 'हां', 'जी', 'बोलिए', 'बोलो', 'शर्मा', 'नमस्ते', 'साथी']);
function helpOk(raw) {
  const t = raw.toLowerCase(); if (hasAny(t, URGENT)) return true;
  const w = words(t).filter(x => !FILL.has(x)); if (w.length < 3) return false;
  const q = (call.askedAll || []).join(' '), asked = new Set(words(q).concat(words(toDeva(q)))); // Saathi's own question coming back through the mic
  return w.filter(x => asked.has(x)).length / w.length < 0.6;
}
const CLOSE = /\b(band|bas|khatam|end|bye|nahi|nahin|nhi|no|nope|nothing|enough)\b|नहीं|नही|बंद|बस|खत्म/;
const MORE_Q = 'Kya aap kuch aur kehna chahte hain, ya call band kar doon?';
function askMore(pre) { call.step = 'more'; return ask((pre || '') + MORE_Q); }
function closeCall() { // speak the goodbye, then save
  if (call.helpSent) { call.level = hasAny(call.helpMsg.toLowerCase(), URGENT) ? 'urgent' : 'attention'; return speak('Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. Ye emergency service nahi hai.').then(() => new Promise(r => setTimeout(r, 600))).then(() => finish('Help request', true)); }
  return finish(call.med || call.symptoms.length || call.readings.length ? 'Answered' : 'Call ended early', false);
}
function handle(raw) {
  if (!call) return;
  clearTimeout(silenceTimer); stopListening(); call.silence = 0;
  const t = raw.toLowerCase();
  if (call.step === 'help' && !helpOk(raw)) { // a greeting, a single word or Saathi's own voice echoing back is not a message
    call.helpIgnored = (call.helpIgnored || 0) + 1; $('said').textContent = '';
    return ask(call.helpIgnored >= 2 ? 'Aap neeche type bhi kar sakte hain. Boliye, main sun raha hoon.' : 'Boliye, main sun raha hoon.');
  }
  addMsg('u', raw);
  if (/doctor|dose|kitni goli|do goli|extra|zyada/.test(t) && call.step !== 'confirm' && call.step !== 'help' && call.step !== 'helpconfirm' && call.step !== 'more' && call.step !== 'moretext') {
    call.notes.push('Elder asked a medicine question');
    return ask('Ye doctor se poochhna theek rahega. Ghar walon ko bata diya jayega. Ab batayiye.');
  }
  call.lastRaw = raw;
  const prompts = { med: 'Aapne dawai li?', feel: 'Tabiyat kaisi hai?', whichcheck: 'Aaj aapne kya check kiya, BP, sugar, ya dono?', reading: 'Reading bataiye, ya nahi boliye.' };
  const ADVICE = 'Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye. ';
  if (call.step === 'helpconfirm') { // read the message back before sending it to the family
    const sendIt = /\b(haan|han|haa|yes|ok|okay|sahi|theek|thik|ji|bhej|bhejo|send)\b/.test(t) || /हाँ|हां|ठीक|सही|भेज/.test(t);
    if (no(t)) { call.helpMsg = null; call.step = 'help'; return ask('Theek hai, phir se boliye. Aap kya batana chahte hain?'); }
    if (!sendIt) return ask('Ghar walon ko bhej doon? Haan ya nahi boliye.');
    const urgent = hasAny(call.helpMsg.toLowerCase(), URGENT);
    call.helpSent = true; call.level = urgent ? 'urgent' : 'attention';
    return askMore((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. ');
  }
  if (call.step === 'more' || call.step === 'moretext') { // never end after one answer: ask if there is more first
    const concern = hasAny(t, URGENT) || UNWELL.test(t) || hasAny(t, ATTN), m = words(t).filter(x => !FILL.has(x));
    if (!concern && CLOSE.test(t)) return closeCall();
    if (!concern && call.step === 'more' && m.length < 2) { call.step = 'moretext'; return ask('Boliye, main sun raha hoon.'); }
    call.extra = (call.extra || 0) + 1; const urgent = hasAny(t, URGENT);
    if (call.helpSent) call.helpMsg += ' | ' + raw;
    else if (concern) { call.symptoms.push(raw); call.notes.push('Added at the end of the call'); } else call.notes.push('Added at the end of the call: "' + raw + '"');
    if (urgent) call.level = 'urgent'; else if (concern && call.level !== 'urgent') call.level = 'attention';
    if (call.helpSent) call.level = hasAny(call.helpMsg.toLowerCase(), URGENT) ? 'urgent' : 'attention';
    if (call.extra >= 2) return speak((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya.').then(closeCall);
    return askMore((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. ');
  }
  if (call.step === 'help') { // free message for the family: ignore echoes and one-word replies, then confirm
    call.helpMsg = raw; call.step = 'helpconfirm';
    return ask(`Maine suna: ${raw}. Ghar walon ko bhej doon?`);
  }
  if (call.step === 'detail') { // free description after "I am not well": accept it, whatever it is
    const urgent = hasAny(t, URGENT);
    call.symptoms.push(raw);
    if (urgent) call.level = 'urgent'; else if (call.level !== 'urgent') call.level = 'attention';
    const next = call.resume; call.resume = null; call.step = next; call.fails = 0;
    return ask((urgent ? ADVICE : '') + 'Theek hai, maine note kar liya. Ghar walon ko bata diya jayega. ' + (next === 'reading' ? readingQ(call.kind) : prompts[next]));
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
  if ((call.step === 'med' || call.step === 'whichcheck' || call.step === 'reading') && hasAny(t, URGENT)) {
    call.symptoms.push(raw); call.level = 'urgent'; call.notes.push('Serious symptom mentioned');
    return ask(ADVICE + (call.step === 'reading' ? readingQ(call.kind) : prompts[call.step]));
  }
  if (call.step === 'med') {
    if (no(t)) call.med = 'missed (self-reported)';
    else if (yes(t)) call.med = 'taken (self-reported)';
    else return fail();
    call.fails = 0; call.step = 'whichcheck';
    return ask('Theek hai, maine note kar liya. Aaj aapne kya check kiya, BP, sugar, ya dono?');
  }
  if (call.step === 'feel') {
    if (hasAny(t, URGENT)) { call.symptoms.push(raw); call.level = 'urgent'; call.notes.push('Serious symptom mentioned'); call.step = 'med'; call.fails = 0; return ask(ADVICE + 'Theek hai, maine note kar liya. Aapne dawai li?'); }
    if (hasAny(t, ATTN)) { call.symptoms.push(raw); if (call.level !== 'urgent') call.level = 'attention'; call.step = 'since'; call.fails = 0; return ask('Theek hai, maine note kar liya. Ye kab se lag raha hai?'); }
    if (FINE.test(t)) { call.symptoms.push('No concern reported'); call.step = 'med'; call.fails = 0; return ask('Achha, maine note kar liya. Aapne dawai li?'); }
    if (!call.clarified) { call.clarified = true; return ask('Thoda aur bataiye, aap kaisa mehsoos kar rahe hain?'); }
    call.symptoms.push(raw); call.notes.push('Answer about how he feels was unclear'); call.step = 'med'; call.fails = 0;
    return ask('Theek hai, maine note kar liya. Aapne dawai li?');
  }
  if (call.step === 'whichcheck') {
    const bp = /\b(bp|b p|pressure|blood pressure)\b/.test(t) || /बीपी|बी पी|प्रेशर/.test(t);
    const sg = /\b(sugar|glucose|shugar)\b/.test(t) || /शुगर|चीनी/.test(t);
    const both = /\b(dono|both|dono(n)?)\b/.test(t) || /दोनों|दोनो/.test(t) || (bp && sg);
    if (both) call.queue = ['bp', 'sugar']; else if (bp) call.queue = ['bp']; else if (sg) call.queue = ['sugar'];
    else if (no(t)) return askMore('Theek hai, maine note kar liya. ');
    else return fail();
    call.fails = 0; call.step = 'reading'; call.kind = call.queue.shift();
    if (!/\d/.test(t)) return ask(readingQ(call.kind, both));
  }
  if (call.step === 'reading') {
    const r = parseReading(t, call.kind);
    if (!r && (no(t))) return nextReading('Theek hai, maine note kar liya. ');
    if (!r) return fail();
    if (r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    call.pending = r; call.step = 'confirm'; call.fails = 0;
    renderDash();
    return ask(`Maine ${fmt(r)} suna. Sahi hai?`);
  }
  if (call.step === 'confirm') {
    const r = parseReading(t, call.kind);
    if (r && r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    if (r) { call.pending = r; return ask(`Maine ${fmt(r)} suna. Sahi hai?`); }
    if (no(t)) return ask('Theek hai, sahi reading phir se bataiye.');
    if (yes(t)) {
      call.readings.push(call.pending); // saved as confirmed only now
      if (outOfRange(call.pending) && call.level === 'routine') call.level = 'attention';
      call.pending = null;
      return nextReading('Theek hai, maine note kar liya. ');
    }
    return fail();
  }
}
const readingQ = (k, both) => k === 'bp' ? (both ? 'Pehle BP ki reading bataiye, jaise 150 over 95.' : 'BP ki reading bataiye, jaise 150 over 95.') : (both ? 'Ab sugar ki reading bataiye, jaise 120.' : 'Sugar ki reading bataiye, jaise 120.');
function nextReading(pre) { // after one reading is confirmed or skipped, ask for the other if he checked both
  if (call.queue && call.queue.length) { call.kind = call.queue.shift(); call.step = 'reading'; call.fails = 0; return ask(pre + readingQ(call.kind, true)); }
  return askMore(pre);
}
async function finish(status, silent) {
  if (!call) return;
  const c = call; call = null; stopListening();
  if (!silent && status === 'Answered') await speak('Kal phir baat karenge. Apna khayal rakhiye.');
  const reasons = status === 'Help request' ? ['Papa asked to tell the family something: "' + (c.helpMsg || '') + '"'] : status !== 'Answered' ? ['Check-in not completed (' + status + ')'] : [];
  if (status === 'Answered') {
    if (/missed/.test(c.med || '')) reasons.push('Medicine reported as missed');
    c.symptoms.filter(x => x !== 'No concern reported' && !/^Details: /.test(x)).forEach(x => reasons.push('Reported: "' + x + '"'));
    c.readings.filter(outOfRange).forEach(q => reasons.push('Reading ' + fmt(q) + ' is outside the set limits'));
    if (c.flagged) reasons.push('Saathi could not understand some answers');
  }
  let ts = Date.now(); while (S.records.some(x => x.ts === ts)) ts++; let audio; const blob = await stopRecording();
  if ((status === 'Answered' || status === 'Help request') && blob && blob.size > 0 && await putAudio(ts, blob)) audio = ts;
  if (c.med === 'missed (self-reported)' && c.level === 'routine') c.level = 'attention';
  if (status === 'Answered' && c.level === 'routine' && (!c.med || !c.symptoms.length || c.notes.some(n => /unclear/.test(n)) || c.flagged)) { c.level = 'unknown'; reasons.push('Some information was missing or unclear'); }
  let linkedTo; if (status === 'Help request') { const par = S.records.find(x => isConcern(x) && x.status === 'Answered' && !x.review && !x.linkedTo && ts - x.ts < 864e5); if (par) { linkedTo = par.ts; reasons.push('Related to the concern reported at ' + when(par.ts)); } }
  record({ ts, audio, linkedTo, reasons, helpMsg: c.helpMsg, status, level: (status === 'Answered' || status === 'Help request') ? c.level : 'none', med: c.med || 'not reported',
    symptoms: c.symptoms, readings: c.readings, awaiting: c.pending, flagged: c.flagged, notes: c.notes, convo: c.convo });
  clearInterval(timerId); convoRef = null;
  if (status === 'Answered' || status === 'Help request') { renderDone(S.records[0]); show('done'); } else show('idle');
}
function record(r) {
  while (S.records.some(x => x.ts === r.ts)) r.ts++;
  S.records.unshift(r); S.records = S.records.slice(0, 200);
  if (r.level === 'urgent') S.alert = { ts: r.ts, claimedBy: null, claimedAt: null, resolvedBy: null, resolvedAt: null, deadline: r.ts + 120000 };
  save(); renderDash();
}

// ---------- dashboard ----------
const ICON = { routine: '✓', attention: '▲', urgent: '!', unknown: '?', none: '○' };
const LABEL = { routine: 'Routine', attention: 'Attention', urgent: 'Urgent', unknown: 'Unknown (not enough information)', none: 'Not completed (not an emergency)' };
const SHORT = { routine: 'Routine', attention: 'Attention', urgent: 'Urgent', unknown: 'Unknown', none: 'Not completed' };
function badge(l) { return `<span class="badge ${l}"><span aria-hidden="true">${ICON[l]}</span>${LABEL[l]}</span>`; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = ts => new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, s => s.toUpperCase());
const dayShort = ts => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const dayOf = ts => new Date(ts).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const isDone = x => x.status === 'Answered' || x.status === 'Help request';
const rstr = q => q.type === 'bp' ? `${q.s}/${q.d} mmHg` : `Sugar ${q.v} mg/dL`;
function kindOf(x) {
  if (x.status === 'Help request' || x.status === 'Answered') return x.status;
  if (/declined/.test(x.status)) return 'Unanswered · Declined';
  if (/no response/.test(x.status)) return 'Unanswered · No response';
  if (/switched/.test(x.status)) return 'Unanswered · Phone switched off';
  if (/Network/.test(x.status)) return 'Unanswered · Network failure';
  return x.status;
}
const iconOf = x => !isDone(x) ? '📵' : x.status === 'Help request' ? '💬' : { routine: '✅', attention: '⚠️', urgent: '🚨', unknown: '❔' }[x.level] || '✅';
const headOf = x => isDone(x) ? kindOf(x) + ' · ' + SHORT[x.level] : kindOf(x);
const isConcern = x => (x.level === 'attention' || x.level === 'urgent') && isDone(x);
function statusOf(x) {
  if (!isConcern(x)) return '';
  if (x.review) return (x.review.state === 'contacted' ? 'Family contacted Papa' : 'Reviewed') + ` (${x.review.by}, ${clock(x.review.ts)})`;
  return x.status === 'Help request' || x.linkedTo ? 'Awaiting family review' : 'Follow-up needed';
}
function lineChart(b, key, col, label) { // one clean single-line chart
  if (!b.length) return '<p class="note">No ' + label + ' readings yet.</p>';
  const W = 340, H = 190, L = 40, R = 14, T = 22, B = 48, pad = 30, pw = W - L - R - 2 * pad, ph = H - T - B;
  const vs = b.map(p => p.q[key]), step = (Math.max(...vs) - Math.min(...vs)) > 60 ? 40 : 20;
  const lo = Math.max(0, Math.floor((Math.min(...vs) - 10) / step) * step), hi = Math.ceil((Math.max(...vs) + 10) / step) * step;
  const x = i => L + pad + (b.length === 1 ? pw / 2 : i * pw / (b.length - 1)), y = v => T + ph - (v - lo) * ph / (hi - lo);
  const tm = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, m => m.toUpperCase());
  let grid = ''; for (let v = lo; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#d6c8ae" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 3}" font-size="10" text-anchor="end" fill="#5b675e">${v}</text>`;
  const every = Math.ceil(b.length / 4);
  const xl = b.map((p, i) => (i % every === 0 || i === b.length - 1) ? `<text x="${x(i)}" y="${H - B + 16}" font-size="10" text-anchor="middle" fill="#2a3a33">${dayShort(p.ts)}</text><text x="${x(i)}" y="${H - B + 28}" font-size="9" text-anchor="middle" fill="#5b675e">${tm(p.ts)}</text>` : '').join('');
  const pts = b.map((p, i) => `${x(i)},${y(p.q[key])}`).join(' ');
  const dots = b.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.q[key])}" r="5" fill="${col}"/>`).join('');
  const vals = b.length <= 8 ? b.map((p, i) => `<text x="${x(i)}" y="${y(p.q[key]) - 10}" font-size="11" font-weight="700" text-anchor="middle" fill="${col}">${p.q[key]}</text>`).join('') : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} readings by date and time" class="chart"><line x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}" stroke="#5b675e"/>${grid}<line x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}" stroke="#5b675e"/>${b.length > 1 ? `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2"/>` : ''}${dots}${vals}${xl}</svg>`;
}
function charts(all, n) {
  const bp = all.filter(p => p.q.type === 'bp').slice(-n), sg = all.filter(p => p.q.type === 'sugar').map(p => ({ ts: p.ts, q: { v: p.q.v } })).slice(-n);
  return '<h4 class="ct">🟢 Upper BP number (systolic), mmHg</h4>' + lineChart(bp, 's', '#1f7a52', 'upper BP')
    + '<h4 class="ct">🟠 Lower BP number (diastolic), mmHg</h4>' + lineChart(bp, 'd', '#b5651d', 'lower BP')
    + '<h4 class="ct">🟣 Blood sugar, mg/dL</h4>' + lineChart(sg, 'v', '#6a4fb3', 'sugar');
}
const legend = '<ul class="legend"><li>🟢 Green dot = upper BP number (systolic), in mmHg</li><li>🟠 Orange dot = lower BP number (diastolic), in mmHg</li><li>🟣 Purple dot = blood sugar, in mg/dL</li><li>Each number is shown above its dot.</li><li>Only readings explicitly confirmed by Sharma ji are included.</li></ul>';
const convoText = x => (x.convo && x.convo.length)
  ? '<div class="convo"><h4>Full conversation, word for word</h4>' + x.convo.map(m => `<p class="${m.w}"><span class="k">${m.w === 's' ? 'Saathi asked' : 'Papa replied'} · ${clock(m.ts)}</span>${esc(m.t)}</p>`).join('') + '<p class="note">Shown exactly as Saathi heard it. It can contain speech-recognition errors.</p></div>'
  : '<p class="note">No conversation recorded.</p>';
const convoBody = x => (x.audio ? `<div class="aud" data-k="${x.audio}"></div>` : '') + convoText(x);
const listenBtn = x => x.status === 'Answered' ? `<button data-listen="${x.ts}">🔊 Listen to summary</button>` : '';
const convoHtml = x => (x.status === 'Answered' ? `<p>${listenBtn(x)}</p>` : '') + convoBody(x);
const medOf = x => /missed/.test(x.med) ? 'Missed' : /taken/.test(x.med) ? 'Taken' : x.status === 'Answered' ? 'Not confirmed in this conversation' : 'Not collected';
const medTag = x => /taken|missed/.test(x.med) ? ' (self-reported)' : '';
const symOf = x => { const real = x.symptoms.filter(s => s !== 'No concern reported' && !/^Details: /.test(s)), det = x.symptoms.filter(s => /^Details: /.test(s)).map(s => s.slice(9)); return !x.symptoms.length ? 'Not collected' : real.length ? real.map(esc).join('; ') + (det.length ? ' (' + det.map(esc).join('; ') + ')' : '') : 'No concern reported'; };
const recDetail = x => `<p><b>Medicine:</b> ${medOf(x)}${medTag(x)}<br><b>Symptoms:</b> ${symOf(x)}<br><b>Confirmed readings:</b> ${x.readings.length ? x.readings.map(q => esc(rstr(q))).join(', ') : 'None'}${x.awaiting ? '<br><b>Unconfirmed:</b> ' + esc(rstr(x.awaiting)) + ' (heard, never confirmed, not counted)' : ''}</p>` + convoHtml(x);
function briefHtml(x) {
  if (x.status === 'Help request') return `<p>Papa sent a message to the family:<br><q>${esc(x.helpMsg || '')}</q></p>`;
  if (x.status === 'Answered') return `<p>💊 Medicine: ${medOf(x)}${medTag(x)}<br>🩺 Symptoms: ${symOf(x)}<br>❤️ BP/Sugar: ${x.readings.length ? 'Confirmed ' + x.readings.map(q => esc(rstr(q))).join(', ') : 'Not reported'}</p>`;
  return '<p class="note">No conversation completed.</p>';
}
function evHtml(x) {
  const st = statusOf(x), open = isConcern(x) && !x.review;
  return `<div class="ev${open ? ' open' : ''}"><div class="k">${dayShort(x.ts)} · ${clock(x.ts)}${x.sample ? ' <span class="tag">Sample</span>' : ''}</div><div class="evh">${iconOf(x)} ${esc(headOf(x))}</div>${briefHtml(x)}${st ? `<p class="st"><b>Status:</b> ${esc(st)}</p>` : ''}${isDone(x) ? `<div class="row wrap">${listenBtn(x)}<details class="vc"><summary>View conversation</summary>${convoBody(x)}</details></div>` : ''}</div>`;
}
function doctorText(range) {
  const p = S.profile, cut = range === 'all' ? 0 : Date.now() - +range * 864e5, rs = S.records.filter(x => x.ts >= cut).sort((a, b) => a.ts - b.ts), at = x => dayOf(x.ts) + ' ' + clock(x.ts);
  const L = ['Saathi health summary (self-reported)', 'Period: ' + (range === 'all' ? 'all recorded check-ins' : 'last ' + range + ' days'), 'Reported by Sharma ji during simulated check-ins. Not a verified medical record or medical assessment.', ''];
  if (p.conditions) L.push('Conditions (entered by family): ' + p.conditions);
  if (p.medList.length) L.push('Regular medicines (entered by family): ' + p.medList.map(m => [m.name, m.dose, m.time, m.freq].filter(Boolean).join(', ')).join('; '));
  L.push('Allergies: ' + (p.allergyMode === 'none' ? 'None known' : p.allergyMode === 'list' && p.allergies.trim() ? p.allergies : 'Not provided'), '');
  const sy = rs.filter(x => x.status === 'Answered' && x.symptoms.some(s => s !== 'No concern reported'));
  L.push('Reported symptoms and concerns:'); sy.forEach(x => L.push('- ' + at(x) + ': ' + x.symptoms.filter(s => s !== 'No concern reported').join('; '))); rs.filter(x => x.status === 'Help request').forEach(x => L.push('- ' + at(x) + ' (help request): ' + (x.helpMsg || ''))); if (!sy.length && !rs.some(x => x.status === 'Help request')) L.push('- None reported');
  L.push('', 'Self-reported medicine updates:'); const md = rs.filter(x => /taken|missed/.test(x.med)); md.forEach(x => L.push('- ' + at(x) + ': ' + medOf(x))); if (!md.length) L.push('- None confirmed');
  L.push('', 'Confirmed readings (not independently verified):'); let rc = 0; rs.forEach(x => x.readings.forEach(q => { rc++; L.push('- ' + at(x) + ': ' + rstr(q)); })); if (!rc) L.push('- None');
  L.push('', 'Unresolved family follow-ups:'); const un = unresolved().filter(x => x.ts >= cut); un.forEach(x => L.push('- ' + at(x) + ': ' + headOf(x))); if (!un.length) L.push('- None');
  return L.join('\n');
}
const histOpen = new Set(['concerns']);
const hsec = (id, title, body) => `<details class="hsec" data-sec="${id}"${histOpen.has(id) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
const FILTERS = [['all', 'All'], ['routine', 'Routine'], ['attention', 'Attention'], ['urgent', 'Urgent'], ['help', 'Help requests'], ['unanswered', 'Unanswered']];
function renderHistory() {
  const box = $('histBody');
  if (!S.consent.share) { box.innerHTML = '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>'; return; }
  if (!S.records.length) { box.innerHTML = '<p class="note">No check-ins yet.</p>'; return; }
  const F = S.filters = S.filters || { range: 'all', level: 'all' };
  const recs = S.records.filter(x => (F.range === 'all' || Date.now() - x.ts < +F.range * 864e5) && (F.level === 'all' || (F.level === 'unanswered' ? !isDone(x) : F.level === 'help' ? x.status === 'Help request' : x.status === 'Answered' && x.level === F.level))).sort((a, b) => b.ts - a.ts);
  const chip = (g, k, l, v) => `<button class="fchip" data-f="${g}" data-v="${k}" aria-pressed="${k === v}">${l}</button>`;
  const filt = '<p class="k">Time period</p><div class="row wrap">' + [['all', 'All'], ['7', '7 days'], ['30', '30 days']].map(([k, l]) => chip('range', k, l, F.range)).join('') + '</div><p class="k">Check-in status</p><div class="row wrap">' + FILTERS.map(([k, l]) => chip('level', k, l, F.level)).join('') + '</div>';
  const cnt = S.records.filter(x => isConcern(x) && !x.review && !x.linkedTo).length;
  let h = '<p class="intro">A timeline of Sharma ji\'s daily check-ins, reported concerns and confirmed health readings.<br>All information is self-reported unless otherwise stated.</p>' + hsec('concerns', '⚠️ Unresolved concerns' + (cnt ? ' (' + cnt + ')' : ''), concernsHtml().replace(/<h3>.*?<\/h3>/, '')) + hsec('filter', '🔎 Filter history', filt);
  if (!recs.length) h += '<p class="note">No check-ins match these filters.</p>';
  else {
    h += hsec('timeline', '🕒 Status over time', '<ol class="tl">' + recs.slice(0, 20).map(x => `<li><span class="k">${dayShort(x.ts)} · ${clock(x.ts)}</span> ${iconOf(x)} <b>${esc(headOf(x))}</b></li>`).join('') + '</ol>');
    const pts = []; recs.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q }))); const unc = recs.filter(x => x.awaiting);
    h += hsec('readings', '❤️ Confirmed readings', (pts.length || unc.length
      ? charts(pts, 14) + legend + '<table class="tbl"><thead><tr><th>Date</th><th>Time</th><th>Reading</th><th>Status</th></tr></thead><tbody>' + pts.concat(unc.map(x => ({ ts: x.ts, q: x.awaiting, u: 1 }))).sort((a, b) => b.ts - a.ts).map(p => `<tr><td>${dayOf(p.ts)}</td><td>${clock(p.ts)}</td><td>${esc(rstr(p.q))}</td><td>${p.u ? 'Unconfirmed' : 'Confirmed'}</td></tr>`).join('') + '</tbody></table><p class="note">Confirmed = Sharma ji agreed with the reading Saathi read back. Unconfirmed readings are never charted or counted. These readings are reported by Sharma ji and are not independently verified.</p>'
      : '<p class="note">No confirmed readings yet. Unconfirmed readings are never shown as confirmed.</p>'));
    const days = {}; recs.forEach(x => (days[dayOf(x.ts)] = days[dayOf(x.ts)] || []).push(x));
    h += hsec('days', '📅 Check-ins by day', Object.keys(days).map((d, i) => `<details class="day"${i === 0 ? ' open' : ''}><summary><b>${d}</b> · ${days[d].length} entr${days[d].length > 1 ? 'ies' : 'y'}</summary>` + days[d].map(x => `<details class="ci"><summary><b>${clock(x.ts)} · ${esc(kindOf(x))}</b>${x.sample ? ' <span class="tag">Sample</span>' : ''}${isDone(x) ? ' · ' + SHORT[x.level] : ''}${briefHtml(x)}${statusOf(x) ? '<span class="st"><b>Status:</b> ' + esc(statusOf(x)) + '</span>' : ''}<span class="k"> Tap to view full conversation</span></summary>${recDetail(x)}</details>`).join('') + '</details>').join(''));
  }
  const R = S.docRange || 'all';
  h += hsec('share', '🩺 Share a health summary', `<p class="note">Create a summary of Sharma ji's reported check-ins for a selected date range. It can include reported symptoms and concerns, self-reported medicine updates, confirmed readings and unresolved family follow-ups.</p><label class="set">Date range <select id="d-range">${[['all', 'All time'], ['7', 'Last 7 days'], ['30', 'Last 30 days']].map(([k, l]) => `<option value="${k}"${k === R ? ' selected' : ''}>${l}</option>`).join('')}</select></label><button id="copyDoc">Copy summary for doctor</button><p class="note">Only share with Sharma ji's consent. This is a self-reported summary, not a verified medical record or medical assessment.</p>`);
  box.innerHTML = h; hydrateAudio();
  box.querySelectorAll('details.hsec').forEach(d => d.addEventListener('toggle', () => { d.open ? histOpen.add(d.dataset.sec) : histOpen.delete(d.dataset.sec); }));
  box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.filters[b.dataset.f] = b.dataset.v; save(); renderHistory(); });
  $('d-range').onchange = () => { S.docRange = $('d-range').value; save(); };
  $('copyDoc').onclick = () => { const t = doctorText($('d-range').value); navigator.clipboard.writeText(t).then(() => { $('copyDoc').textContent = 'Copied'; }, () => prompt('Copy this text:', t)); };
}
const touch = () => { S.profile.updated = Date.now(); S.profile.updatedBy = S.actor; save(); };
function renderProfile() {
  const p = S.profile, Lm = p.limits, sec = (t, body) => `<section class="card2 psec"><h3>${t}</h3>${body}</section>`;
  const fld = (id, label, val, extra) => `<label class="fld">${label}<input id="${id}" value="${esc(val)}" ${extra || ''}></label>`;
  const done = [(p.conditions || '').trim(), p.medList.length, p.allergyMode === 'none' || (p.allergyMode === 'list' && p.allergies.trim()), (p.doctor + p.doctorPhone).trim(), (p.contactName + p.contactPhone).trim(), Object.values(Lm).some(v => v != null)].filter(Boolean).length;
  const lim = (k, l) => `<label class="fld">${l}${Lm[k] == null ? ' <span class="tag">Not set</span>' : ''}<input type="number" id="lim-${k}" value="${Lm[k] == null ? '' : Lm[k]}" placeholder="Not set"></label>`;
  $('profBody').innerHTML = '<p class="intro">A few details to help Saathi make daily check-ins more relevant to Sharma ji.<br>This information is entered by the family with Sharma ji\'s consent. It has not been medically verified and should not be treated as a medical record.</p>'
    + `<p class="note"><b>Profile completeness:</b> ${done} of 6 sections completed. Optional, nothing is mandatory.<br>${p.updated ? 'Last updated ' + when(p.updated) + ' by ' + esc(p.updatedBy || 'Family') : 'Not updated yet'}</p>`
    + sec('🩺 Health conditions', `<p class="note">Any existing health conditions the family has permission to share.</p><textarea id="pf-cond" rows="2" placeholder="Example: Diabetes, hypertension (optional)">${esc(p.conditions)}</textarea>`)
    + sec('💊 Regular medicines', `<p class="note">Add medicine details to help Saathi ask relevant questions. This is conversation context only, not a prescribing system.</p>${p.medList.length ? '<ul class="meds">' + p.medList.map((m, i) => `<li><b>${esc(m.name)}</b> · ${esc(m.dose || 'dose not set')} · ${esc(m.time || 'time not set')} · ${esc(m.freq)} <button data-rmmed="${i}">Remove</button></li>`).join('') + '</ul>' : '<p class="note">No medicines added.</p>'}<div class="lims">${fld('m-name', 'Medicine name', '')}${fld('m-dose', 'Dose', '', 'placeholder="e.g. 5 mg"')}${fld('m-time', 'Time of day', '', 'placeholder="e.g. Morning"')}<label class="fld">Frequency<select id="m-freq"><option>Daily</option><option>Twice a day</option><option>Weekly</option><option>As advised by doctor</option><option>Other</option></select></label></div><button id="addMed">Add medicine</button>`)
    + sec('Allergies', `<p class="note">Known allergies, if any. "None known" and "Not provided" are different answers.</p><select id="pf-amode"><option value="notprov"${p.allergyMode === 'notprov' ? ' selected' : ''}>Not provided</option><option value="none"${p.allergyMode === 'none' ? ' selected' : ''}>None known</option><option value="list"${p.allergyMode === 'list' ? ' selected' : ''}>Known allergies (list below)</option></select>${p.allergyMode === 'list' ? `<textarea id="pf-all" rows="2" placeholder="List allergies">${esc(p.allergies)}</textarea>` : ''}`)
    + sec('👨‍⚕️ Doctor details', fld('pf-doc', "Doctor's name", p.doctor) + fld('pf-ph', "Doctor's phone number", p.doctorPhone, 'inputmode="tel"'))
    + sec('📞 Emergency contact', fld('pf-cn', "Contact person's name", p.contactName) + fld('pf-cr', 'Relationship', p.contactRel, 'placeholder="e.g. Daughter"') + fld('pf-cp', 'Phone number', p.contactPhone, 'inputmode="tel"'))
    + sec('📈 Reading alert limits', `<p class="note">These limits help Saathi flag reported readings for family attention. They are not universal medical thresholds. Use values provided by Sharma ji's doctor. Leave a limit unset if no doctor-provided value is available. The starting numbers are illustrative prototype settings.</p><h4>Blood pressure (mmHg)</h4><div class="lims">${lim('sysHi', 'Systolic: high above')}${lim('sysLo', 'Systolic: low below')}${lim('diaHi', 'Diastolic: high above')}${lim('diaLo', 'Diastolic: low below')}</div><h4>Blood sugar (mg/dL)</h4><div class="lims">${lim('sugarHi', 'High above')}${lim('sugarLo', 'Low below')}</div><button id="clearLim">Clear all limits</button><p class="note">"Not set" means Saathi does not flag readings against that limit. It is never read as a normal reading. These alerts do not diagnose a condition or decide whether something is an emergency. Consult a healthcare professional before changing limits.</p>`)
    + sec('🗣️ Language', `<label class="fld">Preferred language<select id="pf-lang"><option selected>Hindi / Hinglish</option><option disabled>Punjabi (planned, not in this prototype)</option><option disabled>Bengali (planned, not in this prototype)</option><option disabled>Marathi (planned, not in this prototype)</option><option disabled>Tamil (planned, not in this prototype)</option><option disabled>Telugu (planned, not in this prototype)</option></select></label><p class="note">This prototype was built and tested for Hindi and Hinglish. Family dashboard language: English.</p>`);
  const map = { 'pf-cond': 'conditions', 'pf-all': 'allergies', 'pf-doc': 'doctor', 'pf-ph': 'doctorPhone', 'pf-cn': 'contactName', 'pf-cr': 'contactRel', 'pf-cp': 'contactPhone' };
  Object.keys(map).forEach(id => { const el = $(id); if (el) el.onchange = () => { S.profile[map[id]] = el.value; touch(); renderProfile(); }; });
  $('pf-amode').onchange = () => { S.profile.allergyMode = $('pf-amode').value; touch(); renderProfile(); };
  $('addMed').onclick = () => { const n = $('m-name').value.trim(); if (!n) return $('m-name').focus(); S.profile.medList.push({ name: n, dose: $('m-dose').value.trim(), time: $('m-time').value.trim(), freq: $('m-freq').value }); touch(); renderProfile(); };
  document.querySelectorAll('[data-rmmed]').forEach(b => b.onclick = () => { S.profile.medList.splice(+b.dataset.rmmed, 1); touch(); renderProfile(); });
  Object.keys(Lm).forEach(k => { $('lim-' + k).onchange = () => { const raw = $('lim-' + k).value, v = raw === '' ? null : +raw; if (v === null || (v > 0 && v < 1000)) { S.profile.limits[k] = v; Object.assign(LIMITS, S.profile.limits); touch(); renderProfile(); } }; });
  $('clearLim').onclick = () => { Object.keys(Lm).forEach(k => { S.profile.limits[k] = null; }); Object.assign(LIMITS, S.profile.limits); touch(); renderProfile(); };
}
function renderDone(r) {
  const help = r.status === 'Help request', shared = help ? 'Your message was sent' : S.consent.share ? 'Shared with family' : 'Not shared (sharing is off)';
  let d = r.level === 'urgent' ? '<div class="alertbox"><b>Please get medical help now. Call 112 if you need to.</b><br>Your family has been told.</div>' : '';
  d += `<div class="bigicon" aria-hidden="true">${help ? '💌' : '✅'}</div><div class="k">${help ? 'Your message' : "Today's check-in"}</div><div class="big">${help ? 'Message sent' : 'Completed'}</div>`;
  d += `<p class="lead">${help ? 'Aapka sandesh ghar walon ko bhej diya gaya.' : 'Shabash, Sharma ji! Aapki aaj ki baat-cheet poori ho gayi.'}</p><dl>`;
  d += help ? `<dt>You said</dt><dd>${esc(r.helpMsg || '')}</dd>` : `<dt>💊 Medicine</dt><dd>${medOf(r)}</dd><dt>❤️ Health reading</dt><dd>${r.readings.length ? 'Confirmed' : 'None given'}</dd>`;
  d += `<dt>👪 Family update</dt><dd>${shared}</dd></dl><p class="note">Your responses are self-reported.${help ? ' This is not an emergency service. For urgent help, call 112.' : ''}</p><button id="doneBtn" class="pill">🏠 Back to home</button>`;
  $('donebody').innerHTML = d; $('doneBtn').onclick = () => show('idle');
}
function followUp(r) {
  if (r.level === 'urgent') return 'Check on Papa now. If you cannot reach him, ask a neighbour to go, or call 112.';
  if (r.status === 'Help request') return 'Please call Papa as soon as possible to check how he is feeling and understand what support he needs.';
  if (r.level === 'unknown') return 'Consider calling Papa. Saathi did not collect enough information today.';
  if (r.level === 'attention') return 'Call Papa today and ask how he is feeling. Consider telling his doctor if you are worried.';
  if (r.status !== 'Answered') return 'Try calling Papa. A missed check-in is not an emergency by itself.';
  return 'No follow-up suggested.';
}
function summaryText(x) {
  if (x.status === 'Help request') return 'Papa left a message for the family: "' + (x.helpMsg || '') + '"';
  if (x.status !== 'Answered') return 'The check-in was not completed, so nothing was collected.';
  const real = x.symptoms.filter(q => q !== 'No concern reported' && !/^Details: /.test(q)), det = x.symptoms.filter(q => /^Details: /.test(q)).map(q => q.slice(9));
  const p = [real.length ? `Papa said: "${real.join('; ')}"${det.length ? ' (' + det.join('; ') + ')' : ''}.` : x.symptoms.length ? 'Papa reported no concerns.' : 'How he feels was not collected.'];
  p.push(/taken/.test(x.med) ? 'He says he took his medicine.' : /missed/.test(x.med) ? 'He says he did not take his medicine.' : 'Medicine: not confirmed in this conversation.');
  p.push(x.readings.length ? 'Confirmed reading: ' + x.readings.map(fmt).join(', ') + '.' : 'No readings confirmed.');
  return p.join(' ');
}
let noteDraft = '', callHint = 0;
S.notes = S.notes || []; S.actor = S.actor || 'Priya';
const unresolved = () => S.records.filter(x => isConcern(x) && !x.review && !x.linkedTo);
const keepNote = '<p class="note small">Stays open until the family reviews it, even if a later call goes well.</p>';
const revButtons = ts => `<div class="row wrap"><button class="bg" data-rev="reviewed" data-ts="${ts}">✔ Mark as reviewed</button><button class="bb" data-rev="contacted" data-ts="${ts}">☎ Mark as contacted</button></div>`;
function concernsHtml() { // History: one dropdown per concern, dated
  const open = unresolved(), rev = S.records.filter(x => x.review && !x.linkedTo).slice(0, 3);
  let h = open.length ? keepNote : '<p class="note">No unresolved concerns.</p>';
  h += open.map(x => `<details class="cd"><summary>${when(x.ts)} · ${esc(headOf(x))}${x.sample ? ' (sample)' : ''}</summary><p>${esc((x.reasons || []).join(' · ') || summaryText(x))}</p>${revButtons(x.ts)}</details>`).join('');
  return h + rev.map(x => `<p class="note">${when(x.ts)} concern marked ${x.review.state} by ${esc(x.review.by)} at ${clock(x.review.ts)}.</p>`).join('');
}
const hasHelp = x => x.status === 'Help request' || S.records.some(k => k.linkedTo === x.ts && !k.review);
function concernInfo(x) {
  const kids = S.records.filter(k => k.linkedTo === x.ts && !k.review), help = x.status === 'Help request' ? x : kids[0] || null;
  const sym = x.symptoms.filter(s => s !== 'No concern reported' && !/^Details: /.test(s))[0], why = [];
  if (help) why.push('Papa used the help button and asked the family to be informed.');
  if (sym && x.status === 'Answered') why.push(`Papa reported "${sym}" at ${clock(x.ts)}.`);
  if (/missed/.test(x.med)) why.push('He said he did not take his medicine.');
  if (x.readings.some(outOfRange)) why.push('A confirmed reading was outside the set limits.');
  if (x.flagged) why.push('Saathi could not understand some answers.');
  if (x.level === 'urgent') why.push('Papa mentioned a serious symptom. Saathi told him to see a doctor and call 112.');
  if (!why.length) why.push((x.reasons || []).join(' · ') || 'Something was reported that needs a look.');
  return { help, sym, why: why.join(' ') };
}
const callBtns = (x, extra) => `<div class="row wrap"><button class="bd" data-callpapa="${x.ts}">📞 Call Papa</button><button class="bg" data-rev="reviewed" data-ts="${x.ts}">✔ Mark as reviewed</button><button class="bb" data-rev="contacted" data-ts="${x.ts}">☎ Mark as contacted</button></div>${callHint === x.ts ? '<p class="note">Saathi does not place real calls in this prototype. Please call Papa from your own phone.</p>' : ''}`;
function helpCard(x) { // red, first thing the family sees
  const { help, sym, why } = concernInfo(x);
  const rec = help.audio ? `<div class="aud" data-k="${help.audio}"></div>` : '<p class="note">🎙️ No voice recording for this message. Papa has not turned on voice recording.</p>';
  return `<div class="attn urgent redmsg"><h3>🚨 Papa left a message for the family</h3><p class="k">${when(help.ts)} · Help request · Simulated call</p><q>${esc(help.helpMsg || '')}</q>${rec}${sym && x !== help ? `<p class="note">Related concern: reported "${esc(sym)}" at ${when(x.ts)}.</p>` : ''}<details class="cd"><summary>Why this needs attention and suggested next step</summary><p>${esc(why)}</p><p><b>Suggested next step:</b> ${esc(followUp(help))}</p></details>${callBtns(x)}<p class="note small">Saathi shares self-reported information and does not provide medical assessment or emergency services. If you believe Papa may be in immediate danger, contact local emergency services.</p></div>`;
}
function concernDetails(x) {
  const { sym, why } = concernInfo(x);
  return `<details class="cd${x.level === 'urgent' ? ' urg' : ''}"><summary>${when(x.ts)} · ${esc(headOf(x))}${x.sample ? ' (sample)' : ''}</summary>${sym ? `<p>Papa said:<br><q>${esc(sym)}</q></p>` : ''}<h4>Why this needs attention</h4><p>${esc(why)}</p><h4>Suggested next step</h4><p>${esc(followUp(x))}</p>${callBtns(x)}</details>`;
}
function notesHtml() {
  return `<h4>📝 Family notes</h4><label class="set">Writing as <select id="actor"><option>Priya</option><option>Rohit</option></select></label><textarea id="noteText" rows="2" placeholder="e.g. I spoke to Papa at 2 PM. He says he is feeling better."></textarea><p><button data-addnote="1">Add note</button></p>${S.notes.slice(0, 5).map(n => `<p class="note"><b>${esc(n.by)}</b> · ${when(n.ts)}<br>${esc(n.text)}</p>`).join('')}`;
}
function wireNotes() {
  const a = $('actor'), t = $('noteText'); if (!a || !t) return;
  a.value = S.actor; a.onchange = () => { S.actor = a.value; save(); };
  t.value = noteDraft; t.oninput = () => { noteDraft = t.value; };
}
function renderActivity() {
  const sharing = S.consent.share, list = S.records.filter(x => sharing || x.status === 'Help request');
  const open = list.filter(x => isConcern(x) && !x.review && !x.linkedTo), openIds = new Set(open.map(x => x.ts));
  const ordered = open.concat(list.filter(x => !openIds.has(x.ts))).slice(0, 8);
  $('history').innerHTML = (sharing ? '' : '<p class="note">Sharing is off, so only help messages appear here.</p>') + (ordered.map(evHtml).join('') || '<p class="note">No activity yet.</p>');
  hydrateAudio();
}
function renderDash() {
  const hr = new Date().getHours();
  $('h-fam').textContent = `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, Priya`;
  renderActivity();
  const r = S.records[0], box = $('dash');
  if (!r) { box.innerHTML = '<div class="status none"><p class="note">No check-in yet. Switch to Elder view and start today\'s call.</p></div>'; return; }
  if (!S.consent.share && r.level !== 'urgent') { // a help message is shared on purpose; nothing else is
    const hm = S.records.find(x => x.status === 'Help request' && !x.review);
    box.innerHTML = (hm ? `<div class="attn urgent redmsg"><h3>🚨 Papa left a message for the family</h3><p class="k">${when(hm.ts)} · Help request</p><q>${esc(hm.helpMsg || '')}</q><p class="note">He used the help button, so this message was shared. His other check-in details are not shared.</p>${callBtns(hm)}</div>` : '') + '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>';
    return;
  }
  const last = S.records.find(x => x.status === 'Answered'), open = unresolved(), ok = r.status === 'Answered', today = new Date(r.ts).toDateString() === new Date().toDateString();
  let h = '';
  if (S.alert && !S.alert.resolvedAt) h += alertHtml();
  const hc = open.filter(hasHelp), oc = open.filter(x => !hasHelp(x));
  h += hc.map(helpCard).join('') + (S.records.some(x => x.sample) ? '<p class="sampleNote">Some entries are sample data (marked Sample). Start a call in the Elder View to add your own, or use Reset all data under Demo controls to clear them.</p>' : '');
  if (oc.length) h += '<h3>⚠️ Unresolved concerns</h3>' + keepNote + oc.map(concernDetails).join('');
  if (!open.length) h += !ok && r.status !== 'Help request' ? `<div class="status none"><b>No open concerns.</b> The latest check-in was not completed. Saathi cannot tell whether Sharma ji is safe from an unanswered call, so consider calling.</div>` : '<div class="status routine">✅ <b>No open concerns.</b> Everything reported so far has been reviewed or was routine.</div>';
  h += `<h3>📋 Latest check-in</h3><div class="card2 latest"><div>💊 Medicine: <b>${last ? medOf(last) + medTag(last) : 'Not collected'}</b></div><div>🕐 Last spoke: <b>${last ? when(last.ts) : 'No completed check-in yet'}</b></div></div>`;
  const title = r.status === 'Help request' ? (r.review ? 'Message from Papa' : 'Help request') : ok ? 'Completed' : kindOf(r).replace('Unanswered · ', '');
  h += `<h3>📞 ${today ? "Today's check-in" : 'Most recent call'}</h3><div class="status ${r.level}"><div class="big">${esc(title)}</div><div class="note">${clock(r.ts)} · Simulated call${today ? '' : ' · ' + dayShort(r.ts)}${r.status === 'Help request' ? ' · Help request' : ''}</div><p>${badge(r.level)}</p>`;
  h += ok ? '<p>Papa answered the check-in. This reflects what he reported during the conversation, not an independent health assessment.</p>' + (r.flagged ? '<p>Saathi could not understand some answers. Please call him.</p>' : '')
    : r.status === 'Help request' ? `<p>Papa used the help button to send a message to the family.${r.review ? '' : ' His message is shown at the top of this page.'}</p>${r.review ? `<p><b>Message from Papa:</b><br><q>${esc(r.helpMsg || '')}</q></p>` : ''}<p class="note">This is a family notification, not an emergency call or medical assessment.</p>` : '<p>The check-in was not completed. This is not automatically an emergency, and an unanswered call cannot tell Saathi whether Sharma ji is safe.</p>';
  h += (ok ? '<p><b>Summary:</b> ' + esc(summaryText(r)) + '</p>' : '') + '</div>';
  const med = medOf(r), none = !/taken|missed/.test(r.med);
  h += `<h3>Today's update 📊</h3><div class="grid3">
    <div class="card2"><div class="k">Medicine 💊</div><div class="metric">${med}</div>${none ? '' : '<span class="tag">Self-reported</span>'}</div>
    <div class="card2"><div class="k">Symptoms 🩺</div><div class="metric">${symOf(r)}</div>${r.symptoms.length ? '<span class="tag">Reported by Papa</span>' : ''}</div>
    <div class="card2"><div class="k">Confirmed readings ❤️</div><div class="metric">${r.readings.length ? r.readings.map(x => esc(rstr(x))).join(', ') : 'No readings yet'}</div>${r.readings.length ? '' : '<p class="note">No BP or sugar readings have been confirmed.</p>'}</div>
    ${(call && call.pending) ? `<div class="card2"><div class="k">Awaiting confirmation ⏳</div><div class="metric">${esc(rstr(call.pending))}</div></div>` : ''}</div>`;
  if (ok) h += `<details class="card2"><summary>Call summary and conversation</summary>${r.notes.length ? '<ul>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : ''}${convoHtml(r)}</details>`;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const start = d0.getTime() - 6 * 864e5;
  const wk = S.records.filter(x => x.ts >= start && x.status !== 'Help request'), comp = wk.filter(x => x.status === 'Answered'), dec = wk.filter(x => /declined/.test(x.status));
  const days = new Set(comp.map(x => new Date(x.ts).toDateString())).size, helps = S.records.filter(x => x.ts >= start && x.status === 'Help request').length;
  h += `<h3>📆 This week</h3><div class="card2"><div class="k">${dayShort(start)} – ${dayShort(Date.now())}</div><div class="metric">${days} of 7 days with a completed check-in</div><p class="note">${wk.length} total attempt${wk.length === 1 ? '' : 's'}: ${comp.length} completed · ${dec.length} declined · ${wk.length - comp.length - dec.length} unanswered${helps ? ' · ' + helps + ' help request' + (helps > 1 ? 's' : '') + ' (counted separately)' : ''}</p><p class="note">Multiple attempts on the same day count as one completed day.</p><p class="note">Last completed check-in: ${last ? when(last.ts) : 'None yet'}</p></div>`;
  const pts = []; S.records.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q })));
  if (pts.length) h += '<h3>❤️ Reading history</h3><div class="card2">' + charts(pts, 8) + legend + '<ul>' + pts.slice(-6).reverse().map(p => `<li>${when(p.ts)}: ${esc(rstr(p.q))}</li>`).join('') + '</ul></div>';
  const unrev = S.records.filter(x => x.status === 'Help request' && !x.review).length;
  h += `<h3>👪 Family coordination</h3><div class="card2"><div class="chips"><span class="chip"><b>Priya</b> · Daughter</span><span class="chip"><b>Rohit</b> · Son</span></div>${open.length ? `<p class="metric">Family follow-up needed</p><p class="note">${unrev ? "Papa's help request is awaiting review." : open.length + ' concern' + (open.length > 1 ? 's are' : ' is') + ' awaiting review.'}</p>` : S.alert && !S.alert.resolvedAt ? '<p class="metric">Family follow-up needed</p><p class="note">An urgent alert is open. See the top of this page.</p>' : '<p class="note">No open concerns right now.</p>'}${S.alert && S.alert.resolvedAt ? alertHtml() : ''}${notesHtml()}</div>`;
  box.innerHTML = h; hydrateAudio(); wireNotes();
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
  S.consent.calls = $('c-calls').checked; if (S.consent.calls) $('startMsg').classList.add('hidden'); S.consent.share = $('c-share').checked; S.consent.record = $('c-rec').checked; save(); if ($('nextcall')) applySched();
  renderDash();
}
$('c-calls').checked = S.consent.calls; $('c-share').checked = S.consent.share; $('c-rec').checked = !!S.consent.record;
$('c-calls').onchange = $('c-share').onchange = $('c-rec').onchange = syncConsent;
$('start').onclick = () => {
  if (!S.consent.calls) { $('startMsg').textContent = 'Please tick "Daily calls are on" below first, then tap Start again.'; $('startMsg').classList.remove('hidden'); $('consent').classList.add('flash'); $('c-calls').focus(); setTimeout(() => $('consent').classList.remove('flash'), 2500); return; }
  $('startMsg').classList.add('hidden'); show('ring');
};
$('answer').onclick = () => startCall(false);
$('helpBtn').onclick = () => startCall(true);
$('decline').onclick = () => { speak('Theek hai, aap jab chahein baat kar sakte hain.'); record({ ts: Date.now(), status: 'Unanswered (declined, simulated)', level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] }); show('idle'); };
$('end').onclick = () => finish(call && (call.med || call.symptoms.length || call.readings.length || call.helpSent) ? (call.helpSent ? 'Help request' : 'Answered') : 'Call ended early', true);
$('typed').onsubmit = e => { e.preventDefault(); const v = $('typedText').value.trim(); $('typedText').value = ''; if (v && call) { clearTimeout(silenceTimer); handle(v); } };
document.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => {
  if (!S.consent.calls) return alert('Tick the calls consent first.');
  record({ ts: Date.now(), status: b.dataset.sim, level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] });
});
$('loadSample').onclick = () => { try { const keep = S.prefs; S = seedState(); S.prefs = keep; save(); localStorage.removeItem('saathi-noseed'); } catch (e) { /* ignore */ } location.reload(); }; // replaces current entries with the labelled sample history
$('reset').onclick = async () => { try { await new Promise(r => { const q = indexedDB.deleteDatabase('saathi-audio'); q.onsuccess = q.onerror = q.onblocked = () => r(); setTimeout(r, 800); }); localStorage.removeItem(KEY); localStorage.setItem('saathi-noseed', '1'); } catch (e) { /* ignore */ } location.reload(); }; // wipes check-ins, recordings, notes, profile and settings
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
const t12 = x => { const [h, m] = x.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, m => m.toUpperCase()); };
function nextCall() {
  const d = new Date(), cur = d.getHours() * 60 + d.getMinutes(), mins = x => +x.slice(0, 2) * 60 + +x.slice(3, 5), t = times();
  const later = t.find(x => mins(x) > cur);
  return later ? 'Today, ' + t12(later) : 'Tomorrow, ' + t12(t[0]);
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
  const due = sl.find(x => x.st === 'Due: no call yet');
  const txt = !S.consent.calls ? 'Calls are paused' : due ? `Your ${t12(due.t)} check-in is waiting. Tap Start today's call.` : nextCall();
  $('nextcall').textContent = due || !S.consent.calls ? txt : 'Next scheduled call: ' + txt; $('nextline').textContent = (due || !S.consent.calls ? '' : '📅 Scheduled call: ') + txt;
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
