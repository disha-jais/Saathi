// Words on the elder's screens, in the language she chose at setup.
// [Hinglish (Roman script), Hindi (Devanagari)]. Family screens stay in English.
// {name} style placeholders are filled by t(key, {name: ...}).
const T = {
  hello: ['Namaste {first} ji 🙏', 'नमस्ते {first} जी 🙏'],
  daily: ['Saathi har din {time} aapko call karega.', 'साथी हर दिन {time} आपको कॉल करेगा।'],
  waiting: ['Saathi aaj {time} call karega.', 'साथी आज {time} कॉल करेगा।'],
  retrying: ['Saathi {time} phir call karega.', 'साथी {time} फिर कॉल करेगा।'],
  missed: ['Aaj Saathi aapse baat nahi kar paaya. Aap khud call shuru kar sakte hain.', 'आज साथी आपसे बात नहीं कर पाया। आप ख़ुद कॉल शुरू कर सकते हैं।'],
  callsOff: ['Roz ki call band hai. Neeche se kabhi bhi chalu kar sakte hain.', 'रोज़ की कॉल बंद है। नीचे से कभी भी चालू कर सकते हैं।'],
  startCall: ["📞 Aaj ki baat shuru karein", '📞 आज की बात शुरू करें'],
  talkAgain: ['📞 Phir se baat karein', '📞 फिर से बात करें'],
  doneToday: ['✅ <b>Aaj ki baat ho gayi</b> ({time}). Shabash!', '✅ <b>आज की बात हो गई</b> ({time})। शाबाश!'],
  okToday: ['👍 <b>Aapne bataya ki aaj sab theek hai</b> ({time}).', '👍 <b>आपने बताया कि आज सब ठीक है</b> ({time})।'],
  unfinished: ['⏳ <b>Aaj ki baat poori nahi hui.</b> Jab chahein phir shuru karein.', '⏳ <b>आज की बात पूरी नहीं हुई।</b> जब चाहें फिर शुरू करें।'],
  imOk: ["👍 Aaj sab theek hai", '👍 आज सब ठीक है'],
  imOkHint: ['Aaj baat karne ka mann nahi? Bas yeh dabaiye, parivaar ko pata chal jayega.', 'आज बात करने का मन नहीं? बस यह दबाइए, परिवार को पता चल जाएगा।'],
  imOkSent: ['Shabash! Parivaar ko bata diya ki aaj sab theek hai.', 'शाबाश! परिवार को बता दिया कि आज सब ठीक है।'],
  helpTitle: ['💬 Ghar walon ko kuch batana hai?', '💬 घर वालों को कुछ बताना है?'],
  helpBtn: ['🗣️ Saathi se boliye', '🗣️ साथी से बोलिए'],
  remTitle: ['💊 Dawai ki yaad', '💊 दवाई की याद'],
  remPlaceholder: ['Jaise: BP ki goli', 'जैसे: बीपी की गोली'],
  remAdd: ['Jodein', 'जोड़ें'],
  remHint: ['Saathi in samay par yaad dilayega. Dawai lene ke baad "Le li" dabaiye.', 'साथी इन समय पर याद दिलाएगा। दवाई लेने के बाद "ले ली" दबाइए।'],
  remEmpty: ['Abhi koi yaad nahi.', 'अभी कोई याद नहीं।'],
  remNeedName: ['Dawai ka naam likhiye, jaise BP ki goli', 'दवाई का नाम लिखिए, जैसे बीपी की गोली'],
  remAdded: ['{time} ki yaad jod di', '{time} की याद जोड़ दी'],
  remRemove: ['Yeh yaad hata dein?', 'यह याद हटा दें?'],
  dose_due: ['⏰ Abhi leni hai', '⏰ अभी लेनी है'],
  dose_snoozed: ['⏰ Thodi der mein', '⏰ थोड़ी देर में'],
  dose_taken: ['✔ Le li', '✔ ले ली'],
  dose_missed: ['Pata nahi chala', 'पता नहीं चला'],
  sosTitle: ['🆘 Zaroorat ho to', '🆘 ज़रूरत हो तो'],
  sosHint: ['Inhe ek baar dabakar call karein.', 'इन्हें एक बार दबाकर कॉल करें।'],
  sosEmpty: ['Parivaar yahan padosi ya rishtedaar ka number jod sakta hai.', 'परिवार यहाँ पड़ोसी या रिश्तेदार का नंबर जोड़ सकता है।'],
  sos112: ['📞 112 Emergency', '📞 112 आपातकाल'],
  linkTitle: ['Parivaar ko jodein', 'परिवार को जोड़ें'],
  linkText: ['Yeh code apne ghar walon ko bataiye. Woh ise apne Saathi app mein likhenge.', 'यह कोड अपने घर वालों को बताइए। वे इसे अपने साथी ऐप में लिखेंगे।'],
  linked: ['✅ {name} jud gaye', '✅ {name} जुड़ गए'],
  noneLinked: ['Abhi koi nahi juda.', 'अभी कोई नहीं जुड़ा।'],
  justLinked: ['{name} jud gaye 🎉', '{name} जुड़ गए 🎉'],
  choices: ['Aapki pasand', 'आपकी पसंद'],
  c_calls: ['Roz ki call', 'रोज़ की कॉल'],
  c_share: ['Parivaar ko batana', 'परिवार को बताना'],
  c_record: ['Meri awaaz record karna', 'मेरी आवाज़ रिकॉर्ड करना'],
  note112: ['Saathi emergency seva nahi hai. Turant madad ke liye 112 par call karein.', 'साथी आपातकालीन सेवा नहीं है। तुरंत मदद के लिए 112 पर कॉल करें।'],
  switchRole: ['Role badlein', 'भूमिका बदलें'],
  textSize: ['Akshar ka size', 'अक्षर का आकार'],
  // ring
  ringTitle: ['Saathi call kar raha hai…', 'साथी कॉल कर रहा है…'],
  ringLead: ['Aapki roz ki baat', 'आपकी रोज़ की बात'],
  ringTry: ['Koshish {n} / {of}', 'कोशिश {n} / {of}'],
  decline: ['✕ Abhi nahi', '✕ अभी नहीं'],
  declineSub: ['Baad mein', 'बाद में'],
  answer: ['✆ Uthaiye', '✆ उठाइए'],
  // reminder
  remTime: ['Dawai ka samay', 'दवाई का समय'],
  remSnooze: ['⏰ 10 min baad', '⏰ 10 मिनट बाद'],
  remSnoozeSub: ['Thodi der mein yaad dilayein', 'थोड़ी देर में याद दिलाएँ'],
  remTaken: ['✔ Le li', '✔ ले ली'],
  remTakenSub: ['Maine le li', 'मैंने ले ली'],
  remTakenToast: ['Shabash! 👍', 'शाबाश! 👍'],
  remSnoozeToast: ['Saathi 10 minute mein phir yaad dilayega.', 'साथी 10 मिनट में फिर याद दिलाएगा।'],
  // call
  asked: ['Saathi ne poocha', 'साथी ने पूछा'],
  youSaid: ['Aapne kaha', 'आपने कहा'],
  micOff: ['Sunna band hai', 'सुनना बंद है'],
  micSpeaking: ['Saathi bol raha hai…', 'साथी बोल रहा है…'],
  micListening: ['Sun raha hoon… boliye', 'सुन रहा हूँ… बोलिए'],
  micRecording: ['Sun raha hoon… 🔴 aapki awaaz parivaar ke liye record ho rahi hai', 'सुन रहा हूँ… 🔴 आपकी आवाज़ परिवार के लिए रिकॉर्ड हो रही है'],
  micTapOrType: ['Bolne ke liye button dabaiye, ya neeche likhiye', 'बोलने के लिए बटन दबाइए, या नीचे लिखिए'],
  micTypeBelow: ['Neeche likhiye', 'नीचे लिखिए'],
  micBlocked: ['Mic band hai. Neeche likhiye.', 'माइक बंद है। नीचे लिखिए।'],
  micNoNet: ['Sunne ke liye internet chahiye. Neeche likhiye.', 'सुनने के लिए इंटरनेट चाहिए। नीचे लिखिए।'],
  speakBtn: ['🎤 Boliye', '🎤 बोलिए'],
  typePlaceholder: ['Ya yahan likhiye', 'या यहाँ लिखिए'],
  send: ['Bhejein', 'भेजें'],
  endCall: ['📵 Call khatam karein', '📵 कॉल ख़त्म करें'],
  // after the call
  dCallEnded: ['Call khatam', 'कॉल ख़त्म'],
  dCompleted: ['Ho gaya', 'हो गया'],
  dSent: ['Sandesh bhej diya', 'संदेश भेज दिया'],
  dNotSent: ['Sandesh nahi bheja', 'संदेश नहीं भेजा'],
  dSentText: ['Aapka sandesh ghar walon ko bhej diya gaya.', 'आपका संदेश घर वालों को भेज दिया गया।'],
  dNotSentText: ['Kuch nahi bheja gaya. Kabhi bhi phir koshish karein.', 'कुछ नहीं भेजा गया। कभी भी फिर कोशिश करें।'],
  dVoiceSent: [' 🎙️ Aapki awaaz bhi bhej di gayi.', ' 🎙️ आपकी आवाज़ भी भेज दी गई।'],
  dNoVoice: ['Aapki awaaz nahi aayi. Kabhi bhi phir call shuru karein.', 'आपकी आवाज़ नहीं आई। कभी भी फिर कॉल शुरू करें।'],
  dEarly: ['Jo aapne bataya, wo save ho gaya.', 'जो आपने बताया, वह सेव हो गया।'],
  dDone: ['Shabash, {first} ji! Aaj ki baat-cheet poori ho gayi.', 'शाबाश, {first} जी! आज की बातचीत पूरी हो गई।'],
  dMed: ['💊 Dawai', '💊 दवाई'],
  dReadings: ['❤️ Jaanch', '❤️ जाँच'],
  dFamily: ['👪 Parivaar', '👪 परिवार'],
  dShared: ['Parivaar ko bhej diya', 'परिवार को भेज दिया'],
  dNotShared: ['Nahi bheja (batana band hai)', 'नहीं भेजा (बताना बंद है)'],
  dNone: ['Koi nahi', 'कोई नहीं'],
  dNote: ['Aapne khud bataya. Saathi emergency seva nahi hai. Turant madad ke liye 112.', 'आपने ख़ुद बताया। साथी आपातकालीन सेवा नहीं है। तुरंत मदद के लिए 112।'],
  home: ['🏠 Wapas', '🏠 वापस'],
  med_taken: ['Le li', 'ले ली'],
  med_missed: ['Nahi li', 'नहीं ली'],
  med_null: ['Nahi bataya', 'नहीं बताया'],
  sugar: ['Sugar', 'शुगर'],
  notifyTitle: ['🔔 Phone par suchna', '🔔 फ़ोन पर सूचना'],
  notifyText: ['App band ho tab bhi Saathi ki call aur dawai ki yaad phone par aayegi.', 'ऐप बंद हो तब भी साथी की कॉल और दवाई की याद फ़ोन पर आएगी।'],
  notifyOn: ['🔔 Chalu karein', '🔔 चालू करें'],
  notifyIsOn: ['✔ Suchna chalu hai.', '✔ सूचना चालू है।'],
  notifyOff: ['Band karein', 'बंद करें'],
  notifyBlocked: ['Is phone par suchna band hai. Browser ki settings mein chalu karein.', 'इस फ़ोन पर सूचना बंद है। ब्राउज़र की सेटिंग में चालू करें।'],
  notifyNo: ['Yeh browser suchna nahi dikha sakta.', 'यह ब्राउज़र सूचना नहीं दिखा सकता।'],
  install: ['📲 Saathi ko phone par rakhein', '📲 साथी को फ़ोन पर रखें'],
  installIos: ['iPhone par: Share ⬆️ dabaiye, phir "Add to Home Screen".', 'iPhone पर: Share ⬆️ दबाइए, फिर "Add to Home Screen"।'],
};

// The elder's language: Hindi shows Devanagari, Hinglish shows Roman script.
const hi = () => (typeof ME !== 'undefined' && ME?.language === 'hindi') ? 1 : 0;
function t(key, vars = {}) {
  const s = T[key] ? T[key][hi()] : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
// Fill [data-t] text and [data-t-ph] placeholders inside a freshly shown elder screen.
function applyT(root = document) {
  root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh); });
  document.documentElement.lang = hi() ? 'hi' : 'en';
}
// "subah 9:00", "शाम 6:30": time of day the way elders say it.
function sayTime(h, m) {
  const part = h >= 4 && h < 12 ? ['subah', 'सुबह'] : h >= 12 && h < 16 ? ['dopahar', 'दोपहर'] : h >= 16 && h < 20 ? ['shaam', 'शाम'] : ['raat', 'रात'];
  return `${part[hi()]} ${(h % 12) || 12}:${String(m).padStart(2, '0')}`;
}
const sayHHMM = hhmm => { const [h, m] = hhmm.split(':').map(Number); return sayTime(h, m); };
const sayISO = iso => { const d = new Date(iso); return sayTime(d.getHours(), d.getMinutes()); };

// Text size: A / A+ / A++. Elders start one step bigger.
const SIZES = [18, 21, 24];
function applySize() {
  const saved = localStorage.getItem('saathi.size');
  const i = saved !== null ? +saved : (localStorage.getItem('saathi.role') === 'elder' ? 1 : 0);
  document.documentElement.style.fontSize = SIZES[i] + 'px';
  document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.size === i));
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-size]'); if (!b) return;
  localStorage.setItem('saathi.size', b.dataset.size); applySize();
});
applySize();
