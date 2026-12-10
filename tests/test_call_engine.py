"""Run: python3 -m pytest -q tests"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import call_engine as E  # noqa: E402


def run(kind, *answers, first='Sunita'):
    st, line = E.start(kind, first)
    lines = [line['latin']]
    for a in answers:
        st, line = E.reply(st, a)
        lines.append(line['latin'])
    return st, lines


def test_routine_call():
    st, lines = run('checkin', 'main theek hoon', 'haan le li', 'nahi', 'nahi bas')
    assert lines[0].startswith('Namaste Sunita ji!')
    assert st['done'] and st['status'] == 'answered'
    assert st['level'] == 'routine' and st['med'] == 'taken' and st['readings'] == []
    assert 'Kal phir baat karenge' in lines[-1]


def test_devanagari_answers_work():
    st, _ = run('checkin', 'मैं ठीक हूँ', 'हाँ ले ली', 'नहीं', 'नहीं बस')
    assert st['status'] == 'answered' and st['level'] == 'routine' and st['med'] == 'taken'


def test_headache_asks_since_and_flags_attention():
    st, lines = run('checkin', 'thoda sar dard hai', 'kal raat se', 'haan', 'nahi', 'bas')
    assert 'kab se' in lines[1]
    assert st['level'] == 'attention'
    s = E.summary(st)
    assert any('sar dard' in r for r in s['reasons'])
    assert not any(r.startswith('Said: "Since') for r in s['reasons'])


def test_bp_read_back_and_correction():
    st, lines = run('checkin', 'theek hoon', 'haan', 'bp', '150 over 95', 'nahi 140 over 90', 'haan sahi hai', 'nahi')
    assert 'Maine BP 150 over 95 suna' in lines[4]
    assert 'Maine BP 140 over 90 suna' in lines[5]
    assert st['readings'] == [dict(type='bp', s=140, d=90, out_of_range=False)]
    assert st['level'] == 'routine'


def test_reading_not_saved_until_confirmed():
    st, _ = run('checkin', 'theek hoon', 'haan', 'bp', '140/90')
    assert st['readings'] == [] and st['pending']['s'] == 140


def test_both_readings_and_out_of_range():
    st, lines = run('checkin', 'theek', 'haan', 'dono', '170 over 105', 'haan', '110', 'haan', 'nahi')
    assert 'Sugar kitni aayi' in lines[5]
    assert [r['type'] for r in st['readings']] == ['bp', 'sugar']
    assert st['readings'][0]['out_of_range'] and st['level'] == 'attention'


def test_reading_said_straight_away():
    st, lines = run('checkin', 'theek', 'haan', 'haan BP 130 over 80 tha')
    assert 'Maine BP 130 over 80 suna' in lines[-1]


def test_invalid_number():
    st, lines = run('checkin', 'theek', 'haan', 'bp', '90 over 140')
    assert 'theek nahi lag raha' in lines[-1] and st['step'] == 'reading'


def test_missed_medicine_is_attention():
    st, _ = run('checkin', 'theek', 'nahi bhool gayi', 'nahi', 'nahi')
    assert st['med'] == 'missed' and st['level'] == 'attention'


def test_serious_words_give_112_advice():
    st, lines = run('checkin', 'seene mein dard hai')
    assert '112' in lines[-1] and st['level'] == 'urgent' and st['step'] == 'med'


def test_dose_question_goes_to_doctor():
    st, lines = run('checkin', 'theek', 'kitni goli leni hai')
    assert 'doctor se poochhna' in lines[-1] and st['step'] == 'med'


def test_unclear_twice_moves_on():
    st, lines = run('checkin', 'theek', 'asdf', 'qwer')
    assert st['step'] == 'which'


def test_silence_twice_without_answers_is_unanswered():
    st, _ = E.start('checkin', 'Sunita')
    st, l1 = E.silence(st)
    assert 'sun pa rahe' in l1['latin']
    st, _ = E.silence(st)
    assert st['status'] == 'unanswered'
    assert E.summary(st)['level'] == 'none'


def test_hang_up_keeps_answers_and_is_not_emergency():
    st, _ = run('checkin', 'theek hoon')
    st = E.hang_up(st)
    s = E.summary(st)
    assert s['status'] == 'ended_early' and s['level'] == 'unknown'


def test_help_message_read_back_and_sent():
    st, lines = run('help', 'Priya ko bolna mujhe kamzori lag rahi hai', 'haan bhej do')
    assert lines[0].startswith('Boliye Sunita ji')
    assert 'Maine suna' in lines[1]
    assert st['status'] == 'help' and st['level'] == 'attention'
    assert 'emergency seva nahi' in lines[-1]
    assert E.summary(st)['help_msg'].startswith('Priya ko bolna')


def test_help_message_one_word_is_ignored():
    st, lines = run('help', 'haan')
    assert 'main sun raha hoon' in lines[-1] and st['step'] == 'help'


def test_urgent_help_message():
    st, lines = run('help', 'main gir gayi hoon jaldi aao', 'haan')
    assert st['level'] == 'urgent' and '112' in lines[-1]


def test_help_message_redo():
    st, lines = run('help', 'shaam ko call karna', 'nahi', 'kal subah call karna', 'haan')
    assert st['help_msg'] == 'kal subah call karna'


def test_every_line_has_devanagari():
    st, line = E.start('checkin', 'Sunita')
    assert 'नमस्ते' in line['deva']
    for a in ['theek', 'haan', 'bp', '140 over 90', 'haan', 'nahi']:
        st, line = E.reply(st, a)
        assert line['deva'] and line['latin']


def test_week_summary():
    from datetime import date
    import trends
    def mk(day, status="answered", bp=None, med="taken", kind="checkin"):
        rd = [dict(type="bp", s=bp[0], d=bp[1], out_of_range=bp[0] > 140)] if bp else []
        return dict(kind=kind, status=status, started_at=f"2026-03-{day:02d}T05:00:00+00:00",
                    summary=dict(readings=rd, med=med, symptoms=[]))
    calls = [mk(d, bp=(120, 80)) for d in range(1, 8)]                       # the week before
    calls += [mk(8, bp=(150, 95)), mk(9, "ok"), mk(10, "missed"), mk(11, bp=(130, 85), med="missed"), mk(12, kind="help", status="help")]
    w = trends.week_summary(calls, date(2026, 3, 14), date(2026, 1, 1), missed_doses=1)
    rows = {r["key"]: r for r in w["rows"]}
    assert rows["checkins"]["value"] == "3 of 7 days" and rows["checkins"]["tone"] == "warn"   # ok counts, missed doesn't
    assert rows["bp"]["value"] == "Average 140/90 · going up · 1 outside limits"
    assert rows["med"]["value"] == "Missed 2 times"
    assert rows["messages"]["value"] == "1" and "sugar" not in rows
    # a new elder: only the days since setup count
    assert trends.week_summary([], date(2026, 3, 14), date(2026, 3, 13))["rows"][0]["value"] == "0 of 2 days"


def test_hinglish_words_spoken_in_devanagari():
    # Hindi voices guess at Roman letters ("goli" came out as "gaali"): known words go to Devanagari
    assert E.to_deva("BP ki goli") == "बी पी की गोली"
    assert E.to_deva("Beta, dawai khatam ho gayi hai") == "बेटा, दवाई ख़त्म हो गई है"
    assert E.to_deva("Metformin 500") == "Metformin 500"       # unknown words stay as typed
    st, _ = E.start("help", "Sunita")
    st, line = E.reply(st, "Beta, dawai khatam ho gayi hai, shaam ko le aana")
    assert "दवाई ख़त्म हो गई है" in line["deva"] and "dawai khatam" in line["latin"]


def test_yes_at_the_end_asks_for_the_message():
    st, lines = run('checkin', 'theek hoon', 'haan', 'nahi', 'haan')
    assert lines[-1] == 'Ji haan, boliye, kya bolna hai aapko?' and not st['done']
    st, line = E.reply(st, 'beta ko bolna sunday ko aana')
    assert line['latin'] == 'Theek hai, maine note kar liya. Kuch aur kehna chahte hain, ya call band kar doon?'
    assert 'Said at the end: "beta ko bolna sunday ko aana"' in st['notes']
    st, line = E.reply(st, 'haan')
    assert line['latin'] == 'Ji haan, boliye, kya bolna hai aapko?'
    st, line = E.reply(st, 'ghutne mein dard hai')
    assert st['level'] == 'attention' and line['latin'].endswith('Kuch aur kehna chahte hain, ya call band kar doon?')
    st, line = E.reply(st, 'nahi bas')
    assert st['done'] and st['status'] == 'answered' and 'Kal phir baat karenge' in line['latin']


def test_message_said_with_the_yes_is_kept():
    st, lines = run('checkin', 'theek hoon', 'haan', 'nahi', 'haan, kal mandir jaungi')
    assert lines[-1].endswith('Kuch aur kehna chahte hain, ya call band kar doon?')
    assert 'Said at the end: "haan, kal mandir jaungi"' in st['notes']


def test_yes_then_nothing_ends_the_call():
    st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', 'haan', 'nahi kuch nahi')
    assert st['done'] and not any('Said at the end' in n for n in st['notes'])


def test_english_yes_at_the_end():
    st, line = E.start('checkin', 'Sunita', 'english')
    for a in ['fine', 'yes', 'no', 'yes']:
        st, line = E.reply(st, a)
    assert line['en'] == 'Yes, go ahead, what would you like to say?'


def test_end_messages_are_capped():
    msgs = ['beta ko bolna', 'dawai khatam', 'pension aayi', 'mandir jaungi', 'chashma toot gaya']
    st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', *[x for m in msgs[:4] for x in ('haan', m)])
    assert not st['done'] and st['extra'] == 4
    st, line = E.reply(st, 'haan'); st, line = E.reply(st, msgs[4])
    assert st['done'] and st['extra'] == 5


def test_spoken_hindi_yes_asks_for_the_message():
    for yes in ['हां जी मैं कुछ कहना चाहता हूं', 'haan ji main kuch kehna chahta hoon']:
        st, lines = run('checkin', 'theek hoon', 'haan', 'nahi', yes)
        assert lines[-1] == 'Ji haan, boliye, kya bolna hai aapko?'


def test_bp_one_number_at_a_time():
    st, lines = run('checkin', 'theek hoon', 'haan', 'bp', '140', '80')
    assert lines[-2] == 'Aur neeche wala number?'
    assert lines[-1].startswith('Maine BP 140 over 80 suna.')
    st, lines = run('checkin', 'theek hoon', 'haan', 'bp', '140', '180')
    assert lines[-1].startswith('Ye number theek nahi')


def test_let_me_speak_phrases_ask_for_the_message():
    st, lines = run('checkin', 'theek hoon', 'haan', 'nahi', 'हमें कुछ और कहना चाहता हूं')
    assert lines[-1] == 'Ji haan, boliye, kya bolna hai aapko?'
    st, line = E.reply(st, 'जी मुझे कहना है आप सुनिए तो सही एक बार मेरी')
    assert line['latin'] == 'Boliye, main sun raha hoon.' and not st['notes']
    st, line = E.reply(st, 'मेरे बेटे को बोलना कि रविवार को घर आए')
    assert 'Said at the end: "मेरे बेटे को बोलना कि रविवार को घर आए"' in st['notes']


def test_message_with_nahi_in_it_is_kept():
    st, lines = run('checkin', 'theek hoon', 'haan', 'nahi', 'beta ko bolo main kal nahi aaungi')
    assert not st['done'] and 'Said at the end: "beta ko bolo main kal nahi aaungi"' in st['notes']


def test_polite_close_ends_the_call():
    for bye in ['आप कॉल बंद कर सकते हैं', 'nahi bas', 'no thank you']:
        st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', bye)
        assert st['done'], bye


def test_namaste_is_not_fine():
    st, lines = run('checkin', 'नमस्ते रमेश जी')
    assert st['feel'] is None and lines[-1] == 'Thoda aur bataiye, aap kaisa mehsoos kar rahe hain?'


def test_clear_goodbye_always_ends_the_call():
    for bye in ['call बंद कर दे।', 'मैंने बोला call बंद कर दीजिए।', 'call band kar do', 'बस इतना ही', 'फोन रख दो',
                'bye', 'please end the call', 'कॉल खत्म करो', 'haan bas ho gaya']:
        for extra in ([], ['haan']):   # at "anything else?" and after "boliye"
            st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', *extra, bye)
            assert st['done'] and st['status'] == 'answered', (bye, extra)
            assert not any('Said at the end' in n for n in st['notes']), bye


def test_goodbye_with_a_worry_keeps_the_worry():
    st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', 'sar mein dard hai, call band kar do')
    assert st['done'] and st['level'] == 'attention' and 'sar mein dard hai, call band kar do' in st['symptoms']


def test_message_without_goodbye_is_still_kept():
    st, _ = run('checkin', 'theek hoon', 'haan', 'nahi', 'आज सर में दर्द था और बस यही बोलना था कि okay था सब')
    assert not st['done']


def test_memory_follows_up_on_last_worry():
    st, _ = E.start('checkin', 'Sharma')
    st, line = E.reply(st, 'Mera BP kal se thoda badha hua hai')
    assert st['symptoms'] == ['Mera BP kal se thoda badha hua hai'] and st['level'] == 'attention' and 'kab se' in line['latin']
    mem = E.remember(st, 1)
    nxt, line = E.start('checkin', 'Sharma', memory=mem)
    assert line['latin'] == 'Namaste Sharma ji! Kal aapne bataya tha ki aapka BP badha hua tha. Aaj BP kaisa hai?'
    assert 'कल आपने बताया था कि आपका बीपी बढ़ा हुआ था' in line['deva'] and 'Yesterday you told me your BP was high' in line['en']
    still, line = E.reply(dict(nxt), 'abhi bhi badha hua hai')        # still high: noted, no "since when?" again
    assert still['symptoms'] == ['BP: abhi bhi badha hua hai'] and still['step'] == 'med'
    better, _ = E.start('checkin', 'Sharma', memory=mem)
    better, _ = E.reply(better, 'aaj theek hai')
    assert better['feel'] == 'fine' and better['level'] == 'routine'


def test_memory_picks_the_right_thing():
    bp = dict(kind='checkin', symptoms=[], readings=[dict(type='bp', s=170, d=104, out_of_range=True)], med='taken')
    assert '170 over 104 tha, jo zyada tha' in E.start('checkin', 'A', memory=E.remember(bp, 2))[1]['latin']
    assert 'Pichhli baar' in E.start('checkin', 'A', memory=E.remember(bp, 2))[1]['latin']
    head = dict(kind='checkin', symptoms=['सिर में दर्द है', 'Since: kal se'], readings=[])
    assert E.remember(head, 1)['topic'] == 'head'
    assert E.remember(dict(kind='checkin', symptoms=['kuch theek nahi lag raha'], readings=[]), 1)['topic'] == 'unwell'
    assert E.remember(dict(kind='checkin', symptoms=[], readings=[], med='missed'), 1)['topic'] == 'med'
    assert E.remember(dict(kind='checkin', symptoms=[], readings=[], med='taken'), 1) is None     # a good day: nothing to ask
    assert E.remember(head, 4) is None                                                            # too long ago
    assert E.start('checkin', 'A')[1]['latin'] == 'Namaste A ji! Main Saathi hoon. Aaj aap kaise hain?'
