"""Saathi's call: a small rule-based state machine. No AI decides anything here.

The engine is pure Python with no web code, so the same rules can drive the browser call
now and a real phone call (Twilio) later. Each turn: elder text in, Saathi's next line out.

State is a plain dict so it can be stored as JSON between turns.
Every Saathi line is returned three ways: `latin` (Hinglish, for the screen and family),
`deva` (Devanagari, which Hindi voices read far more naturally) and `en` (English, for elders who chose English).
"""
import random
import re
import unicodedata

# Illustrative limits, not medical advice. A later step moves them into the health profile.
LIMITS = dict(sys_hi=160, dia_hi=100, sys_lo=90, dia_lo=60, sugar_hi=250, sugar_lo=70)

URGENT = ['chest', 'seene', 'seena', 'sine', 'saans', 'breath', 'behosh', 'gir gaya', 'gir gayi', 'fell', 'सीने', 'सांस', 'साँस', 'बेहोश', 'गिर गय']
ATTN = ['chakkar', 'dard', 'kamzori', 'ulti', 'bukhar', 'dizzy', 'pain', 'weak', 'चक्कर', 'दर्द', 'कमज़ोरी', 'कमजोरी', 'बुखार', 'उल्टी']
# More ways of naming a complaint: aches, tiredness, sleep, appetite, swelling, restlessness
ATTN += ['takleef', 'taklif', 'dikkat', 'soojan', 'sujan', 'swelling', 'ghabra', 'sir ghoom', 'sar ghoom', 'matha ghoom', 'sir bahut ghoom', 'thaka', 'thaki', 'thakan', 'tired',
         'jalan', 'akdan', 'khansi', 'khaansi', 'cough', 'zukam', 'jukam', 'nausea', 'headache', "can't sleep", "couldn't sleep",
         'तकलीफ', 'दिक्कत', 'सूजन', 'घबरा', 'सिर घूम', 'सर घूम', 'माथा घूम', 'थका', 'थकी', 'थकान', 'जलन', 'अकड़न', 'खांसी', 'खाँसी', 'जुकाम', 'ज़ुकाम']
# Here the "no" is the complaint itself: no sleep, no appetite
ATTN_LACK = re.compile(r'(neend|bhookh|bhook)\s+(\S+\s+)?(nahi|nahin|nhi)|(नींद|भूख)\s+(\S+\s+)?(नहीं|नही)')

# Numbness elsewhere (a leg that went to sleep) is a complaint, not an emergency
ATTN += ['sunn ho', 'sunn pad', 'jhanjhan', 'numb', 'सुन्न', 'झनझन']

# Heart and stroke warning signs that one keyword cannot name: chest, a numb arm or face, a crooked face,
# slurred speech, paralysis. "haath sunn nahi hai" is a denial, so a "no" right after the sign cancels it.
_END = r'[^\s,।.]*(?![^\s,।.])(?!\s+(?:\S+\s+)?(?:nahi|nahin|nhi|नहीं|नही))'   # rest of the word, not denied
_PART = r'(?:haath|hath|baazu|bazu|\barm\b|\bhand\b|\bmuh\b|munh|mooh|chehra|\bface\b|\bside\b|taraf|हाथ|बाज़ू|बाजू|मुँह|मुंह|चेहर|तरफ)'
SIGNS = re.compile(
    r'\b(?:chhati|chhaati|chaati|chati)\b|छाती'
    rf'|{_PART}.{{0,25}}?(?:\bsunn|\bnumb|सुन्न|jhanjhan|झनझन){_END}'
    r'|(?<!no )\bnumb(?:ness)?\s+(?:(?:in|on)\s+)?(?:(?:my|the|one|left|right)\s+)*(?:arm|hand|face|side)'
    rf'|(?:\bmuh\b|munh|mooh|chehra|\bface\b|मुँह|मुंह|चेहर).{{0,20}}?(?:tedh|\bteda|latak|crooked|droop|टे[ढढ़]|लटक){_END}'
    r'|(?:zubaa?n|zaban|jubaa?n|awaa?z|bolne|speech|ज़बान|जबान|ज़ुबान|जुबान|आवाज|आवाज़|बोलने).{0,20}?(?:ladkhad|atak|slur|ल[डड़]़?ख|अटक)'
    r'|slurred|lakwa|laqwa|लकवा|paraly')

# "I have no pain" is not a complaint. A symptom counts as denied only when the "no" follows it directly, and is not
# followed by a word that turns it round ("dard nahi ja raha": the pain is not going). Breathing and fainting are never
# treated as denied: "saans nahi aa rahi" is the emergency.
_SYM = (r'(?:dard|pain|chakkar|chakar|bukhar|bukhaar|ulti|kamzori|takleef|taklif|dikkat|soojan|sujan|khansi|jalan|ghabrahat|'
        r'दर्द|चक्कर|बुखार|बुख़ार|उल्टी|कमज़ोरी|कमजोरी|तकलीफ़|तकलीफ|दिक्कत|सूजन|खांसी|खाँसी|जलन|घबराहट)')
_WHERE = r'(?:(?:seene|seena|sine|chest|chhati|chaati|pet|sir|sar|ghutne|ghutno|kamar|सीने|सीना|छाती|पेट|सिर|सर|घुटने|घुटनों|कमर)\s+(?:mein|me|main|में|का|ka|ki|की)\s+)?'
DENIED = re.compile(
    rf'{_WHERE}(?:(?:koi|कोई)\s+)?{_SYM}\s+(?:(?:bhi|to|toh|भी|तो|वगैरह)\s+)?(?:nahi|nahin|nhi|nai|नहीं|नही)(?![a-zऀ-ॣ])'
    r'(?!\s+(?:kam|band|utar|utr|mit|chhod|chod|कम|बंद|उतर|मिट|छोड़|ja|jaa|jata|ruk|gaya|gayi|sah|seh|sehen|bardasht|jhel|जा|रुक|गया|गई|सह|सहा|सहन|बर्दाश्त|झेल))'
    r'|\b(?:no|not any|without|don\'t have any)\s+(?:chest\s+)?(?:pain|fever|dizziness|weakness|vomiting|cough|swelling)\b')

UNWELL = re.compile(r'(theek|thik|achha|accha)\s+(nahi|nahin|nai|nhi)|kharab|bimar|beemar|bemaar|unwell|\bsick\b|not\s+(feeling\s+)?(well|good|fine)|pareshan|bechain|ghabra|घबरा|ठीक\s+नहीं|ठीक\s+नही|खराब|बीमार|परेशान|अच्छा\s+नहीं|घबराहट|बेचैन')
FINE = re.compile(r'\b(theek|thik|achha|accha|badhiya|mast|fine|good|ok|okay|alright)\b|ठीक|अच्छा|बढ़िया|(?<![ऀ-ॿ])मस्त(?![ऀ-ॿ])')   # not the मस्त inside नमस्ते
YES = re.compile(r'\b(haan|han|haa|ha|yes|yeah|yep|ok|okay|sahi|theek|thik|ji|li|liya|le li|bhej|bhejo|send|right|correct|sure|took|taken|did)\b|हाँ|हां|ले ली|ली है|लिया|सही|ठीक|जी|भेज')
NO = re.compile(r'\b(nahi|nahin|nai|nhi|no|nope|bhool|bhul|not|none|neither|forgot|didn\'t|didnt|wrong)\b|नहीं|नही|नहि|भूल')
CLOSE = re.compile(r'\b(band|bas|khatam|end|bye|nahi|nahin|nhi|no|nope|nothing|enough|done|that\'s all|thats all)\b|नहीं|नही|बंद|बस|खत्म')
TOOK = re.compile(r'kha\s*(li|liya|chuk)|le\s*(liya|chuk)|\bho\s*(gaya|gayi|gai)\b|\bbilkul\b|of course|\b(had|have had) (it|them|my)\b|'
                  r'खा\s*(ली|लिया|चुक)|ले\s*(ली|लिया|चुक)|हो\s*(गया|गई)|बिल्कुल|बिलकुल')
DONE = re.compile(r'\b(li|liya|khayi|khaya|took|taken)\b|(?<![ऀ-ॿ])(ली|लिया|खाई|खाया)(?![ऀ-ॿ])')
FORGOT = re.compile(r'yaad\s+nahi\s+rah|याद\s+नहीं\s+रह|bhool|bhul|भूल|forgot')
UNSURE = re.compile(r'(pata|yaad)\s+(nahi|nahin|nhi)|(पता|याद)\s+(नहीं|नही)|(don\'?t|do not)\s+(know|remember)|not sure')
LATER = re.compile(r'baad\s+m(e|ein|ain)\b|thodi\s+der|\b(loong|lung|lenge|khaung|khaaung)|khane\s+ke\s+baad|\blater\b|'
                   r'बाद\s+में|थोड़ी\s+देर|लूंग|लूँग|लेंगे|खाऊंग|खाऊँग|खाने\s+के\s+बाद')
WHO = re.compile(r'(aap|tum|tu)\s+kaun|kaun\s+(ho|hai|bol)|who\s+(are\s+you|is\s+this)|(आप|तुम)\s+कौन|कौन\s+(हो|हैं|है|बोल)')
_KIN = r'(beta|beti|bete|bachch|ghar\s*wal|gharwal|parivar|parivaar|family|\bson\b|daughter|बेटा|बेटे|बेटी|बच्च|घर\s*वाल|परिवार)'
_RING = r'((phone|call|फोन|फ़ोन|कॉल)\s*(lagao|laga\s*d|karo|kar\s*d|karw|milao|करो|कर\s*द|लगा|मिला|करवा)|baat\s+kar(ni|na|wa)|बात\s+कर(नी|ना|वा))'
ASK_FAMILY = re.compile(rf'{_KIN}.*{_RING}|{_RING}.*{_KIN}|\b(call|phone)\s+my\s+(son|daughter|family)')
DOSE_Q = re.compile(r'\b(doctor|dose|kitni goli|do goli|extra|zyada)\b|डॉक्टर|कितनी गोली|ज़्यादा')
BOTH = re.compile(r'\b(dono|both)\b|दोनों|दोनो')
BP_W = re.compile(r'\b(bp|b p|pressure|blood pressure)\b|बीपी|बी पी|प्रेशर')
SUGAR_W = re.compile(r'\b(sugar|glucose)\b|शुगर|शक्कर')
# "Yes, I want to say something" without the something: Saathi then asks for it
WANT_TO_SAY = {'haan', 'han', 'haa', 'ha', 'yes', 'yeah', 'ji', 'ok', 'okay', 'sure', 'kuch', 'kehna', 'kahna', 'bolna',
               'batana', 'hai', 'hain', 'chahta', 'chahti', 'chahte', 'hoon', 'mujhe', 'aur', 'ek', 'baat', 'something',
               'i', 'want', 'to', 'say', 'have', 'there', 'is', 'one', 'more', 'thing', 'please',
               'main', 'mai', 'hu', 'hun', 'tha', 'thi', 'to', 'ki', 'kehni', 'bolni', 'batani', 'bolu', 'bolun', 'kahun', 'chahunga', 'chahungi',
               'हाँ', 'हां', 'जी', 'कुछ', 'कहना', 'बोलना', 'बताना', 'है', 'हैं', 'चाहता', 'चाहती', 'चाहते', 'हूँ', 'मुझे', 'और', 'एक', 'बात',
               'मैं', 'मै', 'हूं', 'हु', 'था', 'थी', 'तो', 'कि', 'कहनी', 'बोलनी', 'बतानी', 'बोलूं', 'बोलूँ', 'कहूं', 'कहूँ', 'चाहूंगा', 'चाहूँगा', 'चाहूंगी', 'चाहूँगी',
               # "let me speak", "listen to me once"
               'hum', 'hume', 'humein', 'hamein', 'aap', 'aapko', 'meri', 'mera', 'mere', 'bolne', 'kehne', 'kahne', 'batane', 'suniye',
               'suno', 'sunna', 'sun', 'lijiye', 'dijiye', 'sahi', 'baar', 'zara', 'ruko', 'rukiye', 'listen', 'me', 'tell', 'you', 'let',
               'हम', 'हमें', 'हमे', 'आप', 'आपको', 'मेरी', 'मेरा', 'मेरे', 'बोलने', 'कहने', 'बताने', 'सुनिए', 'सुनो', 'सुनना', 'सुन',
               'लीजिए', 'दीजिए', 'सही', 'बार', 'ज़रा', 'जरा', 'रुको', 'रुकिए'}
WANT = re.compile(r'kehna|kahna|bolna|bolne|batana|batane|kehne|sun|say|tell|listen|कहना|कहने|बोलना|बोलने|बताना|बताने|सुन')
# "you can end the call": these words plus a "no/enough" word mean the elder is done
CLOSE_WORDS = {'band', 'kar', 'karo', 'kardo', 'kijiye', 'dijiye', 'do', 'call', 'sakte', 'sakti', 'ho', 'theek', 'thik', 'khatam',
               'bye', 'end', 'the', 'it', 'that', 'thats', 's', 'm', 't', 'all', 'want', 'enough', 'done', 'abhi', 'ab', 'aaj', 'ke', 'liye', 'dhanyavaad', 'shukriya',
               'thanks', 'thank', 'बंद', 'कर', 'करो', 'कीजिए', 'दो', 'कॉल', 'सकते', 'सकती', 'हो', 'ठीक', 'खत्म', 'ख़त्म', 'अभी', 'अब',
               'आज', 'के', 'लिए', 'धन्यवाद', 'शुक्रिया'}
NOTHING = {'nahi', 'nahin', 'nhi', 'nai', 'no', 'kuch', 'bas', 'nothing', 'never', 'mind', 'नहीं', 'नही', 'कुछ', 'बस'}
# The elder clearly wants to stop: "call band kar do", "बंद कर दीजिए", "phone rakh do", "bye", "bas itna hi".
# Checked first at the end of the call, so no wording ("मैंने बोला call बंद कर दे") is ever saved as a message.
END = re.compile(r'(band|khatam|khatm|end|cut)\s*(kar|kardo|karo|kijiye|ho)|\b(bye|goodbye|alvida)\b|phone\s*rakh|'
                 r'bas\s*(itna\s*hi|ho\s*gaya)\b|\b(end|hang up|stop)\s*(the\s*)?call\b|that\'?s all|nothing else|'
                 r'(बंद|ख़त्म|खत्म|काट)\s*(कर|करो|करें|हो)|(फोन|फ़ोन)\s*रख|अलविदा|(?<![ऀ-ॿ])बाय(?![ऀ-ॿ])|बस\s*(इतना\s*ही|हो\s*गया)')
MAX_EXTRA = 5   # messages at the end of a call before Saathi says goodbye on its own
FILL = {'boliye', 'bolo', 'sharma', 'ji', 'namaste', 'haan', 'han', 'hello', 'hi', 'ok', 'okay', 'saathi', 'sathi', 'हाँ', 'हां', 'जी', 'नमस्ते', 'साथी'}

# The elder sounds hurt or low: wanting to die, being ill-treated, loneliness, being cheated.
# Saathi only comforts and asks them to talk to someone close. Word matching, so it will miss some ways of saying it.
DISTRESS = re.compile(
    r"(marna|mar\s*jana|mar\s*jaana)\s*(chaht|hai)|mar\s*ja(u|oo)n|(jeene|jine)\s*(ka|ki)\s*(man|mann|dil|ichha|iccha)\s*(nahi|nahin|nhi)|"
    r"khudkushi|aatmahatya|atmahatya|suicide|(end|take)\s+my\s+life|want\s+to\s+die|kill\s+myself|(don'?t|not)\s+want\s+to\s+live|"
    r"mujhe\s+(\w+\s+)?(maar|mar[td]|peet|pit)|(maarta|maarti|maarte|peet?ta|peet?ti)\s+(hai|hain)|gaali\s*(de|det)|"
    r"khana\s+(nahi|nahin|nhi)\s+(de|det)|ghar\s+se\s+nikal|(hits?|beats?|abuses?|hurts?|shouts?\s+at|yells?\s+at)\s+me\b|"
    r"akelapan|(akela|akeli)\s+(lag|hoon|hun|pad|mehsoos|feel)|lonely|(feel|am|i'm)\s+(\w+\s+)?alone|rona\s+aa|crying|"
    r"\botp\b|paise\s+(kat|chale\s+gaye|nikal\s+gaye)|dhokha|\bfraud\b|\bscam|thag\s*(liya|gaya|gayi)|cheated\s+me|"
    r"मरना\s*चाह|मर\s*जाना\s*चाह|मर\s*जा(ऊँ|ऊं)|जीने\s*का\s*(मन|दिल)\s*नहीं|आत्महत्या|खुदकुशी|ख़ुदकुशी|"
    r"मुझे\s+(\S+\s+)?(मार|पीट)|(मारता|मारती|मारते|पीटता|पीटती|पीटते)\s*(है|हैं)|गाली\s*(दे|देत)|खाना\s*नहीं\s*दे|घर\s*से\s*निकाल|"
    r"अकेलापन|(अकेला|अकेली)\s*(लग|हूँ|हूं|पड़|महसूस)|रोना\s*आ|ओटीपी|पैसे\s*(कट|निकल\s*गए|चले\s*गए)|धोखा|ठग\s*(लिया|गया|गई)")

DEVA_DIGITS = str.maketrans('०१२३४५६७८९', '0123456789')

# Saathi's fixed sentences: key -> (Hinglish, Devanagari, English)
P = {
    'who': ('Main Saathi hoon, aapka haal poochhne wala saathi. Ek computer, koi insaan nahi.',
            'मैं साथी हूँ, आपका हाल पूछने वाला साथी। एक कंप्यूटर, कोई इंसान नहीं।', "I'm Saathi, here to ask how you are. I'm a computer, not a person."),
    'ask_family': ('Ghar walon ko bata diya jayega ki aap baat karna chahte hain.', 'घर वालों को बता दिया जाएगा कि आप बात करना चाहते हैं।',
                   "Your family will be told that you want to talk."),
    'later': ('Theek hai, le lijiyega.', 'ठीक है, ले लीजिएगा।', "Alright, please do take it."),
    'hello': ('Main Saathi hoon. Aaj aap kaise hain?', 'मैं साथी हूँ। आज आप कैसे हैं?', "I'm Saathi. How are you today?"),
    'noted': ('Theek hai, maine note kar liya.', 'ठीक है, मैंने नोट कर लिया।', "Okay, I've noted that."),
    'noted_ok': ('Achha, maine note kar liya.', 'अच्छा, मैंने नोट कर लिया।', "Alright, I've noted that."),
    'family_told': ('Ghar walon ko bata diya jayega.', 'घर वालों को बता दिया जाएगा।', "Your family will be told."),
    'worried': ('Ye sunkar chinta hui. Kya takleef hai? Thoda bataiye.', 'ये सुनकर चिंता हुई। क्या तकलीफ़ है? थोड़ा बताइए।', "I'm sorry to hear that. What is the trouble? Tell me a little."),
    'since': ('Ye kab se ho raha hai?', 'ये कब से हो रहा है?', "Since when has this been happening?"),
    'clarify': ('Thoda aur bataiye, aap kaisa mehsoos kar rahe hain?', 'थोड़ा और बताइए, आप कैसा महसूस कर रहे हैं?', "Tell me a little more, how are you feeling?"),
    'see_doctor': ('Doctor ko dikha lijiye.', 'डॉक्टर को दिखा लीजिए।', "Please see a doctor."),
    'advice': ('Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye.', 'कृपया तुरंत डॉक्टर को दिखाइए, ज़रूरत हो तो 112 पर कॉल कीजिए।', "Please see a doctor right away, and call 112 if you need to."),
    'med': ('Aapne aaj ki dawai li?', 'आपने आज की दवाई ली?', "Did you take your medicine today?"),
    'which': ('Aaj BP ya sugar check kiya? BP, sugar, dono, ya nahi boliye.', 'आज बी पी या शुगर चेक किया? बी पी, शुगर, दोनों, या नहीं बोलिए।', "Did you check your BP or sugar today? Say BP, sugar, both, or no."),
    'ask_bp': ('BP kitna aaya? Upar wala aur neeche wala number bataiye.', 'बी पी कितना आया? ऊपर वाला और नीचे वाला नंबर बताइए।', "What was your BP? Tell me the top number and the bottom number."),
    'ask_sugar': ('Sugar kitni aayi?', 'शुगर कितनी आई?', "What was your sugar?"),
    'ask_bp_low': ('Aur neeche wala number?', 'और नीचे वाला नंबर?', "And the bottom number?"),
    'is_right': ('Sahi hai?', 'सही है?', "Is that right?"),
    'bad_number': ('Ye number theek nahi lag raha. Phir se boliye.', 'ये नंबर ठीक नहीं लग रहा। फिर से बोलिए।', "That number doesn't seem right. Please say it again."),
    'say_again_reading': ('Theek hai, sahi reading phir se bataiye.', 'ठीक है, सही रीडिंग फिर से बताइए।', "Okay, please tell me the right reading again."),
    'yes_or_no': ('Haan ya nahi boliye.', 'हाँ या नहीं बोलिए।', "Please say yes or no."),
    'sorry': ('Maaf kijiye, phir se boliye.', 'माफ़ कीजिए, फिर से बोलिए।', "Sorry, please say that again."),
    'skip': ('Koi baat nahi, aage badhte hain.', 'कोई बात नहीं, आगे बढ़ते हैं।', "That's okay, let's move on."),
    'ask_doctor': ('Ye doctor se poochhna theek rahega.', 'ये डॉक्टर से पूछना ठीक रहेगा।', "It would be best to ask your doctor about that."),
    'more': ('Kya aap kuch aur kehna chahte hain, ya call band kar doon?', 'क्या आप कुछ और कहना चाहते हैं, या कॉल बंद कर दूँ?', "Is there anything else you want to say, or shall I end the call?"),
    'tell_me': ('Ji haan, boliye, kya bolna hai aapko?', 'जी हाँ, बोलिए, क्या बोलना है आपको?', "Yes, go ahead, what would you like to say?"),
    'more_again': ('Kuch aur kehna chahte hain, ya call band kar doon?', 'कुछ और कहना चाहते हैं, या कॉल बंद कर दूँ?', "Anything else you'd like to say, or shall I end the call?"),
    'listening': ('Boliye, main sun raha hoon.', 'बोलिए, मैं सुन रहा हूँ।', "Go ahead, I'm listening."),
    'bye': ('Kal phir baat karenge. Apna khayal rakhiye.', 'कल फिर बात करेंगे। अपना ख़याल रखिए।', "We'll talk again tomorrow. Take care of yourself."),
    'comfort': ('Ye sunkar mujhe bahut dukh hua. Aap akele nahi hain. Kisi apne se, jis par aap bharosa karte hain, aaj hi baat kijiye.',
                'ये सुनकर मुझे बहुत दुख हुआ। आप अकेले नहीं हैं। किसी अपने से, जिस पर आप भरोसा करते हैं, आज ही बात कीजिए।',
                "I'm so sorry to hear that. You are not alone. Please talk to someone close to you, someone you trust, today."),
    'hear_me': ('kya aap sun pa rahe hain?','क्या आप सुन पा रहे हैं?', "can you hear me?"),
    'help_ask': ('aap ghar walon ko kya batana chahte hain?', 'आप घर वालों को क्या बताना चाहते हैं?', "what would you like to tell your family?"),
    'send_it': ('Ghar walon ko bhej doon?', 'घर वालों को भेज दूँ?', "Shall I send it to your family?"),
    'help_again': ('Theek hai, phir se boliye. Aap kya batana chahte hain?', 'ठीक है, फिर से बोलिए। आप क्या बताना चाहते हैं?', "Okay, please say it again. What would you like to tell them?"),
    'help_sent': ('Theek hai, maine ghar walon ko bhej diya.', 'ठीक है, मैंने घर वालों को भेज दिया।', "Okay, I've sent it to your family."),
    'not_emergency': ('Ye emergency seva nahi hai. Zaroorat ho to 112 par call kijiye.', 'ये इमरजेंसी सेवा नहीं है। ज़रूरत हो तो 112 पर कॉल कीजिए।', "This isn't an emergency service. If you need help urgently, call 112."),
}

# Other ways of saying the everyday lines, so a daily call does not sound like a recording. Safety lines (emergency,
# comfort, doctor, "not an emergency service") are deliberately left out: they are always said the same way.
# Every wording must ask for the same thing, so the answer is understood exactly as before.
MORE = {
    'hello': [('Main Saathi hoon. Aaj tabiyat kaisi hai?', 'मैं साथी हूँ। आज तबीयत कैसी है?', "I'm Saathi. How is your health today?"),
              ('Main aapka Saathi. Aaj kaisa lag raha hai?', 'मैं आपका साथी। आज कैसा लग रहा है?', "It's your Saathi. How are you feeling today?"),
              ('Saathi bol raha hoon. Sab theek hai na aaj?', 'साथी बोल रहा हूँ। सब ठीक है न आज?', "Saathi here. Is everything alright today?"),
              ('Main Saathi. Bataiye, aaj ka din kaisa hai?', 'मैं साथी। बताइए, आज का दिन कैसा है?', "This is Saathi. Tell me, how is your day?")],
    'noted': [('Ji, samajh gaya.', 'जी, समझ गया।', "Alright, I understand."),
              ('Achha, likh liya hai.', 'अच्छा, लिख लिया है।', "Okay, I've written it down."),
              ('Theek hai ji.', 'ठीक है जी।', "Okay.")],
    'noted_ok': [('Ye sunkar achha laga.', 'ये सुनकर अच्छा लगा।', "Good to hear that."),
                 ('Bahut badhiya.', 'बहुत बढ़िया।', "That's lovely."),
                 ('Chaliye, ye achhi baat hai.', 'चलिए, ये अच्छी बात है।', "That's good.")],
    'family_told': [('Main ghar walon ko bata doonga.', 'मैं घर वालों को बता दूँगा।', "I'll let your family know."),
                    ('Ye baat ghar walon tak pahunch jayegi.', 'ये बात घर वालों तक पहुँच जाएगी।', "Your family will hear about this.")],
    'worried': [('Oh, ye theek nahi. Kya ho raha hai, thoda bataiye.', 'ओह, ये ठीक नहीं। क्या हो रहा है, थोड़ा बताइए।', "Oh, that's not good. Tell me a little about what's happening."),
                ('Mujhe aapki fikr hui. Kya pareshani hai?', 'मुझे आपकी फ़िक्र हुई। क्या परेशानी है?', "That worries me. What is bothering you?")],
    'since': [('Ye pareshani kab se hai?', 'ये परेशानी कब से है?', "How long have you had this trouble?"),
              ('Kab se aisa lag raha hai?', 'कब से ऐसा लग रहा है?', "Since when have you felt like this?")],
    'clarify': [('Zara khul kar bataiye, tabiyat kaisi hai?', 'ज़रा खुल कर बताइए, तबीयत कैसी है?', "Tell me a bit more, how is your health?"),
                ('Aaj aap theek hain, ya koi takleef hai?', 'आज आप ठीक हैं, या कोई तकलीफ़ है?', "Are you alright today, or is something troubling you?")],
    'med': [('Aaj ki dawai ho gayi?', 'आज की दवाई हो गई?', "Have you had today's medicine?"),
            ('Aur dawai? Aaj le li aapne?', 'और दवाई? आज ले ली आपने?', "And your medicine? Have you taken it today?"),
            ('Dawai samay par li aaj?', 'दवाई समय पर ली आज?', "Did you take your medicine on time today?")],
    'which': [('BP ya sugar naapa aaj? BP, sugar, dono, ya nahi?', 'बी पी या शुगर नापा आज? बी पी, शुगर, दोनों, या नहीं?', "Did you measure BP or sugar today? BP, sugar, both, or no?"),
              ('Aaj koi jaanch ki? BP, sugar, dono, ya nahi boliye.', 'आज कोई जाँच की? बी पी, शुगर, दोनों, या नहीं बोलिए।', "Any check today? Say BP, sugar, both, or no.")],
    'ask_bp': [('BP ki reading kya thi? Dono number bataiye.', 'बी पी की रीडिंग क्या थी? दोनों नंबर बताइए।', "What was the BP reading? Tell me both numbers.")],
    'ask_sugar': [('Sugar ki reading kya thi?', 'शुगर की रीडिंग क्या थी?', "What did the sugar reading say?")],
    'more': [('Aur koi baat batani hai, ya call band karoon?', 'और कोई बात बतानी है, या कॉल बंद करूँ?', "Anything more to tell me, or shall I close the call?"),
             ('Kuch aur dil mein hai? Nahi to main call band kar deta hoon.', 'कुछ और दिल में है? नहीं तो मैं कॉल बंद कर देता हूँ।', "Anything else on your mind? If not, I'll end the call.")],
    'more_again': [('Aur kuch? Ya ab call rakh doon?', 'और कुछ? या अब कॉल रख दूँ?', "Anything else? Or shall I hang up now?"),
                   ('Koi aur baat hai, ya call band karoon?', 'कोई और बात है, या कॉल बंद करूँ?', "Is there anything else, or shall I close the call?")],
    'listening': [('Ji, boliye, main sun raha hoon.', 'जी, बोलिए, मैं सुन रहा हूँ।', "Yes, please speak, I'm listening."),
                  ('Aaram se bataiye.', 'आराम से बताइए।', "Take your time and tell me.")],
    'sorry': [('Maaf kijiye, main samajh nahi paaya. Ek baar aur?', 'माफ़ कीजिए, मैं समझ नहीं पाया। एक बार और?', "Sorry, I didn't catch that. Once more?"),
              ('Zara phir se kahiye.', 'ज़रा फिर से कहिए।', "Could you say that again?")],
    'skip': [('Chaliye, ise rehne dete hain.', 'चलिए, इसे रहने देते हैं।', "Let's leave that one."),
             ('Koi dikkat nahi, agli baat karte hain.', 'कोई दिक्कत नहीं, अगली बात करते हैं।', "No problem, let's go to the next thing.")],
    'bye': [('Achha, kal milte hain. Apna khayal rakhiye.', 'अच्छा, कल मिलते हैं। अपना ख़याल रखिए।', "Alright, talk tomorrow. Take care."),
            ('Aaj ke liye itna hi. Apna dhyan rakhiye.', 'आज के लिए इतना ही। अपना ध्यान रखिए।', "That's all for today. Look after yourself."),
            ('Theek hai, kal phir call karoonga. Dhyan rakhiye.', 'ठीक है, कल फिर कॉल करूँगा। ध्यान रखिए।', "Okay, I'll call again tomorrow. Take care.")],
}

QUESTION_FOR = {'feel': 'clarify', 'detail': 'worried', 'since': 'since', 'med': 'med', 'which': 'which', 'more': 'more',
                'more_say': 'tell_me'}


# ---------- small helpers ----------
def norm(text):
    return ' '.join(text.translate(DEVA_DIGITS).lower().split())


def words(t):
    return [w for w in re.split(r'[^a-z0-9ऀ-ॣ०-ॿ]+', t) if w]   # "।" splits words too


def has_any(t, keys):
    return any(k in t for k in keys)


def heard(t):
    """The answer without the symptoms they said they do NOT have."""
    return ' '.join(DENIED.sub(' ', t).split())


def is_urgent(t):
    return has_any(t, URGENT) or bool(SIGNS.search(t))


def is_complaint(t):
    return has_any(t, ATTN) or bool(ATTN_LACK.search(t))


# ---------- numbers said in words ----------
# Speech-to-text often writes "एक सौ पचास" or "ek sau pachas" instead of 150. Every Hindi number up to 99 has its own
# word, so they are listed: position in the string = value. Devanagari is compared without the nukta or chandrabindu.
def _plain(w):
    return unicodedata.normalize('NFD', w).replace('़', '').replace('ँ', 'ं')


_HINDI = ('शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस '
          'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस '
          'चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ '
          'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी '
          'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे')
NUM_WORDS = {_plain(w): n for n, w in enumerate(_HINDI.split())}
for n, spellings in {
        1: 'ek one', 2: 'do two', 3: 'teen three', 4: 'char chaar four', 5: 'paanch panch five', 6: 'chhe chhah six छः छे', 7: 'saat seven',
        8: 'aath eight', 9: 'nau nine', 10: 'das ten', 11: 'gyarah eleven', 12: 'barah twelve', 13: 'terah thirteen',
        14: 'chaudah fourteen', 15: 'pandrah fifteen', 16: 'solah sixteen', 17: 'satrah seventeen', 18: 'atharah eighteen',
        19: 'unnis nineteen', 20: 'bees bis twenty', 25: 'pachees pachis', 30: 'tees thirty', 35: 'paintees', 40: 'chalis chaalis forty',
        45: 'paintalis', 50: 'pachas pachaas fifty', 55: 'pachpan', 60: 'saath sath sixty', 65: 'painsath', 70: 'sattar seventy',
        75: 'pachattar pachhattar', 80: 'assi eighty', 85: 'pachasi', 90: 'nabbe navve ninety', 95: 'pachanve पंचानवे', 110: '', 0: ''}.items():
    NUM_WORDS.update({_plain(w): n for w in spellings.split()})
HUNDRED = {'sau', 'hundred', _plain('सौ')}
HUNDRED_AFTER_UNIT = {'so', _plain('सो')}                       # "ek so pachas"; on its own it means sleep
HALVES = {'dedh': 150, 'derh': 150, 'dhai': 250, _plain('डेढ़'): 150, _plain('ढाई'): 250, 'sava': 125, _plain('सवा'): 125}
ENGLISH_NUM = set('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety'.split())


def digits(t):
    """'ek sau pachas by nabbe' -> '150 by 90'. Words that are not numbers stay as they are."""
    ws = [w for w in re.split(r'[\s,।.?!]+|(?<=[a-z])-(?=[a-z])', t) if w]
    keys = [_plain(w) for w in ws]
    out, i = [], 0
    while i < len(ws):
        k, nxt = keys[i], keys[i + 1] if i + 1 < len(ws) else ''
        value = NUM_WORDS.get(k)
        if k == 'saath' and len(ws) > 1 and (i == 0 or keys[i - 1] not in HUNDRED | {'by', 'over', 'bata'}):
            value = None                                          # "ke saath" means "with", not sixty
        start, total = i, None
        if k in HALVES and nxt in HUNDRED | HUNDRED_AFTER_UNIT:   # डेढ़ सौ
            total, i = HALVES[k], i + 2
        elif k in HUNDRED or (value is not None and 0 < value < 10 and nxt in HUNDRED | HUNDRED_AFTER_UNIT) \
                or (k.isdigit() and len(k) == 1 and nxt in HUNDRED):
            hundreds = 1 if k in HUNDRED else int(k) if k.isdigit() else value
            total, i = hundreds * 100, i + (1 if k in HUNDRED else 2)
            if i < len(ws) and keys[i] == 'and':
                i += 1
        elif value in (1, 2) and k in ENGLISH_NUM and nxt in ENGLISH_NUM and NUM_WORDS[nxt] >= 10:
            total, i = value * 100, i + 1                         # "one forty"
        if total is not None:
            rest = NUM_WORDS.get(keys[i]) if i < len(ws) else None
            if rest is not None and 0 < rest < 100:
                total, i = total + rest, i + 1
                if 20 <= rest < 100 and rest % 10 == 0 and i < len(ws) and ws[i - 1] in ENGLISH_NUM \
                        and keys[i] in ENGLISH_NUM and 0 < NUM_WORDS[keys[i]] < 10:
                    total, i = total + NUM_WORDS[keys[i]], i + 1
            out.append(str(total))
            continue
        if value is not None and value >= 20 and k in ENGLISH_NUM and nxt in ENGLISH_NUM and 0 < NUM_WORDS[nxt] < 10:
            value, i = value + NUM_WORDS[nxt], i + 1              # "ninety five"
        out.append(str(value) if value is not None else ws[start])
        i += 1
    return ' '.join(out)


def parse_reading(t, expect=None):
    """BP like '140 over 90', '140/90', '140 by 90'; sugar like '110' or 'sugar 110'."""
    t = digits(t)
    nums = [int(n) for n in re.findall(r'\d{2,3}', t)]
    if not nums:
        return None
    if expect == 'sugar' or (SUGAR_W.search(t) and len(nums) == 1):
        v = nums[0]
        return dict(type='sugar', v=v) if 20 <= v <= 600 else dict(type='invalid')
    if len(nums) >= 2:
        s, d = nums[:2]
        return dict(type='bp', s=s, d=d) if 60 <= s <= 300 and 30 <= d <= 200 and s > d else dict(type='invalid')
    return dict(type='invalid') if expect == 'bp' else None


def fmt(r):
    return f"BP {r['s']} over {r['d']}" if r['type'] == 'bp' else f"sugar {r['v']}"


# Hinglish words in Roman letters, for the Hindi voice. Hindi voices read Devanagari; given Roman letters
# they guess, and "goli" can come out as "gaali". Medicine names and typed messages go through this
# before they are spoken. Words not in the list (names, rare words) stay as they are.
DEVA_WORDS = {
    # medicine
    'goli': 'गोली', 'goliyan': 'गोलियाँ', 'golia': 'गोलियाँ', 'dawai': 'दवाई', 'dawa': 'दवा', 'davai': 'दवाई', 'dawaai': 'दवाई',
    'dawaiyan': 'दवाइयाँ', 'tablet': 'टैबलेट', 'tablets': 'टैबलेट', 'capsule': 'कैप्सूल', 'syrup': 'सिरप', 'insulin': 'इंसुलिन',
    'inhaler': 'इनहेलर', 'drops': 'ड्रॉप्स', 'injection': 'इंजेक्शन', 'bp': 'बी पी', 'sugar': 'शुगर', 'pressure': 'प्रेशर',
    'thyroid': 'थायरॉइड', 'vitamin': 'विटामिन', 'calcium': 'कैल्शियम', 'heart': 'हार्ट', 'cholesterol': 'कोलेस्ट्रॉल',
    'aadhi': 'आधी', 'ek': 'एक', 'do': 'दो', 'teen': 'तीन', 'wali': 'वाली', 'wala': 'वाला', 'wale': 'वाले',
    'subah': 'सुबह', 'shaam': 'शाम', 'sham': 'शाम', 'raat': 'रात', 'dopahar': 'दोपहर', 'khana': 'खाना', 'khane': 'खाने',
    'baad': 'बाद', 'pehle': 'पहले', 'pahle': 'पहले', 'khali': 'ख़ाली', 'pet': 'पेट',
    # little words
    'ki': 'की', 'ka': 'का', 'ke': 'के', 'ko': 'को', 'se': 'से', 'mein': 'में', 'me': 'में', 'par': 'पर', 'aur': 'और',
    'hai': 'है', 'hain': 'हैं', 'ho': 'हो', 'hoon': 'हूँ', 'tha': 'था', 'thi': 'थी', 'gaya': 'गया', 'gayi': 'गई', 'gai': 'गई',
    'liye': 'लिए', 'kya': 'क्या', 'kab': 'कब', 'ab': 'अब', 'abhi': 'अभी', 'aaj': 'आज', 'kal': 'कल', 'jaldi': 'जल्दी',
    'thoda': 'थोड़ा', 'thodi': 'थोड़ी', 'bahut': 'बहुत', 'zyada': 'ज़्यादा', 'kam': 'कम', 'nahi': 'नहीं', 'nahin': 'नहीं',
    'haan': 'हाँ', 'theek': 'ठीक', 'thik': 'ठीक', 'please': 'प्लीज़', 'mujhe': 'मुझे', 'main': 'मैं', 'mera': 'मेरा',
    'meri': 'मेरी', 'mere': 'मेरे', 'aap': 'आप', 'tum': 'तुम', 'koi': 'कोई', 'kuch': 'कुछ', 'sab': 'सब',
    # everyday
    'khatam': 'ख़त्म', 'le': 'ले', 'lena': 'लेना', 'leni': 'लेनी', 'aana': 'आना', 'aao': 'आओ', 'aaiye': 'आइए', 'karna': 'करना',
    'karo': 'करो', 'call': 'कॉल', 'beta': 'बेटा', 'beti': 'बेटी', 'maa': 'माँ', 'mummy': 'मम्मी', 'papa': 'पापा',
    'ghar': 'घर', 'doctor': 'डॉक्टर', 'hospital': 'हॉस्पिटल', 'medicine': 'मेडिसिन', 'paani': 'पानी', 'pani': 'पानी',
    'chai': 'चाय', 'dard': 'दर्द', 'sar': 'सर', 'chakkar': 'चक्कर', 'bukhar': 'बुख़ार', 'kamzori': 'कमज़ोरी',
    'neend': 'नींद', 'khansi': 'खाँसी', 'saans': 'साँस', 'ghutne': 'घुटने', 'kamar': 'कमर',
}


def to_deva(text):
    """Swap the Hinglish words we know for Devanagari, keeping everything else (and the punctuation) as it is."""
    return re.sub(r"[A-Za-z]+", lambda m: DEVA_WORDS.get(m.group(0).lower(), m.group(0)), text)


def fmt_deva(r):
    return f"बी पी {r['s']} ओवर {r['d']}" if r['type'] == 'bp' else f"शुगर {r['v']}"


def out_of_range(r, L=LIMITS):
    if r['type'] == 'bp':
        return r['s'] > L['sys_hi'] or r['d'] > L['dia_hi'] or r['s'] < L['sys_lo'] or r['d'] < L['dia_lo']
    return r['v'] > L['sugar_hi'] or r['v'] < L['sugar_lo']


def raise_level(st, level):
    order = ['routine', 'attention', 'urgent']
    if order.index(level) > order.index(st['level']):
        st['level'] = level


# ---------- building Saathi's line ----------
class Line:
    def __init__(self):
        self.latin, self.deva, self.en, self.parts = [], [], [], []
        self.keys = []

    def add(self, key):
        la, de, en = P[key]
        self.latin.append(la); self.deva.append(de); self.en.append(en); self.parts.append((la, de, en))
        self.keys.append(key)
        return self

    def raw(self, la, de, en=None):
        en = en if en is not None else la
        self.latin.append(la); self.deva.append(de); self.en.append(en); self.parts.append((la, de, en))
        self.keys.append(None)
        return self

    def vary(self, st):
        """Swap each everyday line for its next wording: a different start in every call, and no repeat within one."""
        for i, key in enumerate(self.keys):
            if key not in MORE:
                continue
            ways = [P[key], *MORE[key]]
            used = st.setdefault('used', {})
            la, de, en = ways[(st.get('vary', 0) + used.get(key, 0)) % len(ways)]
            used[key] = used.get(key, 0) + 1
            self.latin[i], self.deva[i], self.en[i], self.parts[i] = la, de, en, (la, de, en)
        return self

    def out(self):
        return dict(latin=' '.join(self.latin), deva=' '.join(self.deva), en=' '.join(self.en), parts=self.parts)


# ---------- memory: follow up on what the elder said last time ----------
# "Mera BP kal se badha hua hai" today -> tomorrow: "Kal aapne bataya tha ki aapka BP badha hua tha. Aaj BP kaisa hai?"
# Each topic: (words in the elder's answer, what Saathi remembers, the follow-up question). (Hinglish, Devanagari, English)
HIGH, LOW = r'badh|badha|zyada|jyada|high|बढ़|बढ|ज़्यादा|ज्यादा|हाई', r'\bkam\b|low|कम|लो\b'
ASK_NOW = ('Ab kaisa lag raha hai?', 'अब कैसा लग रहा है?', 'How are you feeling now?')
TOPICS = [
    ('bp', r'\bbp\b|बीपी|बी पी|blood ?pressure|ब्लड प्रेशर|pressure|प्रेशर', None, ('Aaj BP kaisa hai?', 'आज बीपी कैसा है?', 'How is it today?')),
    ('sugar', r'sugar|शुगर|शूगर|diabetes', None, ('Aaj sugar kaisi hai?', 'आज शुगर कैसी है?', 'How is it today?')),
    ('fever', r'bukhar|बुखार|fever|temperature', ('aapko bukhar tha', 'आपको बुखार था', 'you had a fever'), ASK_NOW),
    ('head', r'(sir|sar)\s*(mein|me|में)?\s*dard|सिर\s*(में)?\s*दर्द|सर\s*(में)?\s*दर्द|headache', ('aapke sir mein dard tha', 'आपके सिर में दर्द था', 'you had a headache'), ASK_NOW),
    ('cough', r'khansi|khaansi|zukam|jukam|खांसी|खाँसी|ज़ुकाम|जुकाम|cough|cold', ('aapko khansi-zukam tha', 'आपको खाँसी-ज़ुकाम था', 'you had a cough and cold'), ASK_NOW),
    ('dizzy', r'chakkar|चक्कर|dizz', ('aapko chakkar aa rahe the', 'आपको चक्कर आ रहे थे', 'you were feeling dizzy'), ASK_NOW),
    ('weak', r'kamzori|kamjori|कमज़ोरी|कमजोरी|weak', ('aapko kamzori lag rahi thi', 'आपको कमज़ोरी लग रही थी', 'you were feeling weak'), ASK_NOW),
    ('sleep', r'neend|नींद|sleep', ('aapko neend ki pareshani thi', 'आपको नींद की परेशानी थी', "you weren't sleeping well"), ASK_NOW),
    ('pain', r'dard|दर्द|pain|ache', ('aapko dard tha', 'आपको दर्द था', 'you were in pain'), ASK_NOW),
]
TOPIC_WORDS = {tp: words for tp, words, _, _ in TOPICS}
UNWELL_THEN = ('aap theek mehsoos nahi kar rahe the', 'आप ठीक महसूस नहीं कर रहे थे', "you weren't feeling well")
WHEN = {0: ('Pichhli baat mein', 'पिछली बात में', 'Earlier today'), 1: ('Kal', 'कल', 'Yesterday')}
LAST_TIME = ('Pichhli baar', 'पिछली बार', 'Last time')


def _direction(text, topic):
    """BP/sugar said in words: high, low, or just 'a problem'."""
    t = text.lower()
    up, down = re.search(HIGH, t), re.search(LOW, t)
    name = ('BP', 'बीपी', 'BP') if topic == 'bp' else ('sugar', 'शुगर', 'sugar')
    if up and not down:
        return (f'aapka {name[0]} badha hua tha', f'आपका {name[1]} बढ़ा हुआ था', f'your {name[2]} was high')
    if down and not up:
        return (f'aapka {name[0]} kam tha', f'आपका {name[1]} कम था', f'your {name[2]} was low')
    return (f'aapke {name[0]} mein pareshani thi', f'आपके {name[1]} में परेशानी थी', f'you had a problem with your {name[2]}')


def remember(st, days_ago):
    """From a finished check-in (its state), the one thing worth asking about next time, or None.
    Out-of-limit readings first (exact numbers), then what the elder said was wrong, then a missed medicine."""
    if not st or st.get('kind') != 'checkin' or days_ago > 3:
        return None
    for r in st.get('readings') or []:
        if r.get('out_of_range'):
            if r['type'] == 'bp':
                high = r['s'] > LIMITS['sys_hi'] or r['d'] > LIMITS['dia_hi']
                said = (f"aapka BP {r['s']} over {r['d']} tha, jo {'zyada' if high else 'kam'} tha",
                        f"आपका बी पी {r['s']} ओवर {r['d']} था, जो {'ज़्यादा' if high else 'कम'} था",
                        f"your BP was {r['s']} over {r['d']}, which was {'high' if high else 'low'}")
                return dict(topic='bp', said=said, ask=TOPICS[0][3], days_ago=days_ago)
            high = r['v'] > LIMITS['sugar_hi']
            said = (f"aapki sugar {r['v']} thi, jo {'zyada' if high else 'kam'} thi",
                    f"आपकी शुगर {r['v']} थी, जो {'ज़्यादा' if high else 'कम'} थी",
                    f"your sugar was {r['v']}, which was {'high' if high else 'low'}")
            return dict(topic='sugar', said=said, ask=TOPICS[1][3], days_ago=days_ago)
    said_words = [x for x in st.get('symptoms') or [] if not x.startswith('Since: ')]
    text = ' '.join(said_words)
    if text:
        for topic, words, said, ask in TOPICS:
            if re.search(words, text, re.I):
                return dict(topic=topic, said=said or _direction(text, topic), ask=ask, days_ago=days_ago)
        return dict(topic='unwell', said=UNWELL_THEN, ask=ASK_NOW, days_ago=days_ago)
    if st.get('med') == 'missed':
        return dict(topic='med', said=('aapki dawai reh gayi thi', 'आपकी दवाई रह गई थी', 'you had missed your medicine'),
                    ask=('Aaj aap kaise hain?', 'आज आप कैसे हैं?', 'How are you today?'), days_ago=days_ago)
    return None


# ---------- the call ----------
def start(kind, first_name, lang='hinglish', memory=None):
    """Begin a call. kind: 'checkin' (daily call) or 'help' (elder has a message for family)."""
    st = dict(kind=kind, step='feel' if kind == 'checkin' else 'help', level='routine',
              feel=None, symptoms=[], med=None, queue=[], cur=None, pending=None, readings=[],
              notes=[], fails=0, silence=0, clarified=False, extra=0, help_msg=None,
              first=first_name, transcript=[], done=False, status=None, lang=lang,
              vary=random.randrange(1000))
    line = Line()
    if kind == 'checkin' and memory:
        # pick up where the last call left off, instead of the same question every day
        st['followed_up'] = memory['topic']
        w = WHEN.get(memory['days_ago'], LAST_TIME)
        sd, ask = memory['said'], memory['ask']
        line.raw(f'Namaste {first_name} ji!', f'नमस्ते {first_name} जी!', f'Namaste {first_name} ji!')
        line.raw(f'{w[0]} aapne bataya tha ki {sd[0]}.', f'{w[1]} आपने बताया था कि {sd[1]}।', f'{w[2]} you told me {sd[2]}.')
        line.raw(*ask)
    elif kind == 'checkin':
        line.raw(f'Namaste {first_name} ji!', f'नमस्ते {first_name} जी!', f'Namaste {first_name} ji!').add('hello')
    else:
        line.raw(f'Boliye {first_name} ji,', f'बोलिए {first_name} जी,', f'{first_name} ji,').add('help_ask')
    return say(st, line)


def say(st, line, done=False, status=None):
    out = line.vary(st).out()
    st['transcript'].append(dict(w='s', t=out['en'] if st.get('lang') == 'english' else out['latin']))
    if done:
        st['done'], st['status'] = True, status or 'answered'
        st['step'] = 'done'
    return st, out


def ask_next_reading(st, line):
    """Move to the next reading in the queue, or to 'anything more?'."""
    if st['queue']:
        st['cur'] = st['queue'].pop(0)
        st['step'] = 'reading'
        return say(st, line.add('ask_bp' if st['cur'] == 'bp' else 'ask_sugar'))
    st['step'] = 'more'
    return say(st, line.add('more'))


def finish(st, line, status='answered'):
    if st['kind'] == 'checkin':
        if st['med'] == 'missed':
            raise_level(st, 'attention')
        if st['level'] == 'routine' and (st['med'] is None or st['feel'] in (None, 'unclear') or 'unclear' in st['notes']):
            st['level'] = 'unknown'  # not enough information to call it routine
    line.add('bye')
    return say(st, line, done=True, status=status)


def reply(st, text):
    """One elder turn. Returns (state, Saathi's line)."""
    if st['done']:
        raise ValueError('call already finished')
    raw = ' '.join(text.split())
    t = norm(raw)
    st['transcript'].append(dict(w='u', t=raw))
    st['silence'] = 0
    line = Line()
    step = st['step']
    h = heard(t)
    urgent = is_urgent(h)

    # ----- help message (elder-initiated) -----
    if step == 'help':
        meaningful = [w for w in words(t) if w not in FILL]
        if len(meaningful) < 2 and not urgent:
            return say(st, line.add('listening'))
        st['help_msg'] = raw
        st['step'] = 'help_confirm'
        return say(st, line.raw(f'Maine suna: "{raw}".', f'मैंने सुना: "{to_deva(raw)}"।', f'I heard: "{raw}".').add('send_it'))
    if step == 'help_confirm':
        if NO.search(t):
            st['help_msg'] = None; st['step'] = 'help'
            return say(st, line.add('help_again'))
        if not YES.search(t):
            return say(st, line.add('send_it').add('yes_or_no'))
        raise_level(st, 'urgent' if is_urgent(heard(norm(st['help_msg']))) else 'attention')
        if st['level'] == 'urgent':  # 112 advice first, said once
            line.add('help_sent').add('advice').raw('Ye emergency seva nahi hai.', 'ये इमरजेंसी सेवा नहीं है।', "This isn't an emergency service.")
        else:
            line.add('help_sent').add('not_emergency')
        return say(st, line, done=True, status='help')

    # ----- serious words at any point of the daily call -----
    if urgent and step not in ('confirm', 'reading'):
        st['symptoms'].append(raw); raise_level(st, 'urgent'); st['notes'].append('Serious symptom mentioned')
        line.add('advice').add('family_told')
        if step in ('feel', 'detail', 'since'):
            st['feel'] = 'unwell'; st['step'] = 'med'
            return say(st, line.add('med'))
        if step in ('more', 'more_say'):
            st['step'] = 'more'
            return say(st, line.add('more_again'))
        return say(st, line.add(QUESTION_FOR.get(step, 'more')))

    # ----- the elder sounds hurt or low: comfort them, keep the words out of the summary, carry on gently -----
    if not urgent and DISTRESS.search(t):
        line.add('comfort')
        if step in ('feel', 'detail', 'since'):
            return say(st, line.add('listening'))
        if step in ('more', 'more_say'):
            st['step'] = 'more'
            return say(st, line.add('more_again'))
        return say(st, line.add(QUESTION_FOR.get(step, 'listening')))

    # ----- two things people ask that need a straight answer -----
    if WHO.search(t):
        return say(st, line.add('who').add('listening' if step in ('feel', 'detail', 'since', 'more_say') else QUESTION_FOR.get(step, 'listening')))
    if ASK_FAMILY.search(t):   # Saathi cannot dial for them, so the family is told, and it shows as needing attention
        st['asked_family'] = True
        raise_level(st, 'attention')
        if step in ('more', 'more_say'):
            st['step'] = 'more'
            return say(st, line.add('ask_family').add('more_again'))
        return say(st, line.add('ask_family').add('listening' if step in ('feel', 'detail', 'since') else QUESTION_FOR.get(step, 'listening')))

    # ----- a medicine/dose question is never answered by Saathi -----
    if DOSE_Q.search(t) and step in ('feel', 'med', 'which'):
        st['notes'].append(f'Asked a medicine question: "{raw}"')
        return say(st, line.add('ask_doctor').add('family_told').add(QUESTION_FOR[step]))

    if step == 'feel':
        # "BP badha hua hai", "sugar kam hai", or, right after Saathi asked about the BP, "abhi bhi badha hua hai"
        topic = next((tp for tp in ('bp', 'sugar') if re.search(TOPIC_WORDS[tp], t, re.I)), None) or (
            st.get('followed_up') if st.get('followed_up') in ('bp', 'sugar') else None)
        denied = h != t
        if topic and (re.search(HIGH, t) or re.search(LOW, t)):
            said = raw if re.search(TOPIC_WORDS[topic], t, re.I) else f"{'BP' if topic == 'bp' else 'Sugar'}: {raw}"
            st['feel'] = 'unwell'; st['symptoms'].append(said); raise_level(st, 'attention')
            if st.get('followed_up') == topic:   # still there since last time: no need to ask "since when?"
                st['step'] = 'med'
                return say(st, line.add('noted').add('family_told').add('med'))
            st['step'] = 'since'
            return say(st, line.add('noted').add('since'))
        if UNWELL.search(h):
            st['feel'] = 'unwell'; st['symptoms'].append(raw); raise_level(st, 'attention')
            st['step'] = 'detail'
            return say(st, line.add('worried'))
        if is_complaint(h):
            st['feel'] = 'unwell'; st['symptoms'].append(raw); raise_level(st, 'attention')
            st['step'] = 'since'
            return say(st, line.add('noted').add('since'))
        if FINE.search(h) or denied:
            st['feel'] = 'fine'; st['step'] = 'med'
            return say(st, line.add('noted_ok').add('med'))
        if not st['clarified']:
            st['clarified'] = True
            st['unplaced'] = raw
            return say(st, line.add('clarify'))
        first = st.get('unplaced')
        said = f'{first} / {raw}' if first and first != raw else raw   # keep their own words for the family
        st['feel'] = 'unclear'; st['notes'].append(f'Unclear answer about how they feel: "{said}"'); st['step'] = 'med'
        return say(st, line.add('noted').add('med'))

    if step == 'detail':
        st['symptoms'].append(raw); raise_level(st, 'attention'); st['step'] = 'med'
        return say(st, line.add('noted').add('family_told').add('see_doctor').add('med'))

    if step == 'since':
        st['symptoms'].append(f'Since: {raw}'); st['step'] = 'med'
        return say(st, line.add('noted').add('family_told').add('med'))

    if step == 'med':
        had = bool(TOOK.search(t) or DONE.search(t)) and not NO.search(t)   # "khane ke baad le li" is taken, not later
        if not FORGOT.search(t) and (UNSURE.search(t) or (LATER.search(t) and not had)):
            # not the same as missed: record that it is not known, and move on
            later = bool(LATER.search(t))
            st['notes'] += ['Will take the medicine later' if later else 'Not sure about the medicine', 'unclear']
            st['fails'] = 0; st['step'] = 'which'
            return say(st, line.add('later' if later else 'noted').add('which'))
        if FORGOT.search(t) or NO.search(t):
            st['med'] = 'missed'
        elif YES.search(t) or had:
            st['med'] = 'taken'
        else:
            return fail(st, line)
        st['fails'] = 0; st['step'] = 'which'
        line.add('noted')
        if st['med'] == 'missed':
            line.add('family_told')
        return say(st, line.add('which'))

    if step == 'which':
        r = parse_reading(t)
        if r and r['type'] != 'invalid':  # said the number straight away
            st['queue'] = []; st['cur'] = r['type']
            return confirm(st, line, r)
        if BOTH.search(t) or (BP_W.search(t) and SUGAR_W.search(t)):
            st['queue'] = ['bp', 'sugar']
        elif BP_W.search(t):
            st['queue'] = ['bp']
        elif SUGAR_W.search(t):
            st['queue'] = ['sugar']
        elif NO.search(t):
            st['queue'] = []
        else:
            return fail(st, line)
        st['fails'] = 0
        return ask_next_reading(st, line)

    if step == 'reading':
        if st['cur'] == 'bp':   # one number at a time: "140" ... "80"
            t = digits(t)
            nums = [int(n) for n in re.findall(r'\d{2,3}', t)]
            top = st.get('bp_top')
            if len(nums) == 1 and top is None and 60 <= nums[0] <= 300:
                st['bp_top'] = nums[0]
                return say(st, line.add('ask_bp_low'))
            if top is not None:
                st['bp_top'] = None
                if len(nums) == 1:
                    t = f'{top} {nums[0]}'
        r = parse_reading(t, st['cur'])
        if r is None:
            if NO.search(t):
                return ask_next_reading(st, line.add('skip'))
            return fail(st, line)
        if r['type'] == 'invalid':
            return say(st, line.add('bad_number'))
        return confirm(st, line, r)

    if step == 'confirm':
        r = parse_reading(t, st['cur'])
        if r and r['type'] == 'invalid':
            return say(st, line.add('bad_number'))
        if r:
            return confirm(st, line, r)
        if NO.search(t):
            st['pending'] = None; st['step'] = 'reading'
            return say(st, line.add('say_again_reading'))
        if YES.search(t):
            rd = st['pending']; st['pending'] = None
            rd['out_of_range'] = out_of_range(rd)
            st['readings'].append(rd)  # saved only now, after the elder confirmed it
            if rd['out_of_range']:
                raise_level(st, 'attention')
            return ask_next_reading(st, line.add('noted'))
        return say(st, line.add('is_right').add('yes_or_no'))

    if step in ('more', 'more_say'):
        # 'more': "anything else, or shall I end the call?"  'more_say': they said yes, now the message itself
        concern = urgent or bool(UNWELL.search(h)) or is_complaint(h)
        if END.search(t):   # "call band kar do": always end (a worry said with it is still kept)
            if concern:
                st['symptoms'].append(raw); raise_level(st, 'attention')
            return finish(st, line)
        content = [w for w in words(t) if w not in WANT_TO_SAY and w not in FILL and w not in NOTHING and w not in CLOSE_WORDS]
        if not concern and not content:
            if CLOSE.search(t) and not WANT.search(t):
                return finish(st, line)          # "nahi", "bas", "aap call band kar sakte hain"
            st['asks'] = st.get('asks', 0) + 1   # "haan", "kuch kehna hai", "suniye to"
            if st['asks'] > 3:
                return finish(st, line)
            st['step'] = 'more_say'
            return say(st, line.add('tell_me' if step == 'more' else 'listening'))
        st['asks'] = 0
        if concern:
            st['symptoms'].append(raw); raise_level(st, 'attention')
        else:
            st['notes'].append(f'Said at the end: "{raw}"')
        st['extra'] += 1
        line.add('noted')
        if st['extra'] >= MAX_EXTRA:
            return finish(st, line)
        st['step'] = 'more'
        return say(st, line.add('more_again'))

    raise ValueError(f'unknown step {step}')


def confirm(st, line, r):
    st['pending'] = r; st['step'] = 'confirm'; st['fails'] = 0
    return say(st, line.raw(f'Maine {fmt(r)} suna.', f'मैंने {fmt_deva(r)} सुना।', f'I heard {fmt(r)}.').add('is_right'))


def fail(st, line):
    st['fails'] += 1
    if st['fails'] >= 2:  # don't trap the elder: note it and move on
        st['fails'] = 0; st['notes'].append('unclear')
        step = st['step']
        line.add('skip')
        if step == 'med':
            st['step'] = 'which'
            return say(st, line.add('which'))
        if step == 'which':
            st['queue'] = []
            return ask_next_reading(st, line)
        if step == 'reading':
            return ask_next_reading(st, line)
    return say(st, line.add('sorry'))


def silence(st):
    """The elder said nothing for a while."""
    st['silence'] += 1
    if st['silence'] >= 2:
        st['notes'].append('No response')
        line = Line()
        has_answers = st['med'] or st['feel'] or st['readings'] or st['help_msg']
        if st['kind'] == 'checkin' and has_answers:
            return finish(st, line, status='answered')
        return say(st, line.add('bye'), done=True, status='unanswered')
    return say(st, Line().raw(f"{st['first']} ji,", f"{st['first']} जी,", f"{st['first']} ji,").add('hear_me'))


def hang_up(st):
    """The elder ended the call. Keep what was said; never treat it as an emergency."""
    if st['done']:
        return st
    st['done'] = True; st['step'] = 'done'
    st['status'] = 'ended_early'
    if st['kind'] == 'checkin' and st['level'] == 'routine':
        st['level'] = 'unknown'
    return st


def summary(st):
    """What the family sees: only what the elder reported, in plain words."""
    reasons = []
    if st['help_msg'] and st['status'] == 'help':
        reasons.append(f'Sent a message: "{st["help_msg"]}"')
    for s in st['symptoms']:
        if not s.startswith('Since: '):
            reasons.append(f'Said: "{s}"')
    if st['med'] == 'missed':
        reasons.append('Medicine reported as missed')
    for r in st['readings']:
        if r.get('out_of_range'):
            reasons.append(f'{fmt(r)} is outside the set limits')
    if st.get('asked_family'):
        reasons.append('Asked to speak to the family: please call')
    unplaced = [n.split(': ', 1)[1] for n in st['notes'] if n.startswith('Unclear answer about how they feel: ')]
    reasons += [f'Not sure what they meant: {u}' for u in unplaced]
    reasons += [n for n in st['notes'] if n in ('Will take the medicine later', 'Not sure about the medicine')]
    if 'unclear' in st['notes'] or st['feel'] == 'unclear':
        reasons.append('Some answers were unclear')
    if st['status'] == 'ended_early':
        reasons.append('Call ended early')
    if st['status'] == 'unanswered':
        reasons.append('No response during the call')
    if st['status'] == 'declined':
        reasons.append('Tapped "Not now" when Saathi called')
    if st['status'] == 'ok':
        reasons.append('Tapped "I\'m OK today" instead of a call')
    if st['status'] == 'missed':
        reasons.append(st.get('missed_note') or "Saathi couldn't reach them today")
    return dict(
        kind=st['kind'], status=st['status'], level=st['level'] if st['status'] in ('answered', 'help', 'ended_early') else 'none',
        feel=st['feel'], symptoms=st['symptoms'], med=st['med'], readings=st['readings'],
        help_msg=st['help_msg'] if st['status'] == 'help' else None, reasons=reasons,
        notes=[n for n in st['notes'] if n != 'unclear'], transcript=st['transcript'],
    )


def is_concern(s):
    """Stays open on the family dashboard until someone marks it reviewed or contacted."""
    return s['status'] in ('help', 'missed') or s['level'] in ('attention', 'urgent')


def next_step(s, label):
    """A suggested next step for the family. Practical, never medical advice."""
    L = label or 'them'
    if s['level'] == 'urgent':
        return f"Call {L} now. If you can't reach {L}, ask a neighbour or someone nearby to check, or call 112."
    if s['status'] == 'help':
        return f"Call {L} soon to understand what {L} needs."
    if s['status'] == 'missed':
        return f"Call {L} to check in. A missed call doesn't mean something is wrong, but it's good to hear {L}'s voice today."
    if any(r.get('out_of_range') for r in s['readings']):
        return f"Ask {L} to check the reading again later. If it stays outside the limits, plan a doctor visit."
    if s['med'] == 'missed':
        return f"Remind {L} about the medicine, and check there's enough at home."
    return f"Call {L} to ask how {L} is feeling. If it doesn't get better, plan a doctor visit."
