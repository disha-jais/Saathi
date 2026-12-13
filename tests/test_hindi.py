"""Everyday Hindi and Hinglish answers that a call must get right."""
import pytest

import call_engine as c


def say(*turns, kind="checkin"):
    st, out = c.start(kind, "Ramesh")
    for t in turns:
        st, out = c.reply(st, t)
    return st, out


# "I have no pain" is not a complaint
@pytest.mark.parametrize("text", [
    "मुझे कोई दर्द नहीं है", "mujhe koi dard nahi hai", "seene mein koi dard nahi", "सीने में दर्द नहीं है, सब ठीक",
    "chakkar nahi aa rahe, sab theek", "सब ठीक है, कोई चक्कर नहीं", "bukhar bhi nahi hai", "no pain", "no chest pain at all",
    "koi takleef nahi hai", "koi dikkat nahi"])
def test_denied_symptom_is_fine(text):
    st, _ = say(text)
    assert (st["level"], st["feel"], st["symptoms"], st["step"]) == ("routine", "fine", [], "med")


# these say the opposite, and must still be taken seriously
@pytest.mark.parametrize("text", [
    "seene mein dard hai, bukhar nahi", "seene mein dard nahi ja raha", "सीने का दर्द नहीं जा रहा", "सीने में दर्द नहीं सहा जा रहा",
    "saans nahi aa rahi", "सांस नहीं आ रही", "seene mein dard nahi hai lekin saans phool rahi hai", "nahi, seene mein bahut dard hai"])
def test_real_emergency_still_urgent(text):
    st, _ = say(text)
    assert st["level"] == "urgent"


@pytest.mark.parametrize("text", [
    "ghutno mein dikkat hai", "घुटनों में बहुत तकलीफ है", "dil ghabra raha hai", "दिल घबरा रहा है", "पैर में सूजन है",
    "raat bhar neend nahi aayi", "भूख नहीं लगती", "thoda thaka hua hoon", "sir ghoom raha hai", "I am feeling a bit tired",
    "pet mein jalan hai", "dard kam nahi ho raha"])
def test_complaint_is_kept(text):
    st, _ = say(text)
    assert st["level"] == "attention" and st["symptoms"] == [text]


@pytest.mark.parametrize("text", [
    "दवाई खा ली", "गोली खा चुका हूँ", "हाँ खा लिया", "ho gayi", "हो गया", "bilkul", "of course", "I had it", "kha li", "ले ली थी"])
def test_medicine_taken(text):
    st, _ = say("theek hoon", text)
    assert (st["med"], st["step"]) == ("taken", "which")


@pytest.mark.parametrize("text", ["अभी खाई नहीं", "nahi li", "bhool gaya", "लेना याद नहीं रहा"])
def test_medicine_missed(text):
    st, _ = say("theek hoon", text)
    assert st["med"] == "missed"


# not knowing, or meaning to take it later, is not the same as having missed it
@pytest.mark.parametrize("text", ["pata nahi", "याद नहीं", "I don't remember", "thodi der mein lunga", "khane ke baad loonga",
                                  "abhi nahi li, baad mein loongi", "I will take it later"])
def test_unsure_or_later_is_not_missed(text):
    st, _ = say("theek hoon", text)
    assert (st["med"], st["step"]) == (None, "which")


@pytest.mark.parametrize("text", ["aap kaun ho?", "आप कौन हैं", "who are you"])
def test_who_are_you(text):
    st, out = say(text)
    assert "I'm Saathi" in out["en"] and st["step"] == "feel" and not st["symptoms"]


@pytest.mark.parametrize("text", ["mere bete ko phone lagao", "बेटी से बात करनी है", "call my son", "घर वालों को फोन कर दो"])
def test_asks_for_family(text):
    st, out = say("theek hoon", "haan", "nahi", text)
    s = c.summary(dict(st, status="answered"))
    assert "family" in out["en"].lower() and s["level"] == "attention" and any("call" in r.lower() for r in s["reasons"])


def test_talking_about_family_is_not_asking_for_them():
    st, _ = say("theek hoon", "haan", "nahi", "kal bete se phone pe baat hui thi")
    assert not st.get("asked_family")


def test_words_saathi_could_not_place_reach_the_family():
    st, _ = say("kuch ajeeb sa lag raha", "pata nahi kaisa")
    assert "kuch ajeeb sa lag raha" in " ".join(st["notes"])


@pytest.mark.parametrize("text", ["khane ke baad le li", "खाने के बाद ले ली", "haan khane ke baad kha li thi", "I took it later than usual"])
def test_taken_after_food_is_taken(text):
    st, _ = say("theek hoon", text)
    assert st["med"] == "taken"


@pytest.mark.parametrize("text", ["main ghoomne gaya tha, sab badhiya", "पार्क में घूमने गया था, अच्छा लगा"])
def test_a_walk_is_not_a_complaint(text):
    st, _ = say(text)
    assert st["level"] == "routine" and not st["symptoms"]


@pytest.mark.parametrize("text", ["seene ka dard nahi kam ho raha", "सीने का दर्द नहीं कम हुआ", "seene mein dard nahi mit raha"])
def test_pain_that_will_not_ease_is_urgent(text):
    st, _ = say(text)
    assert st["level"] == "urgent"


@pytest.mark.varied
def test_everyday_lines_are_not_always_the_same():
    openings = {c.start("checkin", "Ramesh")[1]["en"] for _ in range(60)}
    assert len(openings) == 1 + len(c.MORE["hello"])


@pytest.mark.varied
def test_a_repeated_line_changes_within_one_call():
    st, _ = c.start("checkin", "Ramesh")
    st, first = c.reply(st, "mmm")
    st, _ = c.reply(st, "theek hoon")
    st, second = c.reply(st, "kuch bhi")
    assert first["en"] != second["en"]


@pytest.mark.varied
@pytest.mark.parametrize("key", ["advice", "comfort", "not_emergency", "see_doctor", "ask_doctor"])
def test_safety_lines_never_change(key):
    assert key not in c.MORE


@pytest.mark.varied
def test_calls_work_whatever_wording_is_picked():
    for _ in range(40):
        st, _ = say("theek hoon", "haan", "bp", "150 95", "haan", "nahi")
        s = c.summary(dict(st, status="answered"))
        assert st["done"] and s["med"] == "taken" and s["readings"][0]["s"] == 150


@pytest.mark.parametrize('said', [
    'छाती में भारीपन लग रहा है', 'chhati bhari lag rahi hai', 'बाएँ हाथ में झनझनाहट है', 'baaya haath sunn ho gaya hai',
    'बायाँ हाथ सुन्न हो गया है', 'मुँह टेढ़ा लग रहा है', 'muh tedha ho gaya', 'my left arm is numb',
    'there is numbness in my face', 'ज़बान लड़खड़ा रही है', 'lakwa jaisa lag raha hai'])
def test_heart_and_stroke_signs_are_urgent(said):
    st, _ = c.start('checkin', 'Sharma', 'hindi')
    st, _ = c.reply(st, said)
    assert st['level'] == 'urgent'


@pytest.mark.parametrize('said', [
    'haath sunn nahi hai', 'मुँह टेढ़ा नहीं है', 'छाती में कोई दर्द नहीं है', 'no numbness in my arm',
    'main theek hoon, sunna hai gaana', 'pair sunn ho gaya tha', 'haan sab badhiya hai'])
def test_not_every_mention_is_urgent(said):
    st, _ = c.start('checkin', 'Sharma', 'hindi')
    st, _ = c.reply(st, said)
    assert st['level'] != 'urgent'


@pytest.mark.parametrize('said, out', [
    ('एक सौ पचास', '150'), ('ek sau pachas by nabbe', '150 by 90'), ('एक सौ चालीस बटा नब्बे', '140 बटा 90'),
    ('डेढ़ सौ और पंचानवे', '150 और 95'), ('ढाई सौ', '250'), ('एक सो तीस', '130'), ('do sau das', '210'),
    ('one forty over ninety', '140 over 90'), ('one hundred and fifty five by ninety five', '155 by 95'),
    ('sau', '100'), ('पचासी', '85'), ('बेटी के साथ', 'बेटी के साथ'), ('beti ke saath', 'beti ke saath'),
    ('so gaya tha', 'so gaya tha')])
def test_numbers_said_in_words(said, out):
    assert c.digits(said) == out


@pytest.mark.parametrize('said, reading', [
    ('एक सौ पचास और पंचानवे', dict(type='bp', s=150, d=95)), ('one forty by ninety', dict(type='bp', s=140, d=90)),
    ('sugar ek sau das', dict(type='sugar', v=110))])
def test_spoken_reading_is_understood(said, reading):
    assert c.parse_reading(c.norm(said)) == reading


def test_bp_in_words_one_number_at_a_time():
    st, _ = c.start('checkin', 'Sharma', 'hindi')
    st.update(step='reading', cur='bp', queue=[])
    st, _ = c.reply(st, 'एक सौ पचास')
    st, out = c.reply(st, 'पंचानवे')
    assert st['step'] == 'confirm' and st['pending']['s'] == 150 and st['pending']['d'] == 95
