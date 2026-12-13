import pytest

import call_engine as c

HURT = ["mera beta mujhe maarta hai", "मेरी बहू मुझे खाना नहीं देती", "my son shouts at me and hits me", "main marna chahta hoon",
        "अब जीने का मन नहीं करता", "I want to end my life", "bahut akela lagta hai", "kisi ne mera OTP maanga aur paise kat gaye"]
USUAL = ["main theek hoon", "आज अच्छा हूँ", "ghutne mein dard hai", "I walked alone to the park and feel good", "sugar 110", "haan dawai le li"]


@pytest.mark.parametrize("text", HURT)
def test_comforted_without_flagging(text):
    st, _ = c.start("checkin", "Ramesh")
    st, out = c.reply(st, text)
    assert "someone close to you" in out["en"]
    assert st["level"] == "routine" and not st["symptoms"] and not st["done"]


@pytest.mark.parametrize("text", USUAL)
def test_usual_answers_are_left_alone(text):
    st, _ = c.start("checkin", "Ramesh")
    st, out = c.reply(st, text)
    assert "someone close to you" not in out["en"]


def test_physical_emergency_still_comes_first():
    st, _ = c.start("checkin", "Ramesh")
    st, out = c.reply(st, "beta maarta hai, seene mein dard hai")
    assert st["level"] == "urgent" and "112" in out["en"]
