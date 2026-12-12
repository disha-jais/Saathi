// Words on the elder's screens, in the elder's language (chosen at setup, changed with the switch on the home screen).
// [Hinglish (Roman script), Hindi (Devanagari), English]. Family screens stay in English.
// {name} style placeholders are filled by t(key, {name: ...}).
const T = {
  // how-to guides (welcome and elder; the family guide is in app.js, in English)
  gNext: ["Aage →", "आगे →", "Next →"],
  gBack: ["← Peeche", "← पीछे", "← Back"],
  gDone: ["Shuru karein ✓", "शुरू करें ✓", "Let's start ✓"],
  gSkip: ["Chhod dein", "छोड़ दें", "Skip"],
  // the guided tour of the demo: what the voice says at each step, and the caption on screen
  tourSkip: ['Tour chhodein ✕', 'टूर छोड़ें ✕', 'Skip tour ✕'],
  tourPause: ['⏸ Roken', '⏸ रोकें', '⏸ Pause'],
  tourPlay: ['▶ Chalayein', '▶ चलाएँ', '▶ Play'],
  tourReplay: ['↻ Phir se', '↻ फिर से', '↻ Replay'],
  tourClose: ['Band karein ✕', 'बंद करें ✕', 'Close ✕'],
  seeTitle: ['Dekhiye, Saathi kaise kaam karta hai', 'देखिए, साथी कैसे काम करता है', 'See how Saathi works'],
  seeElder: ['😊 Mere liye Saathi kaise kaam karta hai', '😊 मेरे लिए साथी कैसे काम करता है', '😊 See how Saathi works for me'],
  seeFamily: ['👨‍👩‍👧 Mere parivaar ke liye Saathi kaise kaam karta hai', '👨‍👩‍👧 मेरे परिवार के लिए साथी कैसे काम करता है', '👨‍👩‍👧 See how Saathi works for my family'],
  tr30: ['Namaste! Saathi roz aapse phone par baat karta hai. Dekhiye, kaise.', 'नमस्ते! साथी रोज़ आपसे फ़ोन पर बात करता है। देखिए, कैसे।', 'Hello! Saathi talks to you on the phone every day. Let me show you how.'],
  tr31: ['Roz ki baat shuru karne ke liye, yeh bada hara button dabaiye.', 'रोज़ की बात शुरू करने के लिए, यह बड़ा हरा बटन दबाइए।', 'To start your daily talk, press this big green button.'],
  tr32: ['Saathi poochega, aap kaise hain? Boliye button dabakar bolein, ya likhkar Bhejein dabaiye. Baat poori ho, to Call khatam karein dabaiye.', 'साथी पूछेगा, आप कैसे हैं? बोलिए बटन दबाकर बोलें, या लिखकर भेजें दबाइए। बात पूरी हो, तो कॉल ख़त्म करें दबाइए।', 'Saathi will ask how you are. Press Speak and answer aloud, or type and press Send. When you are done, press End call.'],
  tr33: ['Aaj baat karne ka mann nahi? Bas yeh button dabaiye. Parivaar ko pata chal jayega ki aap theek hain.', 'आज बात करने का मन नहीं? बस यह बटन दबाइए। परिवार को पता चल जाएगा कि आप ठीक हैं।', 'Don\'t feel like talking today? Just press this button. Your family will know that you are fine.'],
  tr34: ['Kuch batana ho, to Saathi se boliye dabaiye aur bol dijiye. Saathi ghar walon ko bata dega.', 'कुछ बताना हो, तो साथी से बोलिए दबाइए और बोल दीजिए। साथी घर वालों को बता देगा।', 'To tell your family something, press Talk to Saathi and say it. Saathi will pass it on.'],
  tr35: ['Zaroorat ho, to padosi ko ya 112 par turant call kar sakte hain.', 'ज़रूरत हो, तो पड़ोसी को या 112 पर तुरंत कॉल कर सकते हैं।', 'If you need help, you can call a neighbour or 112 at once.'],
  tr36: ['Bas itna hi! Saathi hamesha aapke saath hai. Shukriya!', 'बस इतना ही! साथी हमेशा आपके साथ है। धन्यवाद!', 'That\'s all! Saathi is always with you. Thank you!'],
  tr40: ['Yeh parivaar ka view hai. Yahan aap roz dekhte hain ki aapke mata-pita kaise hain.', 'यह परिवार का व्यू है। यहाँ आप रोज़ देखते हैं कि आपके माता-पिता कैसे हैं।', 'This is the family view. Here you see every day how your parent is doing.'],
  tr41: ['Mata-pita ko jodne ke liye, unke Saathi ka code poochiye aur sign-up par likh dijiye. Aur log bhi aise hi jod sakte hain, aur upar se badal sakte hain.', 'माता-पिता को जोड़ने के लिए, उनके साथी का कोड पूछिए और साइन-अप पर लिख दीजिए। और लोग भी ऐसे ही जोड़ सकते हैं, और ऊपर से बदल सकते हैं।', 'To add a parent, ask for the code on their Saathi and type it when you sign up. Add more parents the same way, and switch between them at the top.'],
  tr42: ['Har din Saathi call karta hai, aur natija yahan dikhta hai: hafte bhar ki baatein, BP, sugar aur dawai.', 'हर दिन साथी कॉल करता है, और नतीजा यहाँ दिखता है: हफ़्ते भर की बातें, बीपी, शुगर और दवाई।', 'Saathi calls every day, and the result appears here: the week\'s check-ins, blood pressure, sugar and medicine.'],
  tr43: ['Aaj ki baat yahan dikhti hai: unhone kya kaha, saaf shabdon mein.', 'आज की बात यहाँ दिखती है: उन्होंने क्या कहा, साफ़ शब्दों में।', 'Today\'s check-in shows what your parent said, in plain words.'],
  tr44: ['Purani calls, charts aur doctor ke liye summary dekhne ke liye yahan dabaiye.', 'पुरानी कॉल, चार्ट और डॉक्टर के लिए सारांश देखने के लिए यहाँ दबाइए।', 'Tap here to see past calls, charts, and a summary for the doctor.'],
  tr45: ['Kisi baat par dhyan dena ho, to woh yahan rehti hai. Unhe phone kijiye, phir "Maine baat ki" dabaiye, ya reviewed mark kijiye, ya note jodiye.', 'किसी बात पर ध्यान देना हो, तो वह यहाँ रहती है। उन्हें फ़ोन कीजिए, फिर "मैंने बात की" दबाइए, या समीक्षित करें, या नोट जोड़िए।', 'If something needs attention, it stays here. Call your parent, then tap I contacted, or mark it reviewed, or add a note.'],
  tr46: ['Bas itna hi! Saathi aapko door se bhi paas rakhta hai.', 'बस इतना ही! साथी आपको दूर से भी पास रखता है।', 'That\'s all! Saathi keeps you close, even from far away.'],
  gListen: ["🔊 Suniye", "🔊 सुनिए", "🔊 Listen"],
  gHelp: ["❓ Saathi kaise use karein", "❓ साथी कैसे इस्तेमाल करें", "❓ How to use Saathi"],
  gHow: ["❓ Saathi kaise kaam karta hai", "❓ साथी कैसे काम करता है", "❓ How Saathi works"],
  gStep: ["{n} / {of}", "{n} / {of}", "{n} of {of}"],
  gw1t: ["👴 Humare apno ke liye", "👴 हमारे अपनों के लिए", "👴 For the elder"],
  gw1b: ["Saathi roz ek chhoti si call karta hai: tabiyat, dawai, BP aur sugar. Kuch seekhne ki zaroorat nahi, bas baat kijiye.", "साथी रोज़ एक छोटी सी कॉल करता है: तबीयत, दवाई, बी पी और शुगर। कुछ सीखने की ज़रूरत नहीं, बस बात कीजिए।", "Saathi makes one short call a day: how they feel, medicine, BP and sugar. Nothing to learn, they just talk."],
  gw2t: ["👪 Parivaar ke liye", "👪 परिवार के लिए", "👪 For the family"],
  gw2b: ["Humare apno ke phone par ek code dikhega. Parivaar wale use apne phone mein daalkar roz ki khabar, sandesh aur dawai ki jaankari dekh sakte hain.", "हमारे अपनों के फ़ोन पर एक कोड दिखेगा। परिवार वाले उसे अपने फ़ोन में डालकर रोज़ की ख़बर, संदेश और दवाई की जानकारी देख सकते हैं।", "The elder's phone shows a code. Family members enter it on their own phones to see daily check-ins, messages and medicine."],
  gw3t: ["🔒 Humare apno ki marzi", "🔒 हमारे अपनों की मर्ज़ी", "🔒 The elder decides"],
  gw3b: ["Parivaar ko kya dikhega aur awaaz record hogi ya nahi, yeh humare apne khud chunte hain. Saathi doctor nahi hai, aur emergency seva bhi nahi.", "परिवार को क्या दिखेगा और आवाज़ रिकॉर्ड होगी या नहीं, यह हमारे अपने ख़ुद चुनते हैं। साथी डॉक्टर नहीं है, और इमरजेंसी सेवा भी नहीं।", "The elder chooses what the family sees and whether their voice is recorded. Saathi is not a doctor, and not an emergency service."],
  ge1t: ["📞 Saathi roz aapko call karega", "📞 साथी रोज़ आपको कॉल करेगा", "📞 Saathi calls you every day"],
  ge1b: ["Har din {time} phone bajega. Baat karne ke liye \"Uthaiye\" dabaiye. Abhi samay nahi? \"Abhi nahi\" dabaiye, Saathi thodi der baad phir call karega.", "हर दिन {time} फ़ोन बजेगा। बात करने के लिए \"उठाइए\" दबाइए। अभी समय नहीं? \"अभी नहीं\" दबाइए, साथी थोड़ी देर बाद फिर कॉल करेगा।", "Every day at {time} your phone will ring. Tap \"Answer\" to talk. Busy? Tap \"Not now\" and Saathi will call again a little later."],
  ge2t: ["🗣️ Bas baat kijiye", "🗣️ बस बात कीजिए", "🗣️ Just talk"],
  ge2b: ["Saathi poochhega: aap kaise hain, dawai li ya nahi, aur BP ya sugar. Aaram se boliye. Saathi bol raha ho tab bhi aap bol sakte hain. Bolna mushkil ho to likh bhi sakte hain.", "साथी पूछेगा: आप कैसे हैं, दवाई ली या नहीं, और बी पी या शुगर। आराम से बोलिए। साथी बोल रहा हो तब भी आप बोल सकते हैं। बोलना मुश्किल हो तो लिख भी सकते हैं।", "Saathi will ask how you are, whether you took your medicine, and your BP or sugar. Speak calmly. You can talk even while Saathi is speaking, or type if that is easier."],
  ge3t: ["👍 Baat karne ka mann nahi?", "👍 बात करने का मन नहीं?", "👍 Don't feel like talking?"],
  ge3b: ["\"Aaj sab theek hai\" dabaiye. Parivaar ko pata chal jayega, aur Saathi aaj phir call nahi karega.", "\"आज सब ठीक है\" दबाइए। परिवार को पता चल जाएगा, और साथी आज फिर कॉल नहीं करेगा।", "Tap \"I'm OK today\". Your family will know, and Saathi won't call again today."],
  ge4t: ["💬 Ghar walon ko kuch batana hai?", "💬 घर वालों को कुछ बताना है?", "💬 Something to tell your family?"],
  ge4b: ["\"Sandesh bhejein\" dabaiye aur apni baat boliye. Saathi use dohrayega, aur aapke \"haan\" kehne par parivaar ko bhej dega.", "\"संदेश भेजें\" दबाइए और अपनी बात बोलिए। साथी उसे दोहराएगा, और आपके \"हाँ\" कहने पर परिवार को भेज देगा।", "Tap \"Send a message\" and say your message. Saathi will repeat it, and send it to your family when you say \"yes\"."],
  ge5t: ["💊 Dawai ki yaad", "💊 दवाई की याद", "💊 Medicine reminders"],
  ge5b: ["Dawai ke samay Saathi yaad dilayega. Dawai lene ke baad \"Le li\" dabaiye, ya \"10 min baad\".", "दवाई के समय साथी याद दिलाएगा। दवाई लेने के बाद \"ले ली\" दबाइए, या \"10 मिनट बाद\"।", "At medicine time Saathi will remind you. Tap \"Taken\" after you take it, or \"In 10 min\"."],
  ge6t: ["🆘 Zaroorat ho to", "🆘 ज़रूरत हो तो", "🆘 If you need help"],
  ge6b: ["Saathi emergency seva nahi hai. Turant madad ke liye 112 ya padosi ka button dabaiye. Upar se aap bhasha aur akshar ka size badal sakte hain.", "साथी इमरजेंसी सेवा नहीं है। तुरंत मदद के लिए 112 या पड़ोसी का बटन दबाइए। ऊपर से आप भाषा और अक्षर का आकार बदल सकते हैं।", "Saathi is not an emergency service. For urgent help, tap 112 or your neighbour's button. At the top you can change the language and text size."],
  // welcome ("who are you?"), before anyone has set up: uses the language picked right there
  wAbout: ['Humare apno aur unke parivaron ke liye, awaaz ke zariye chalne wala aapka saathi.', 'हमारे अपनों और उनके परिवारों के लिए, आवाज़ के ज़रिए चलने वाला आपका साथी।', 'A voice-first daily wellbeing companion for elders and their families.'],
  wWho: ['Namaste! Aap Saathi ka istemaal kaise karna chahenge?', 'नमस्ते! आप साथी का इस्तेमाल कैसे करना चाहेंगे?', 'Namaste! How would you like to use Saathi?'],
  gGuide: ['📖 Saathi kaise kaam karta hai', '📖 साथी कैसे काम करता है', '📖 How it works'],
  pTitle: ['🔒 Aapki privacy zaroori hai', '🔒 आपकी प्राइवेसी ज़रूरी है', '🔒 Your privacy matters'],
  pBody: ['Aapki baatein aur jaankari parivaar ke saath sirf aapki ijaazat aur sharing settings ke hisaab se share hoti hain.', 'आपकी बातें और जानकारी परिवार के साथ सिर्फ़ आपकी इजाज़त और शेयरिंग सेटिंग के हिसाब से शेयर होती हैं।', 'Your conversations and wellbeing updates are shared with family according to your consent and sharing preferences.'],
  lPrivacy: ['Privacy Policy', 'प्राइवेसी पॉलिसी', 'Privacy Policy'],
  lTerms: ['Terms', 'शर्तें', 'Terms'],
  hTitle: ['Saathi kaise kaam karta hai?', 'साथी कैसे काम करता है?', 'How does Saathi work?'],
  h1t: ['Roz ek call', 'रोज़ एक कॉल', 'A daily call'],
  h1b: ['Saathi humare apno ko unke chune hue samay par call karta hai.', 'साथी हमारे अपनों को उनके चुने हुए समय पर कॉल करता है।', 'Saathi calls elders at their preferred time.'],
  h2t: ['Apnepan bhari baat', 'अपनेपन भरी बातचीत', 'A friendly conversation'],
  h2b: ['Humare apne apna haal, dawai ki jaankari aur koi bhi pareshani apni bhasha mein batate hain.', 'हमारे अपने अपना हाल, दवाई की जानकारी और कोई भी परेशानी अपनी भाषा में बताते हैं।', 'Elders share how they feel, medicine updates and other concerns in their preferred language.'],
  h3t: ['Parivaar juda rehta hai', 'परिवार जुड़ा रहता है', 'Family stays connected'],
  h3b: ['Humare apno ki ijaazat se, parivaar ko zaroori jaankari milti hai aur woh zaroorat padne par baat kar sakte hain.', 'हमारे अपनों की इजाज़त से, परिवार को ज़रूरी जानकारी मिलती है और वे ज़रूरत पड़ने पर बात कर सकते हैं।', "With the elder's permission, family members receive relevant updates and can follow up when needed."],
  wElder: ['👤 Mere liye Saathi', '👤 मेरे लिए साथी', '👤 Saathi for myself'],
  wElderSub: ["Har din ek call, jismein aap bata sakein ki aap kaise hain.", "हर दिन एक कॉल, जिसमें आप बता सकें कि आप कैसे हैं।", "A friendly daily call to talk about how I'm doing."],
  wFamily: ['👨‍👩‍👧 Mere parivaar ke liye Saathi', '👨‍👩‍👧 मेरे परिवार के लिए साथी', '👨‍👩‍👧 Saathi for my family'],
  wFamilySub: ["Apne mata-pita ya ghar ke buzurgon ka haal har din jaanein.", "अपने माता-पिता या घर के बुज़ुर्गों का हाल हर दिन जानें।", "Receive daily updates on how your parents or elderly loved ones are doing."],
  wDemo: ['▶ Demo dekhiye', '▶ डेमो देखिए', '▶ Explore the demo'],
  hello: ['Namaste\n{first} ji', 'नमस्ते\n{first} जी', "Namaste\n{first} ji"],
  daily: ['Saathi har din {time} aapko call karega.', 'साथी हर दिन {time} आपको कॉल करेगा।', "Saathi will call you every day at {time}."],
  someDays: ['Saathi {days} ko {time} aapko call karega.', 'साथी {days} को {time} आपको कॉल करेगा।', "Saathi will call you on {days} at {time}."],
  rest: ['Aaj call ka din nahi hai. Agli call {day} ko {time}.', 'आज कॉल का दिन नहीं है। अगली कॉल {day} को {time}।', "No call today. The next call is on {day} at {time}."],
  waiting: ['Saathi aaj {time} call karega.', 'साथी आज {time} कॉल करेगा।', "Saathi will call you today at {time}."],
  retrying: ['Saathi {time} phir call karega.', 'साथी {time} फिर कॉल करेगा।', "Saathi will call again at {time}."],
  missed: ['Aaj Saathi aapse baat nahi kar paaya. Aap khud call shuru kar sakte hain.', 'आज साथी आपसे बात नहीं कर पाया। आप ख़ुद कॉल शुरू कर सकते हैं।', "Saathi couldn't reach you today. You can start the call yourself."],
  callsOff: ['Roz ki call band hai. Neeche se kabhi bhi chalu kar sakte hain.', 'रोज़ की कॉल बंद है। नीचे से कभी भी चालू कर सकते हैं।', "Daily calls are off. You can turn them on below at any time."],
  startCall: ["📞 Aaj ki baat shuru karein", '📞 आज की बात शुरू करें', "📞 Start today's talk"],
  talkAgain: ['📞 Phir se baat karein', '📞 फिर से बात करें', "📞 Talk again"],
  doneToday: ['✅ <b>Aaj ki baat ho gayi</b> ({time}). Shabash!', '✅ <b>आज की बात हो गई</b> ({time})। शाबाश!', "✅ <b>Today's talk is done</b> ({time}). Well done!"],
  okToday: ['👍 <b>Aapne bataya ki aaj sab theek hai</b> ({time}).', '👍 <b>आपने बताया कि आज सब ठीक है</b> ({time})।', "👍 <b>You said all is fine today</b> ({time})."],
  unfinished: ['⏳ <b>Aaj ki baat poori nahi hui.</b> Jab chahein phir shuru karein.', '⏳ <b>आज की बात पूरी नहीं हुई।</b> जब चाहें फिर शुरू करें।', "⏳ <b>Today's talk wasn't finished.</b> Start again whenever you like."],
  imOk: ["👍 Aaj sab theek hai", '👍 आज सब ठीक है', "👍 I'm OK today"],
  imOkHint: ['Aaj baat karne ka mann nahi? Bas yeh dabaiye, parivaar ko pata chal jayega.', 'आज बात करने का मन नहीं? बस यह दबाइए, परिवार को पता चल जाएगा।', "Don't feel like talking today? Just tap this and your family will know."],
  imOkSent: ['Shabash! Parivaar ko bata diya ki aaj sab theek hai.', 'शाबाश! परिवार को बता दिया कि आज सब ठीक है।', "Well done! Your family knows all is fine today."],
  helpTitle: ['💬 Ghar walon ko kuch batana hai?', '💬 घर वालों को कुछ बताना है?', "💬 Something to tell your family?"],
  helpBtn: ['🗣️ Saathi se boliye', '🗣️ साथी से बोलिए', "🗣️ Talk to Saathi"],
  remTitle: ['💊 Dawai ki yaad', '💊 दवाई की याद', "💊 Medicine reminders"],
  remPlaceholder: ['Jaise: BP ki goli', 'जैसे: बीपी की गोली', "For example: BP tablet"],
  remAdd: ['Jodein', 'जोड़ें', "Add"],
  remHint: ['Saathi in samay par yaad dilayega. Dawai lene ke baad "Le li" dabaiye.', 'साथी इन समय पर याद दिलाएगा। दवाई लेने के बाद "ले ली" दबाइए।', "Saathi will remind you at these times. Tap \"Taken\" after you take the medicine."],
  remEmpty: ['Abhi koi yaad nahi.', 'अभी कोई याद नहीं।', "No reminders yet."],
  remNeedName: ['Dawai ka naam likhiye, jaise BP ki goli', 'दवाई का नाम लिखिए, जैसे बीपी की गोली', "Write the medicine name, for example BP tablet"],
  remAdded: ['{time} ki yaad jod di', '{time} की याद जोड़ दी', "Reminder added for {time}"],
  remRemove: ['Yeh yaad hata dein?', 'यह याद हटा दें?', "Remove this reminder?"],
  dose_due: ['⏰ Abhi leni hai', '⏰ अभी लेनी है', "⏰ Take it now"],
  dose_snoozed: ['⏰ Thodi der mein', '⏰ थोड़ी देर में', "⏰ In a little while"],
  dose_taken: ['✔ Le li', '✔ ले ली', "✔ Taken"],
  dose_missed: ['Pata nahi chala', 'पता नहीं चला', "Not confirmed"],
  sosTitle: ['🆘 Zaroorat ho to', '🆘 ज़रूरत हो तो', "🆘 If you need help"],
  sosHint: ['Inhe ek baar dabakar call karein.', 'इन्हें एक बार दबाकर कॉल करें।', "Tap once to call."],
  sosEmpty: ['Parivaar yahan padosi ya rishtedaar ka number jod sakta hai.', 'परिवार यहाँ पड़ोसी या रिश्तेदार का नंबर जोड़ सकता है।', "Your family can add a neighbour or relative here."],
  sos112: ['📞 112 Emergency', '📞 112 आपातकाल', "📞 112 Emergency"],
  linkTitle: ['Parivaar ko jodein', 'परिवार को जोड़ें', "Connect your family"],
  linkText: ['Yeh code apne ghar walon ko bataiye. Woh ise apne Saathi app mein likhenge.', 'यह कोड अपने घर वालों को बताइए। वे इसे अपने साथी ऐप में लिखेंगे।', "Tell this code to your family. They will type it in their Saathi app."],
  linked: ['✅ {name} jud gaye', '✅ {name} जुड़ गए', "✅ {name} is connected"],
  noneLinked: ['Abhi koi nahi juda.', 'अभी कोई नहीं जुड़ा।', "No one connected yet."],
  justLinked: ['{name} jud gaye 🎉', '{name} जुड़ गए 🎉', "{name} is connected 🎉"],
  choices: ['Aapki pasand', 'आपकी पसंद', "Your choices"],
  c_calls: ['Roz ki call', 'रोज़ की कॉल', "Daily call"],
  sTime: ['Call ka samay', 'कॉल का समय', 'Call time'],
  sDays: ['Kin dinon call kare', 'किन दिनों कॉल करे', 'Which days'],
  sEvery: ['Har din', 'हर दिन', 'Every day'],
  sSaved: ['Badal diya ✔', 'बदल दिया ✔', 'Saved ✔'],
  sOneDay: ['Kam se kam ek din chuniye', 'कम से कम एक दिन चुनिए', 'Choose at least one day'],
  c_share: ['Parivaar ko batana', 'परिवार को बताना', "Tell my family"],
  c_record: ['Meri awaaz record karna', 'मेरी आवाज़ रिकॉर्ड करना', "Record my voice"],
  note112: ['Saathi emergency service nahi hai. Emergency mein 112 par call karein.', 'साथी आपातकालीन सेवा नहीं है। आपात स्थिति में 112 पर कॉल करें।', 'Saathi is not an emergency response service. In an emergency, please call 112.'],
  // privacy: reset the welcome steps, delete data
  dataTitle: ['Aapka data', 'आपका डेटा', 'Your data'],
  resetBtn: ['▶ Shuru ke steps phir se dekhein', '▶ शुरू के स्टेप फिर से देखें', '▶ Show the welcome steps again'],
  delHistory: ['Meri purani baatein mitayein', 'मेरी पुरानी बातें मिटाएँ', 'Delete my history'],
  delAccount: ['Mera account hata dein', 'मेरा अकाउंट हटा दें', 'Delete my account'],
  dataHint: ['Aapka data aapka hai. Aap ise kabhi bhi mita sakte hain.', 'आपका डेटा आपका है। आप इसे कभी भी मिटा सकते हैं।', 'Your data is yours. You can delete it at any time.'],
  delAskHistory: ['{name} aapki purani baatein mitana chahte hain. Mita dein?', '{name} आपकी पुरानी बातें मिटाना चाहते हैं। मिटा दें?', '{name} wants to delete your history. Delete it?'],
  delAskAccount: ['{name} aapka account hatana chahte hain. Hata dein?', '{name} आपका अकाउंट हटाना चाहते हैं। हटा दें?', '{name} wants to remove your account. Remove it?'],
  delYes: ['Haan, mitayein', 'हाँ, मिटाएँ', 'Yes, delete'],
  delNo: ['Nahi, rehne dein', 'नहीं, रहने दें', 'No, keep it'],
  sureHistory: ['Saari purani calls, recordings aur notes mit jayenge. Wapas nahi aayenge. Pakka?', 'सारी पुरानी कॉल, रिकॉर्डिंग और नोट मिट जाएँगे। वापस नहीं आएँगे। पक्का?', 'All past calls, recordings and notes will be deleted. This cannot be undone. Are you sure?'],
  sureAccount: ['Aapka account aur saara data mit jayega, parivaar ka link bhi. Wapas nahi aayega. Pakka?', 'आपका अकाउंट और सारा डेटा मिट जाएगा, परिवार का लिंक भी। वापस नहीं आएगा। पक्का?', 'Your account, all data and the family link will be deleted. This cannot be undone. Are you sure?'],
  deleted: ['Mita diya gaya', 'मिटा दिया गया', 'Deleted'],
  kept: ['Theek hai, sab rehne diya', 'ठीक है, सब रहने दिया', 'Okay, everything is kept'],
  // home screens and the opening screen
  howFeel: ['Aaj aap kaise hain?', 'आज आप कैसे हैं?', 'How are you feeling today?'],
  took: ['✓ Maine le li', '✓ मैंने ले ली', '✓ I have taken it'],
  quick: ['Jaldi ke kaam', 'झटपट काम', 'Quick actions'],
  qCall: ['{name} ko call', '{name} को कॉल', 'Call {name}'],
  qMsg: ['Sandesh bhejein', 'संदेश भेजें', 'Send a message'],
  qSos: ['Emergency 112', 'इमरजेंसी 112', 'Emergency 112'],
  heroTitle: ['Ek bharosemand saathi, bas ek call door.', 'एक भरोसेमंद साथी, बस एक कॉल दूर।', 'A trusted companion, just a call away.'],
  heroSub: ['Aapko sunne, khayal rakhne aur apnon se jode rakhne ke liye.', 'आपको सुनने, ख़याल रखने और अपनों से जोड़े रखने के लिए।', 'Here to listen, care and keep you connected.'],
  heroStart: ['Chaliye, shuru karein', 'चलिए, शुरू करें', "Let's Begin"],
  heroWatch: ['▷ Dekhiye kaise kaam karta hai', '▷ देखिए कैसे काम करता है', '▷ Watch how it works'],
  pgNotify: ['Suchna', 'सूचना', 'Notifications'],
  // the elder signs in with the family's code, then agrees
  codeTitle: ['Code likhiye', 'कोड लिखिए', 'Enter your code'],
  codeText: ['Aapke parivaar ne jo 6 number diye hain, woh yahan likhiye', 'आपके परिवार ने जो 6 नंबर दिए हैं, वह यहाँ लिखिए', 'Type the 6 numbers your family gave you'],
  codeGo: ['Haan, andar aayein', 'हाँ, अंदर आएँ', 'Agree and sign in'],
  codeAgree: ['Saathi aapko roz call karega, parivaar ko aapka haal batayega aur aapki awaaz record karega. Settings mein kabhi bhi band kar sakte hain.', 'साथी आपको रोज़ कॉल करेगा, परिवार को आपका हाल बताएगा और आपकी आवाज़ रिकॉर्ड करेगा। सेटिंग में कभी भी बंद कर सकते हैं।', 'Saathi will call you daily, tell your family how you are, and record your voice. You can turn any of these off in Settings.'],
  codeShort: ['Code mein 6 number hote hain', 'कोड में 6 नंबर होते हैं', 'The code has 6 numbers'],
  codeWrong: ['Code sahi nahi hai. Parivaar se naya code maangiye.', 'कोड सही नहीं है। परिवार से नया कोड माँगिए।', "That code didn't match. Ask your family for a new one."],
  accTitle: ['{name} ne aapke liye Saathi lagaya hai', '{name} ने आपके लिए साथी लगाया है', '{name} set up Saathi for you'],
  accText: ['{first} ji, Saathi {time} baje call karega. Shuru karne se pehle apni pasand chuniye.', '{first} जी, साथी {time} बजे कॉल करेगा। शुरू करने से पहले अपनी पसंद चुनिए।', '{first} ji, Saathi will call at {time}. Choose what you are happy with before it starts.'],
  accHint: ['Aap inhe baad mein kabhi bhi band kar sakte hain.', 'आप इन्हें बाद में कभी भी बंद कर सकते हैं।', 'You can turn any of these off later.'],
  accYes: ['Haan, shuru karein', 'हाँ, शुरू करें', 'Yes, start'],
  accNo: ['Abhi nahi', 'अभी नहीं', 'Not now'],
  // who is using this phone
  whoTitle: ['Aap Saathi ka istemaal kaise karna chahenge?', 'आप Saathi का इस्तेमाल कैसे करना चाहेंगे?', 'How would you like to use Saathi?'],
  whoSub: ['Chuniye woh option jo aapke liye sahi ho.', 'वह विकल्प चुनें जो आपके लिए सही हो।', 'Choose the option that describes you.'],
  meTitle: ['Khud ke liye Saathi', 'अपने लिए Saathi', 'Saathi for myself'],
  meSub: ['Har din haal-chaal batane ke liye ek friendly call.', 'हर दिन अपना हाल-चाल बताने के लिए एक दोस्ताना कॉल।', "A friendly daily call to talk about how I'm doing."],
  kinTitle: ['Parivaar ke liye Saathi', 'परिवार के लिए Saathi', 'Saathi for family'],
  kinSub: ['Apne parivaar ke logon se jude rahein aur unki roz ki updates paayein.', 'अपने परिवार के लोगों से जुड़े रहें और उनकी रोज़ की जानकारी पाएं।', 'Stay connected and receive updates about your loved ones.'],
  // health patterns over months
  patTitle: ['Sehat par nazar', 'सेहत पर नज़र', 'Health patterns'],
  patAsk: ['{name} chahte hain ki Saathi aapki baaton mein baar-baar hone wali cheezein dekhe. Theek hai?', '{name} चाहते हैं कि साथी आपकी बातों में बार-बार होने वाली चीज़ें देखे। ठीक है?', '{name} would like Saathi to look for things that keep coming back in your check-ins. Is that okay?'],
  patAskHint: ['Jaise baar-baar sar dard. Yeh ilaaj ya jaanch nahi hai. Bahar ki AI ko sirf banaye hue namoone dikhaye jaate hain, aapki asli baatein nahi.', 'जैसे बार-बार सर दर्द। यह इलाज या जाँच नहीं है। बाहर की AI को सिर्फ़ बनाए हुए नमूने दिखाए जाते हैं, आपकी असली बातें नहीं।', "For example a headache that keeps returning. This is not a diagnosis. An outside AI is only shown made-up samples, never your real words."],
  patYes: ['Haan, theek hai', 'हाँ, ठीक है', 'Yes, okay'],
  patNo: ['Nahi', 'नहीं', 'No'],
  patOnHint: ['Saathi mahino ki baaton mein baar-baar hone wali cheezein parivaar ko batata hai.', 'साथी महीनों की बातों में बार-बार होने वाली चीज़ें परिवार को बताता है।', 'Saathi tells your family about things that keep coming back over months.'],
  patOff: ['Band karein', 'बंद करें', 'Turn off'],
  // onboarding, and Saathi's voice
  ob_video: ['Pehle yeh dekhiye', 'पहले यह देखिए', 'Watch this first'],
  ob_video_sub: ['Video chalaiye. Bhasha badalne ke liye ⚙ dabaiye.', 'वीडियो चलाइए। भाषा बदलने के लिए ⚙ दबाइए।', 'Play the video. Tap ⚙ to change its language.'],
  ob_size: ['Akshar kitne bade?', 'अक्षर कितने बड़े?', 'How big should the words be?'],
  ob_size_sub: ['Jo aaram se padh sakein, woh chuniye', 'जो आराम से पढ़ सकें, वह चुनिए', 'Pick the one that is easy to read'],
  ob_voice: ['Saathi ki awaaz', 'साथी की आवाज़', "Saathi's voice"],
  ob_voice_sub: ['Dabaiye aur sunkar chuniye', 'दबाइए और सुनकर चुनिए', 'Tap to hear it, then choose'],
  obBack: ['← Peeche', '← पीछे', '← Back'],
  obNext: ['Aage →', 'आगे →', 'Next →'],
  obContinue: ['Aage badhein', 'आगे बढ़ें', 'Continue'],
  vidTitle: ['Saathi kaise kaam karta hai', 'साथी कैसे काम करता है', 'How Saathi works'],
  vidSub: ['Ek chhota video', 'एक छोटा वीडियो', 'A short video'],
  notSos: ['Emergency service nahi hai.', 'आपातकालीन सेवा नहीं।', 'Not an emergency service.'],
  sosBefore: ['Zaroorat par', 'मदद के लिए', 'For emergencies,'],
  call112: ['112 call karein', '112 पर कॉल करें', 'call 112'],
  sosAfter: ['.', '।', '.'],
  obSkip: ['Chhod dein', 'छोड़ दें', 'Skip'],
  vVoice: ['Awaaz', 'आवाज़', 'Voice'],
  v1: ['Awaaz 1', 'आवाज़ 1', 'Voice 1'],
  v1sub: ['Saathi ki apni', 'साथी की अपनी', "Saathi's own"],
  v2: ['Awaaz 2', 'आवाज़ 2', 'Voice 2'],
  v2sub: ['Doosri awaaz', 'दूसरी आवाज़', 'Another voice'],
  vSpeed: ['Bolne ki raftaar', 'बोलने की रफ़्तार', 'Speaking speed'],
  spNormal: ['Saamaanya', 'सामान्य', 'Normal'],
  spSlow: ['Dheere', 'धीरे', 'Slower'],
  // round buttons on the ringing and call screens
  bNotNow: ['Abhi nahi', 'अभी नहीं', 'Not now'],
  bAnswer: ['Uthaiye', 'उठाइए', 'Answer'],
  bSpeak: ['Boliye', 'बोलिए', 'Speak'],
  bType: ['Likhiye', 'लिखिए', 'Type'],
  bEnd: ['Band karein', 'बंद करें', 'End'],
  // bottom tabs
  tabHome: ['Home', 'होम', 'Home'],
  tabMeds: ['Dawai', 'दवाई', 'Medicine'],
  tabFamily: ['Parivaar', 'परिवार', 'Family'],
  tabSettings: ['Settings', 'सेटिंग', 'Settings'],
  switchRole: ['Role badlein', 'भूमिका बदलें', "Switch role"],
  myChoices: ['Meri permission aur privacy', 'मेरी अनुमति और प्राइवेसी', 'My permissions and privacy'],
  logout: ['Log out karein', 'लॉग आउट करें', 'Log out'],
  sureLogout: ['Log out karein? Aapka account is phone par mehfooz rahega; "Apne liye" dabakar wapas aa sakte hain.', 'लॉग आउट करें? आपका अकाउंट इस फ़ोन पर सुरक्षित रहेगा; "अपने लिए" दबाकर वापस आ सकते हैं।', 'Log out? Your account stays saved on this phone; tap "For myself" to come back.'],
  textSize: ['Akshar ka size', 'अक्षर का आकार', "Text size"],
  sTitle: ['Akshar aur awaaz', 'अक्षर और आवाज़', 'Text size and voice'],
  sLang: ['Bhasha', 'भाषा', 'Language'],
  sSize: ['Akshar ka size', 'अक्षर का आकार', 'Text size'],
  sz0: ['Normal', 'सामान्य', 'Normal'],
  sz1: ['Bada', 'बड़ा', 'Big'],
  sz2: ['Aur bada', 'और बड़ा', 'Bigger'],
  sz3: ['Sabse bada', 'सबसे बड़ा', 'Very big'],
  sDone: ['Ho gaya', 'हो गया', 'Done'],
  // ring
  ringTitle: ['Saathi call kar raha hai…', 'साथी कॉल कर रहा है…', "Saathi is calling…"],
  ringLead: ['Aapki roz ki baat', 'आपकी रोज़ की बात', "Your daily talk"],
  ringTry: ['Koshish {n} / {of}', 'कोशिश {n} / {of}', "Try {n} of {of}"],
  decline: ['✕ Abhi nahi', '✕ अभी नहीं', "✕ Not now"],
  declineSub: ['Baad mein', 'बाद में', "Later"],
  answer: ['✆ Uthaiye', '✆ उठाइए', "✆ Answer"],
  // reminder
  remTime: ['Dawai ka samay', 'दवाई का समय', "Medicine time"],
  remSnooze: ['⏰ 10 min baad', '⏰ 10 मिनट बाद', "⏰ In 10 min"],
  remSnoozeSub: ['Thodi der mein yaad dilayein', 'थोड़ी देर में याद दिलाएँ', "Remind me in a little while"],
  remTaken: ['✔ Le li', '✔ ले ली', "✔ Taken"],
  remTakenSub: ['Maine le li', 'मैंने ले ली', "I took it"],
  remTakenToast: ['Shabash! 👍', 'शाबाश! 👍', "Well done! 👍"],
  remSnoozeToast: ['Saathi 10 minute mein phir yaad dilayega.', 'साथी 10 मिनट में फिर याद दिलाएगा।', "Saathi will remind you again in 10 minutes."],
  // call
  asked: ['Saathi ne poocha', 'साथी ने पूछा', "Saathi asked"],
  youSaid: ['Aapne kaha', 'आपने कहा', "You said"],
  micOff: ['Sunna band hai', 'सुनना बंद है', "Not listening"],
  micSpeakingBarge: ['Saathi bol raha hai… aap beech mein bhi bol sakte hain', 'साथी बोल रहा है… आप बीच में भी बोल सकते हैं', 'Saathi is speaking… you can talk any time'],
  micThinking: ['Samajh raha hoon…', 'समझ रहा हूँ…', 'Understanding…'],
  micSpeaking: ['Saathi bol raha hai…', 'साथी बोल रहा है…', "Saathi is speaking…"],
  micListening: ['Sun raha hoon… boliye', 'सुन रहा हूँ… बोलिए', "Listening… please speak"],
  micRecording: ['Sun raha hoon… 🔴 aapki awaaz parivaar ke liye record ho rahi hai', 'सुन रहा हूँ… 🔴 आपकी आवाज़ परिवार के लिए रिकॉर्ड हो रही है', "Listening… 🔴 recording your voice for your family"],
  micTapOrType: ['Bolne ke liye button dabaiye, ya neeche likhiye', 'बोलने के लिए बटन दबाइए, या नीचे लिखिए', "Tap the button to speak, or type below"],
  micTypeBelow: ['Neeche likhiye', 'नीचे लिखिए', "Type below"],
  micBlocked: ['Mic band hai. Neeche likhiye.', 'माइक बंद है। नीचे लिखिए।', "The mic is off. Type below."],
  micNoNet: ['Sunne ke liye internet chahiye. Neeche likhiye.', 'सुनने के लिए इंटरनेट चाहिए। नीचे लिखिए।', "Listening needs the internet. Type below."],
  speakBtn: ['🎤 Boliye', '🎤 बोलिए', "🎤 Speak"],
  typePlaceholder: ['Ya yahan likhiye', 'या यहाँ लिखिए', "Or type here"],
  send: ['Bhejein', 'भेजें', "Send"],
  endCall: ['📵 Call khatam karein', '📵 कॉल ख़त्म करें', "📵 End call"],
  // after the call
  dCallEnded: ['Call khatam', 'कॉल ख़त्म', "Call ended"],
  dCompleted: ['Ho gaya', 'हो गया', "Done"],
  dSent: ['Sandesh bhej diya', 'संदेश भेज दिया', "Message sent"],
  dNotSent: ['Sandesh nahi bheja', 'संदेश नहीं भेजा', "Message not sent"],
  dSentText: ['Aapka sandesh ghar walon ko bhej diya gaya.', 'आपका संदेश घर वालों को भेज दिया गया।', "Your message was sent to your family."],
  dNotSentText: ['Kuch nahi bheja gaya. Kabhi bhi phir koshish karein.', 'कुछ नहीं भेजा गया। कभी भी फिर कोशिश करें।', "Nothing was sent. Try again any time."],
  dVoiceSent: [' 🎙️ Aapki awaaz bhi bhej di gayi.', ' 🎙️ आपकी आवाज़ भी भेज दी गई।', " 🎙️ Your voice was sent too."],
  dNoVoice: ['Aapki awaaz nahi aayi. Kabhi bhi phir call shuru karein.', 'आपकी आवाज़ नहीं आई। कभी भी फिर कॉल शुरू करें।', "We couldn't hear you. Start the call again any time."],
  dEarly: ['Jo aapne bataya, wo save ho gaya.', 'जो आपने बताया, वह सेव हो गया।', "What you said has been saved."],
  dDone: ['Shabash, {first} ji! Aaj ki baat-cheet poori ho gayi.', 'शाबाश, {first} जी! आज की बातचीत पूरी हो गई।', "Well done, {first} ji! Today's talk is complete."],
  dMed: ['💊 Dawai', '💊 दवाई', "💊 Medicine"],
  dReadings: ['❤️ Jaanch', '❤️ जाँच', "❤️ Checks"],
  dFamily: ['👪 Parivaar', '👪 परिवार', "👪 Family"],
  dShared: ['Parivaar ko bhej diya', 'परिवार को भेज दिया', "Sent to your family"],
  dNotShared: ['Nahi bheja (batana band hai)', 'नहीं भेजा (बताना बंद है)', "Not sent (sharing is off)"],
  dNone: ['Koi nahi', 'कोई नहीं', "None"],
  dNote: ['Aapne khud bataya. Saathi emergency seva nahi hai. Turant madad ke liye 112.', 'आपने ख़ुद बताया। साथी आपातकालीन सेवा नहीं है। तुरंत मदद के लिए 112।', "Self-reported. Saathi is not an emergency service. For urgent help, call 112."],
  home: ['🏠 Wapas', '🏠 वापस', "🏠 Home"],
  med_taken: ['Le li', 'ले ली', "Taken"],
  med_missed: ['Nahi li', 'नहीं ली', "Not taken"],
  med_null: ['Nahi bataya', 'नहीं बताया', "Not said"],
  sugar: ['Sugar', 'शुगर', "Sugar"],
  notifyTitle: ['🔔 Phone par suchna', '🔔 फ़ोन पर सूचना', "🔔 Phone notifications"],
  notifyText: ['App band ho tab bhi Saathi ki call aur dawai ki yaad phone par aayegi.', 'ऐप बंद हो तब भी साथी की कॉल और दवाई की याद फ़ोन पर आएगी।', "Saathi's call and medicine reminders will reach your phone even when the app is closed."],
  notifyOn: ['🔔 Chalu karein', '🔔 चालू करें', "🔔 Turn on"],
  notifyIsOn: ['✔ Suchna chalu hai.', '✔ सूचना चालू है।', "✔ Notifications are on."],
  notifyOff: ['Band karein', 'बंद करें', "Turn off"],
  notifyBlocked: ['Is phone par suchna band hai. Browser ki settings mein chalu karein.', 'इस फ़ोन पर सूचना बंद है। ब्राउज़र की सेटिंग में चालू करें।', "Notifications are off for this phone. Turn them on in the browser settings."],
  notifyNo: ['Yeh browser suchna nahi dikha sakta.', 'यह ब्राउज़र सूचना नहीं दिखा सकता।', "This browser can't show notifications."],
  install: ['📲 Saathi ko phone par rakhein', '📲 साथी को फ़ोन पर रखें', "📲 Keep Saathi on your phone"],
  installIos: ['iPhone par: Share ⬆️ dabaiye, phir "Add to Home Screen".', 'iPhone पर: Share ⬆️ दबाइए, फिर "Add to Home Screen"।', "On iPhone: tap Share ⬆️, then \"Add to Home Screen\"."],
  kpWhen: ['Saathi roz {time} baje call karega.', 'साथी रोज़ {time} बजे कॉल करेगा।', 'Saathi calls every day at {time}.'],
  kpWhenDays: ['Saathi {days} ko {time} baje call karega.', 'साथी {days} को {time} बजे कॉल करेगा।', 'Saathi calls on {days} at {time}.'],
  kpIdleHint: ['Hara button 🟢 dabaiye, Saathi abhi call karega', 'हरा बटन 🟢 दबाइए, साथी अभी कॉल करेगा', 'Press the green key 🟢 and Saathi will call you now'],
  kpRingHint: ['Call uthane ke liye hara button 🟢 dabaiye\nNahi uthana? Laal button 🔴 dabaiye', 'कॉल उठाने के लिए हरा बटन 🟢 दबाइए\nनहीं उठाना? लाल बटन 🔴 दबाइए', 'Press the green key 🟢 to pick up the call\nNot now? Press the red key 🔴'],
  kpCallHint: ['Hara: boliye · Laal: call band\n1 dabaiye: haan · 2 dabaiye: nahi', 'हरा: बोलिए · लाल: कॉल बंद\n1 दबाइए: हाँ · 2 दबाइए: नहीं', 'Green: speak · Red: end call\nPress 1: yes · Press 2: no'],
  phoneBtn: ['📲 Mere phone par call karo', '📲 मेरे फ़ोन पर कॉल करो', '📲 Call my phone now'],
  phoneCalling: ['Saathi {phone} par call kar raha hai…', 'साथी {phone} पर कॉल कर रहा है…', 'Saathi is calling {phone}…'],
  kpYes: ['haan', 'हाँ', 'yes'],
  kpNo: ['nahi', 'नहीं', 'no'],
  kpDoneHint: ['Koi bhi button dabaiye', 'कोई भी बटन दबाइए', 'Press any key'],
};

// The elder's language: 0 Hinglish (Roman script), 1 Hindi (Devanagari), 2 English.
const LANGS = ['hinglish', 'hindi', 'english'];
// Before setup (welcome screen) there is no elder yet: use the language picked on that screen, English at first.
const li = () => {
  const me = typeof ME !== 'undefined' && store.role === 'elder' ? ME?.language : null;
  const own = store.role === 'family' ? localStorage.getItem('saathi.lang.family') : null;
  const i = LANGS.indexOf(me || own || localStorage.getItem('saathi.lang') || 'english');
  return Math.max(0, i);
};
const hi = () => li() === 1 ? 1 : 0;   // Devanagari or not
const en = () => li() === 2;
function t(key, vars = {}) {
  const s = T[key] ? (T[key][li()] ?? T[key][0]) : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
// Fill [data-t] text and [data-t-ph] placeholders inside a freshly shown elder screen.
function applyT(root = document) {
  root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh); });
  root.querySelectorAll('[data-t-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.tLabel)); });
  document.documentElement.lang = hi() ? 'hi' : 'en';
  root.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANGS[li()]));
}
// "subah 9:00", "शाम 6:30": time of day the way elders say it.
function sayTime(h, m) {
  if (en()) return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h >= 4 && h < 12 ? ['subah', 'सुबह'] : h >= 12 && h < 16 ? ['dopahar', 'दोपहर'] : h >= 16 && h < 20 ? ['shaam', 'शाम'] : ['raat', 'रात'];
  return `${part[hi()]} ${(h % 12) || 12}:${String(m).padStart(2, '0')}`;
}
// Call days: "0123456" is every day, 0 Monday ... 6 Sunday
const DAY_NAMES = [['Som', 'सोम', 'Mon'], ['Mangal', 'मंगल', 'Tue'], ['Budh', 'बुध', 'Wed'], ['Guru', 'गुरु', 'Thu'],
  ['Shukra', 'शुक्र', 'Fri'], ['Shani', 'शनि', 'Sat'], ['Ravi', 'रवि', 'Sun']];
const everyDay = cd => !cd || cd === '0123456';
const callDayName = i => DAY_NAMES[i][li()];
const dayList = cd => [...cd].map(Number).map(callDayName).join(', ');
const sayHHMM = hhmm => { const [h, m] = hhmm.split(':').map(Number); return sayTime(h, m); };
const sayISO = iso => { const d = new Date(iso); return sayTime(d.getHours(), d.getMinutes()); };

// Text size: Normal, Big, Bigger, Very big. Kept apart for the elder's screens and the family dashboard,
// so a big size picked on the elder's side doesn't make the dashboard big. The elder's side starts at Big.
const SIZES = [18, 20, 23, 26];
const sizeKey = () => 'saathi.size.' + (localStorage.getItem('saathi.role') || 'welcome');
function textSize() {
  const saved = localStorage.getItem(sizeKey());
  return saved !== null && SIZES[+saved] ? +saved : (localStorage.getItem('saathi.role') === 'elder' ? 1 : 0);
}
function applySize() {
  const i = textSize();
  document.documentElement.style.fontSize = SIZES[i] + 'px';
  document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.size === i)));
  const range = document.getElementById('sizeRange'), name = document.getElementById('sizeName');
  if (range && typeof store !== 'undefined') { range.value = i; name.dataset.t = 'sz' + i; name.textContent = t('sz' + i); range.setAttribute('aria-valuetext', name.textContent); }
}
function setSize(i) { localStorage.setItem(sizeKey(), String(i)); applySize(); }
applySize();
