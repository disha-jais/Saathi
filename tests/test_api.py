"""Run: python3 -m pytest -q tests   (uses a throwaway database, never saathi.db)"""
import os
import sys
import tempfile
from pathlib import Path

os.environ["SAATHI_DB"] = str(Path(tempfile.mkdtemp()) / "test.db")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

c = TestClient(main.app)


@pytest.fixture
def pair():
    r = c.post("/api/elders", json=dict(name="Sunita Sharma", family_label="Mummy", phone="9876543210",
                                        call_time="09:00", language="hindi")).json()
    f = c.post("/api/link", json=dict(code=r["elder"]["link_code"], name="Priya")).json()
    return {"Authorization": "Bearer " + r["token"]}, {"Authorization": "Bearer " + f["token"]}


def talk(E, kind, *answers):
    r = c.post("/api/calls", json=dict(kind=kind), headers=E).json()
    for a in answers:
        r = c.post(f"/api/calls/{r['id']}/reply", json=dict(text=a), headers=E).json()
    return r


def test_setup_validates_phone():
    r = c.post("/api/elders", json=dict(name="A B", family_label="Papa", phone="12345", call_time="09:00", language="hindi"))
    assert r.status_code == 422


def test_family_never_sees_link_code(pair):
    _, F = pair
    assert "link_code" not in c.get("/api/me", headers=F).json()["elder"]


def test_full_call_reaches_family(pair):
    E, F = pair
    r = talk(E, "checkin", "sar dard hai", "kal se", "haan", "bp", "140 over 90", "haan", "nahi")
    assert r["done"] and r["summary"]["level"] == "attention"
    calls = c.get("/api/calls", headers=F).json()["calls"]
    assert calls[0]["summary"]["readings"][0]["s"] == 140


def test_only_elder_can_call(pair):
    _, F = pair
    assert c.post("/api/calls", json={}, headers=F).status_code == 403


def test_sharing_off_family_sees_only_help(pair):
    E, F = pair
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    talk(E, "help", "shaam ko call karna please", "haan")
    kinds = [x["kind"] for x in c.get("/api/calls", headers=F).json()["calls"]]
    assert kinds == ["help"]


def test_calls_off_blocks_checkin_not_help(pair):
    E, _ = pair
    c.patch("/api/elders/me", json=dict(consent_calls=False), headers=E)
    assert c.post("/api/calls", json={}, headers=E).status_code == 409
    assert c.post("/api/calls", json=dict(kind="help"), headers=E).status_code == 200


def test_unsent_help_is_hidden(pair):
    E, F = pair
    r = c.post("/api/calls", json=dict(kind="help"), headers=E).json()
    c.post(f"/api/calls/{r['id']}/end", headers=E)
    assert c.get("/api/calls", headers=F).json()["calls"] == []


# ---------- step 5: concerns, reviews, notes ----------
def link_second(E):
    code = c.get("/api/me", headers=E).json()["elder"]["link_code"]
    return {"Authorization": "Bearer " + c.post("/api/link", json=dict(code=code, name="Rohit")).json()["token"]}


def test_concern_open_until_reviewed_even_after_good_call(pair):
    E, F = pair
    talk(E, "checkin", "sar dard hai", "kal se", "haan", "nahi", "nahi")
    talk(E, "checkin", "theek hoon", "haan", "nahi", "nahi")  # a later, good call
    calls = c.get("/api/calls", headers=F).json()["calls"]
    bad, good = calls[1], calls[0]
    assert bad["concern"] and bad["review"] is None and "feeling" in bad["next_step"]
    assert not good["concern"]
    assert c.post(f"/api/calls/{bad['id']}/review", json=dict(action="contacted"), headers=F).status_code == 200
    R = link_second(E)
    bad = c.get("/api/calls", headers=R).json()["calls"][1]
    assert bad["review"]["action"] == "contacted" and bad["review"]["by"] == "Priya"


def test_contacted_is_not_downgraded(pair):
    E, F = pair
    r = talk(E, "help", "shaam ko call karna please", "haan")
    c.post(f"/api/calls/{r['id']}/review", json=dict(action="contacted"), headers=F)
    c.post(f"/api/calls/{r['id']}/review", json=dict(action="reviewed"), headers=F)
    assert c.get("/api/calls", headers=F).json()["calls"][0]["review"]["action"] == "contacted"


def test_next_step_rules(pair):
    E, F = pair
    talk(E, "checkin", "theek", "nahi bhool gayi", "nahi", "nahi")
    assert "Remind Mummy" in c.get("/api/calls", headers=F).json()["calls"][0]["next_step"]
    talk(E, "checkin", "theek", "haan", "bp", "180 over 110", "haan", "nahi")
    assert "check the reading again" in c.get("/api/calls", headers=F).json()["calls"][0]["next_step"]
    talk(E, "help", "main gir gayi", "haan")
    assert "112" in c.get("/api/calls", headers=F).json()["calls"][0]["next_step"]


def test_only_family_reviews_and_bad_action(pair):
    E, F = pair
    r = talk(E, "help", "dawai khatam ho gayi hai", "haan")
    assert c.post(f"/api/calls/{r['id']}/review", json=dict(action="reviewed"), headers=E).status_code == 403
    assert c.post(f"/api/calls/{r['id']}/review", json=dict(action="ignored"), headers=F).status_code == 422
    assert c.post("/api/calls/99999/review", json=dict(action="reviewed"), headers=F).status_code == 404


def test_notes_shared_between_family_not_elder(pair):
    E, F = pair
    r = talk(E, "help", "shaam ko call karna please", "haan")
    assert c.post("/api/notes", json=dict(text="I spoke to Mummy at 2 pm", call_id=r["id"]), headers=F).status_code == 200
    R = link_second(E)
    notes = c.get("/api/notes", headers=R).json()["notes"]
    assert notes[0]["author"] == "Priya" and notes[0]["call_id"] == r["id"]
    assert c.get("/api/notes", headers=E).status_code == 403
    assert c.post("/api/notes", json=dict(text="   "), headers=F).status_code == 422


def test_sharing_off_blocks_review_of_checkins(pair):
    E, F = pair
    r = talk(E, "checkin", "sar dard hai", "kal se", "haan", "nahi", "nahi")
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    assert c.post(f"/api/calls/{r['id']}/review", json=dict(action="reviewed"), headers=F).status_code == 404
    assert c.post("/api/notes", json=dict(text="x", call_id=r["id"]), headers=F).status_code == 404


# ---------- step 6: history ----------
from datetime import timedelta  # noqa: E402

import history  # noqa: E402
import seed_demo  # noqa: E402


def elder_id(E):
    with main.db() as con:
        return con.execute("SELECT id FROM elders WHERE token = ?", (E["Authorization"][7:],)).fetchone()["id"]


def test_history_charts_and_doctor_summary(pair):
    E, F = pair
    seed_demo.seed(elder_id(E), 30)
    talk(E, "checkin", "theek", "haan", "bp", "172 over 106", "haan", "nahi")  # today, above the limits
    h = c.get("/api/history", headers=F).json()
    assert h["shared"] and h["end"] == history.today().isoformat()
    assert h["points"][-1] == {**h["points"][-1], "type": "bp", "s": 172, "d": 106}  # oldest first, today last
    assert len(h["calls"]) == 30  # 29 seeded days fall in the last 30 days, plus today
    text = h["doctor_summary"]
    assert "Self-reported" in text and "Not a medical record" in text
    assert f"{history.day_label(history.today())}: 172/106" in text  # listed under "Outside the set limits"


def test_history_date_range_and_filters(pair):
    E, F = pair
    seed_demo.seed(elder_id(E), 30)
    d = history.today()
    week = c.get(f"/api/history?start={d - timedelta(days=6)}&end={d}", headers=F).json()
    assert all(history.local_day(x["started_at"]) >= d - timedelta(days=6) for x in week["calls"])
    assert len(week["calls"]) == 6  # the 6 days before today; nothing today yet
    concerns = c.get("/api/history?concerns=true", headers=F).json()["calls"]
    assert concerns and all(x["concern"] for x in concerns)
    assert c.get("/api/history?kind=help", headers=F).json()["calls"] == []
    assert c.get(f"/api/history?start={d}&end={d - timedelta(days=1)}", headers=F).status_code == 422
    assert c.get("/api/history?start=yesterday", headers=F).status_code == 422
    assert c.get("/api/history?kind=other", headers=F).status_code == 422


def test_history_sharing_off_only_help(pair):
    E, F = pair
    seed_demo.seed(elder_id(E), 10)
    talk(E, "help", "shaam ko call karna please", "haan")
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    h = c.get("/api/history", headers=F).json()
    assert not h["shared"] and h["points"] == [] and h["doctor_summary"] is None
    assert [x["kind"] for x in h["calls"]] == ["help"]
    assert c.get("/api/history", headers=E).json()["shared"]  # the elder always sees their own


def test_doctor_summary_with_no_checkins(pair):
    E, F = pair
    text = c.get("/api/history", headers=F).json()["doctor_summary"]
    assert "No completed check-ins" in text and "on 0 of 1 day" in text



# ---------- step 7: retries, missed calls, reminders, trends ----------
from datetime import datetime  # noqa: E402

import trends  # noqa: E402

DAY = (2030, 1, 7)  # a fixed day, so the fake clock never meets real calls


def at(h, m, s=0):
    return datetime(*DAY, h, m, s, tzinfo=history.IST)


def ticks(E, t):
    eid = elder_id(E)
    return [ev["type"] for i, ev in main.tick_all(t) if i == eid]


def today(E):
    return c.get("/api/me", headers=E).json()["elder"]["today"]


def test_rings_retries_then_tells_family_it_was_missed(pair, monkeypatch):
    E, F = pair
    assert ticks(E, at(8, 59)) == []
    assert ticks(E, at(9, 0)) == ["ring"]
    monkeypatch.setattr(main, "ist_now", lambda: at(9, 0, 20))
    assert today(E)["state"] == "ringing"
    c.post("/api/calls/declined", headers=E)  # try 1: "Not now"
    t = today(E)
    assert t["state"] == "retrying" and t["next_at"] == main.iso(at(9, 15))
    assert ticks(E, at(9, 10)) == []
    assert ticks(E, at(9, 15)) == ["ring"]            # try 2
    assert ticks(E, at(9, 16, 1)) == ["ring_end"]     # no answer in 60 s
    assert ticks(E, at(9, 31)) == ["ring"]            # try 3
    assert ticks(E, at(9, 32, 1)) == ["ring_end", "call_done"]
    assert ticks(E, at(11, 0)) == []                  # nothing more today
    missed = c.get("/api/calls", headers=F).json()["calls"][0]
    assert missed["status"] == "missed" and missed["concern"] and missed["summary"]["level"] == "none"
    assert missed["summary"]["reasons"][0] == 'Saathi tried 3 times (9:00 AM, 9:15 AM, 9:31 AM): no answer 2 times, "Not now" 1 time'
    assert "doesn't mean something is wrong" in missed["next_step"]


def test_answering_stops_retries(pair, monkeypatch):
    E, _ = pair
    assert ticks(E, at(9, 0)) == ["ring"]
    monkeypatch.setattr(main, "now", lambda: main.iso(at(9, 0, 30)))
    monkeypatch.setattr(main, "ist_now", lambda: at(9, 0, 30))
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    assert ticks(E, at(9, 20)) == [] and today(E)["state"] == "done"
    assert today(E)["tries"][0]["outcome"] == "answered"


def test_no_ring_when_calls_off_or_server_was_down(pair):
    E, _ = pair
    assert ticks(E, at(13, 0)) == []  # 4 hours late: don't start ringing now
    c.patch("/api/elders/me", json=dict(consent_calls=False), headers=E)
    assert ticks(E, at(9, 0)) == []


def test_medicine_reminder_snooze_taken_and_missed(pair, monkeypatch):
    E, F = pair
    assert c.post("/api/reminders", json=dict(label="BP ki goli", time="8:00"), headers=F).status_code == 422
    assert c.post("/api/reminders", json=dict(label="  ", time="08:00"), headers=F).status_code == 422
    c.post("/api/reminders", json=dict(label="BP ki goli", time="08:00"), headers=F)
    c.post("/api/reminders", json=dict(label="Sugar ki goli", time="08:30"), headers=E)
    rems = c.get("/api/reminders", headers=E).json()["reminders"]
    assert [(r["label"], r["created_by"]) for r in rems] == [("BP ki goli", "Priya"), ("Sugar ki goli", "Sunita")]
    eid = elder_id(E)
    first = [ev for i, ev in main.tick_all(at(8, 0)) if i == eid and ev["type"] == "reminder"]
    assert [x["label"] for x in first] == ["BP ki goli"]
    monkeypatch.setattr(main, "ist_now", lambda: at(8, 1))
    assert c.post(f"/api/doses/{first[0]['id']}", json=dict(action="taken"), headers=F).status_code == 403
    c.post(f"/api/doses/{first[0]['id']}", json=dict(action="snooze"), headers=E)
    assert "reminder" not in ticks(E, at(8, 5))
    assert ticks(E, at(8, 11)).count("reminder") == 1      # snooze over
    monkeypatch.setattr(main, "ist_now", lambda: at(8, 12))
    c.post(f"/api/doses/{first[0]['id']}", json=dict(action="taken"), headers=E)
    assert ticks(E, at(8, 30)) == ["reminder"]             # the 8:30 one
    assert [x for x in ticks(E, at(9, 30)) if x != "ring"] == ["dose"]  # never confirmed: missed (the 9:00 daily call rings too)
    st = {r["label"]: r["today"]["status"] for r in c.get("/api/reminders", headers=F).json()["reminders"]}
    assert st == {"BP ki goli": "taken", "Sugar ki goli": "missed"}
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    assert all(r["today"] is None for r in c.get("/api/reminders", headers=F).json()["reminders"])
    rid = rems[0]["id"]
    assert c.delete(f"/api/reminders/{rid}", headers=F).status_code == 200
    assert c.delete(f"/api/reminders/{rid}", headers=F).status_code == 404


def fake(day, med="taken", readings=(), symptoms=(), status="answered"):
    d = history.today() - timedelta(days=day)
    return dict(kind="checkin", status=status, started_at=datetime.combine(d, datetime.min.time(), history.IST).replace(hour=9).isoformat(),
                summary=dict(med=med, readings=list(readings), symptoms=list(symptoms)))


def bp(s, d, high=False):
    return dict(type="bp", s=s, d=d, out_of_range=high)


def keys(calls, **kw):
    return [t["key"] for t in trends.compute(calls, history.today(), "Mummy", **kw)]


def test_trend_rules():
    assert keys([fake(i, readings=[bp(135, 85)]) for i in range(8)]) == []
    rising = [fake(6 - i, readings=[bp(s, d)]) for i, (s, d) in enumerate([(130, 84)] * 3 + [(146, 90)] * 3)]
    assert keys(rising) == ["bp_rising"]
    assert keys([fake(i, readings=[bp(170, 104, True)]) for i in range(3)]) == ["bp_high"]
    assert keys([fake(1, med="missed"), fake(3, med="missed")], missed_doses=1) == ["med_missed"]
    assert keys([fake(1, med="missed"), fake(10, med="missed"), fake(11, med="missed")]) == []  # not this week
    assert keys([fake(i, symptoms=["sar dard hai", "Since: kal se"]) for i in (0, 2, 4)]) == ["symptom_pain"]
    assert keys([fake(0, status="missed"), fake(1, status="missed")]) == ["not_reached"]
    assert keys([fake(0), fake(1, status="missed"), fake(2, status="missed")]) == []  # today went fine


def test_trends_api_and_doctor_summary(pair):
    E, F = pair
    for _ in range(3):
        talk(E, "checkin", "theek", "haan", "bp", "172 over 106", "haan", "nahi")
    assert [t["key"] for t in c.get("/api/trends", headers=F).json()["trends"]] == ["bp_high"]
    assert "BP outside the limits 3 times in a row" in c.get("/api/history", headers=F).json()["doctor_summary"]
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    assert c.get("/api/trends", headers=F).json()["trends"] == []


# ---------- voice in help messages ----------
AUDIO = b"\x1aE\xdf\xa3" + b"0" * 4000  # looks like a small webm file


def put_voice(E, call_id, data=AUDIO, mime="audio/webm;codecs=opus"):
    return c.post(f"/api/calls/{call_id}/voice", content=data, headers={**E, "Content-Type": mime})


def test_family_can_play_the_elders_voice(pair):
    E, F = pair
    r = talk(E, "help", "dawai khatam ho gayi hai", "haan")
    assert put_voice(E, r["id"]).status_code == 200
    msg = c.get("/api/calls", headers=F).json()["calls"][0]
    assert msg["has_voice"]
    got = c.get(f"/api/calls/{r['id']}/voice", headers=F)
    assert got.status_code == 200 and got.content == AUDIO and got.headers["content-type"] == "audio/webm"
    assert c.get("/api/history", headers=F).json()["calls"][0]["has_voice"]


def test_voice_rules(pair):
    E, F = pair
    r = talk(E, "help", "shaam ko call karna", "haan")
    assert put_voice(E, r["id"], mime="text/plain").status_code == 415
    assert put_voice(E, r["id"], data=b"").status_code == 422
    assert put_voice(E, r["id"], data=b"0" * (main.VOICE_MAX + 1)).status_code == 413
    assert put_voice(F, r["id"]).status_code == 403                       # only the elder's phone
    chk = talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    assert put_voice(E, chk["id"]).status_code == 200                     # a finished check-in: the elder's answers
    assert c.get("/api/calls", headers=F).json()["calls"][0]["has_voice"]
    live = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    assert put_voice(E, live["id"]).status_code == 409                    # not while the call is still going
    unsent = c.post("/api/calls", json=dict(kind="help"), headers=E).json()
    assert put_voice(E, unsent["id"]).status_code == 409                  # nothing was sent


def test_recording_off_hides_and_blocks_voice(pair):
    E, F = pair
    r = talk(E, "help", "shaam ko call karna", "haan")
    put_voice(E, r["id"])
    c.patch("/api/elders/me", json=dict(consent_record=False), headers=E)
    assert not c.get("/api/calls", headers=F).json()["calls"][0]["has_voice"]
    assert c.get(f"/api/calls/{r['id']}/voice", headers=F).status_code == 404
    assert put_voice(E, r["id"]).status_code == 409
    other = c.post("/api/elders", json=dict(name="Ram Lal", family_label="Papa", phone="9876500000",
                                            call_time="08:00", language="hindi")).json()
    c.patch("/api/elders/me", json=dict(consent_record=True), headers=E)
    assert c.get(f"/api/calls/{r['id']}/voice", headers={"Authorization": "Bearer " + other["token"]}).status_code == 404  # another family's elder


# ---------- demo mode ----------
def test_demo_family_and_buttons():
    d = c.post("/api/demo").json()
    E, F = {"Authorization": "Bearer " + d["elder_token"]}, {"Authorization": "Bearer " + d["family_token"]}
    me = c.get("/api/me", headers=F).json()
    assert me["name"] == "Priya" and me["elder"]["demo"] and [f["name"] for f in me["elder"]["family"]] == ["Priya", "Rohit"]
    assert len(c.get("/api/history", headers=F).json()["points"]) > 10
    assert c.post("/api/demo/ring", headers=F).status_code == 200
    assert c.get("/api/me", headers=E).json()["elder"]["today"]["state"] == "ringing"
    c.post("/api/demo/help", headers=F)
    assert c.get("/api/calls", headers=F).json()["calls"][0]["summary"]["help_msg"].startswith("Beta, dawai khatam")
    c.post("/api/demo/reminder", headers=E)
    assert any(r["today"] and r["today"]["status"] == "due" for r in c.get("/api/reminders", headers=E).json()["reminders"])
    c.post("/api/demo/missed", headers=F)
    assert c.get("/api/me", headers=E).json()["elder"]["today"]["state"] == "missed"
    assert c.delete("/api/demo", headers=F).status_code == 200
    assert c.get("/api/me", headers=F).status_code == 401


def test_demo_buttons_never_touch_real_elders(pair):
    E, F = pair
    for what in ("ring", "help", "reminder", "missed"):
        assert c.post(f"/api/demo/{what}", headers=F).status_code == 403
    assert c.delete("/api/demo", headers=E).status_code == 403


# ---------- phone notifications ----------
import asyncio  # noqa: E402

import push  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import ec  # noqa: E402


def test_push_encryption_matches_rfc_8291_example():
    as_priv = ec.derive_private_key(int.from_bytes(push.unb64u("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), "big"), ec.SECP256R1())
    body = push.encrypt(b"When I grow up, I want to be a watermelon",
                        "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
                        "BTBZMqHH6r4Tts7J_aSIgg", salt=push.unb64u("DGv6ra1nlYgDCS1FRnbzlw"), server_key=as_priv)
    assert push.b64u(body) == ("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8w"
                               "EqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN")


def subscribe(H, endpoint):
    return c.post("/api/push/subscribe", headers=H, json=dict(endpoint=endpoint, keys=dict(p256dh="BAAA", auth="AAAA")))


@pytest.fixture
def sent(monkeypatch):
    out = []
    monkeypatch.setattr(main, "schedule_push", lambda sub, msg: out.append((sub["role"], sub["endpoint"], msg)))
    return out


def test_family_gets_help_and_missed_notifications(pair, sent):
    E, F = pair
    assert subscribe(F, "http://insecure.example/x").status_code == 422
    assert subscribe(F, "https://push.example/family-phone").status_code == 200
    assert subscribe(E, "https://push.example/elder-phone").status_code == 200
    talk(E, "help", "dawai khatam ho gayi hai", "haan")
    assert [(r, m["title"]) for r, _, m in sent] == [("family", "🚨 Mummy left a message")]
    assert sent[0][2]["body"] == "“dawai khatam ho gayi hai”"
    sent.clear()
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")             # all okay: no notification
    assert sent == []
    talk(E, "checkin", "sar dard hai", "kal se", "haan", "nahi", "nahi")
    assert sent[0][2]["title"] == "⚠️ Mummy's check-in: needs attention"


def test_elder_phone_gets_ring_and_reminder_in_her_language(pair, sent):
    E, F = pair
    subscribe(E, "https://push.example/elder-phone")
    c.patch("/api/elders/me", json=dict(language="hindi"), headers=E)
    main.notify(elder_id(E), dict(type="ring", n=1, of=3))
    main.notify(elder_id(E), dict(type="reminder", id=5, label="BP ki goli"))
    assert [(r, m["title"]) for r, _, m in sent] == [("elder", "📞 साथी कॉल कर रहा है"), ("elder", "💊 दवाई का समय")]


def test_sharing_off_only_help_reaches_family(pair, sent):
    E, F = pair
    subscribe(F, "https://push.example/family-phone")
    c.patch("/api/elders/me", json=dict(consent_share=False), headers=E)
    talk(E, "checkin", "sar dard hai", "kal se", "haan", "nahi", "nahi")
    assert sent == []
    talk(E, "help", "shaam ko call karna", "haan")
    assert [m["title"] for _, _, m in sent] == ["🚨 Mummy left a message"]


def test_dead_subscription_is_removed(pair, monkeypatch):
    E, F = pair
    subscribe(F, "https://push.example/gone")

    async def gone(*a, **k):
        return 410
    monkeypatch.setattr(push, "send", gone)
    with main.db() as con:
        sub = dict(con.execute("SELECT * FROM push_subs WHERE endpoint = 'https://push.example/gone'").fetchone())
    asyncio.run(main.deliver_push(sub, dict(title="x")))
    with main.db() as con:
        assert not con.execute("SELECT 1 FROM push_subs WHERE endpoint = 'https://push.example/gone'").fetchone()


def test_emergency_contacts(pair):
    E, F = pair
    assert c.post("/api/contacts", json=dict(name="Mehra ji", relation="Neighbour", phone="9811000111"), headers=E).status_code == 403
    assert c.post("/api/contacts", json=dict(name="Mehra ji", relation="Neighbour", phone="123"), headers=F).status_code == 422
    r = c.post("/api/contacts", json=dict(name="  Mehra   ji ", relation="Neighbour", phone="98110 00111"), headers=F).json()
    assert r["contacts"][0]["name"] == "Mehra ji" and r["contacts"][0]["phone"].endswith("9811000111")
    # the elder sees them on the home screen
    assert c.get("/api/me", headers=E).json()["elder"]["contacts"][0]["relation"] == "Neighbour"
    for i in range(4):
        c.post("/api/contacts", json=dict(name=f"P{i}", relation="Cousin", phone=f"98110001{i}0"), headers=F)
    assert c.post("/api/contacts", json=dict(name="Six", relation="x", phone="9811000999"), headers=F).status_code == 409
    cid = r["contacts"][0]["id"]
    assert c.delete(f"/api/contacts/{cid}", headers=F).json()["ok"]
    assert c.delete(f"/api/contacts/{cid}", headers=F).status_code == 404
    assert len(c.get("/api/contacts", headers=E).json()["contacts"]) == 4


def test_im_ok_counts_as_todays_checkin(pair):
    E, F = pair
    r = c.post("/api/calls/ok", headers=E).json()
    assert r["today"]["state"] == "done"
    assert c.post("/api/calls/ok", headers=F).status_code == 403
    assert c.post("/api/calls/ok", headers=E).status_code == 409   # once a day
    calls = c.get("/api/calls", headers=F).json()["calls"]
    ok = next(x for x in calls if x["id"] == r["id"])
    assert ok["status"] == "ok" and not ok["concern"] and "I'm OK today" in ok["summary"]["reasons"][0]
    with main.db() as con:
        msg = main.push_message(con, ok_elder_id(E), dict(type="call_done", id=r["id"], kind="checkin"), True)
    assert msg and "all is fine" in msg[1]["title"]


def ok_elder_id(E):
    with main.db() as con:
        return con.execute("SELECT id FROM elders WHERE token = ?", (E["Authorization"].split()[1],)).fetchone()["id"]


def test_im_ok_breaks_not_reached_streak():
    import trends
    from datetime import date
    mk = lambda day, status: dict(kind="checkin", status=status, started_at=f"2026-03-{day:02d}T05:00:00+00:00",
                                  summary=dict(readings=[], med="unknown", symptoms=[]))
    calls = [mk(1, "missed"), mk(2, "missed"), mk(3, "missed")]
    assert any(t["key"] == "not_reached" for t in trends.compute(calls, date(2026, 3, 3)))
    calls[-1] = mk(3, "ok")
    assert not any(t["key"] == "not_reached" for t in trends.compute(calls, date(2026, 3, 3)))


def test_one_family_phone_follows_two_elders():
    mk = lambda label: c.post("/api/elders", json=dict(name="Kamla Devi", family_label=label, phone="9876543211",
                                                       call_time="09:00", language="hindi")).json()
    m, n = mk("Mummy"), mk("Nani")
    f1 = c.post("/api/link", json=dict(code=m["elder"]["link_code"], name="Priya")).json()["token"]
    f2 = c.post("/api/link", json=dict(code=n["elder"]["link_code"], name="Priya")).json()["token"]
    H = lambda t: {"Authorization": "Bearer " + t}
    talk(H(n["token"]), "help", "shaam ko call karna please", "haan")
    assert c.get("/api/open", headers=H(f1)).json() == dict(label="Mummy", open=0)
    assert c.get("/api/open", headers=H(f2)).json() == dict(label="Nani", open=1)
    # the same phone's push subscription is kept for both elders
    sub = dict(endpoint="https://push.example/abc", keys=dict(p256dh="x", auth="y"))
    for t in (f1, f2):
        assert c.post("/api/push/subscribe", json=sub, headers=H(t)).json()["ok"]
    with main.db() as con:
        assert con.execute("SELECT COUNT(*) FROM push_subs WHERE endpoint = ?", (sub["endpoint"],)).fetchone()[0] == 2
    c.post("/api/push/unsubscribe", json=dict(endpoint=sub["endpoint"]), headers=H(f1))
    with main.db() as con:
        rows = con.execute("SELECT elder_id FROM push_subs WHERE endpoint = ?", (sub["endpoint"],)).fetchall()
    assert len(rows) == 1


def test_english_elder_gets_english_call():
    r = c.post("/api/elders", json=dict(name="Meera Iyer", family_label="Amma", phone="9876500033",
                                        call_time="09:00", language="english")).json()
    E = {"Authorization": "Bearer " + r["token"]}
    first = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    assert first["say"]["en"] == "Namaste Meera ji! I'm Saathi. How are you today?"
    out = talk(E, "checkin", "I am fine", "yes I took it", "bp", "130 over 85", "yes", "no, that's all")
    assert out["done"] and out["summary"]["med"] == "taken" and out["summary"]["readings"][0]["s"] == 130
    assert "Is that right?" in " ".join(x["t"] for x in out["summary"]["transcript"])
    # switching language later
    assert c.patch("/api/elders/me", json=dict(language="hindi"), headers=E).json()["elder"]["language"] == "hindi"
    assert c.patch("/api/elders/me", json=dict(language="french"), headers=E).status_code == 422


def test_names_start_with_a_capital():
    assert main.cap_name("ramesh  sharma") == "Ramesh Sharma"
    assert main.cap_name("McDonald") == "McDonald" and main.cap_name("रमेश") == "रमेश" and main.cap_name("mehra ji") == "Mehra ji"
    r = c.post("/api/elders", json=dict(name="ramesh kumar", family_label="papa", phone="9876543219",
                                        call_time="09:00", language="hinglish")).json()
    assert r["elder"]["name"] == "Ramesh Kumar" and r["elder"]["first_name"] == "Ramesh" and r["elder"]["family_label"] == "Papa"


def test_calls_only_on_chosen_days(pair, monkeypatch):
    E, _ = pair
    assert c.get("/api/me", headers=E).json()["elder"]["call_days"] == "0123456"   # every day unless chosen
    monday = datetime(*DAY).weekday()
    other = str((monday + 2) % 7)
    r = c.patch("/api/elders/me", json=dict(call_days=other + "x" + other), headers=E)
    assert r.status_code == 200 and r.json()["elder"]["call_days"] == other   # cleaned: digits 0-6, once each
    assert c.patch("/api/elders/me", json=dict(call_days=""), headers=E).status_code == 422
    assert ticks(E, at(9, 0)) == [] and ticks(E, at(11, 0)) == []             # not a call day: no ring, nothing missed
    monkeypatch.setattr(main, "ist_now", lambda: at(9, 30))
    t = today(E)
    assert t["state"] == "rest" and t["next_at"] == main.iso(main.at_time(main.date(*DAY) + main.timedelta(days=2), "09:00"))
    c.patch("/api/elders/me", json=dict(call_days=str(monday)), headers=E)
    assert ticks(E, at(9, 0)) == ["ring"]


def test_next_call_follows_up_on_yesterdays_worry(pair, monkeypatch):
    E, _ = pair
    monkeypatch.setattr(main, "now", lambda: main.iso(at(9, 5)))
    talk(E, "checkin", "Mera BP kal se thoda badha hua hai", "do din se", "haan", "nahi", "nahi")
    monkeypatch.setattr(main, "ist_now", lambda: at(9, 5) + main.timedelta(days=1))
    monkeypatch.setattr(main, "now", lambda: main.iso(at(9, 5) + main.timedelta(days=1)))
    r = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    assert "कल आपने बताया था कि आपका बीपी बढ़ा हुआ था" in r["say"]["deva"]   # Sunita's language is Hindi
    r = c.post(f"/api/calls/{r['id']}/reply", json=dict(text="aaj theek hai"), headers=E).json()
    assert r["step"] == "med"


def test_guide_voice_only_speaks_the_guides_own_texts(monkeypatch):
    """The male guide voice can be asked for a guide slide, never for free text."""
    import tts
    monkeypatch.setattr(tts, "enabled", lambda: True)
    ok = c.get("/api/guide-voice", params={"key": "ge1", "lang": "hindi", "time": "09:00"})
    assert ok.status_code == 200 and ok.json()["audio"][0].startswith("/api/tts/")
    assert c.get("/api/guide-voice", params={"key": "gw9"}).status_code == 404
    assert c.get("/api/guide-voice", params={"key": "ge1", "time": "9am"}).status_code == 400
    assert c.get("/api/guide-voice", params={"key": "ge1", "lang": "tamil"}).status_code == 404


def test_guide_voice_speaks_the_demo_tours_lines():
    r = c.get("/api/guide-voice", params={"key": "tr31", "lang": "hindi"})
    assert r.status_code == 200
    assert c.get("/api/guide-voice", params={"key": "tr99"}).status_code == 404


def test_family_can_only_ask_to_delete(pair):
    E, F = pair
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    assert c.post("/api/data/delete", json=dict(what="history"), headers=F).json() == dict(pending="history")
    assert c.get("/api/calls", headers=E).json()["calls"]   # still there
    assert c.get("/api/me", headers=E).json()["elder"]["delete_request"]["by"] == "Priya"
    assert c.post("/api/data/answer", json=dict(yes=True), headers=F).status_code == 403
    c.post("/api/data/answer", json=dict(yes=False), headers=E)
    assert c.get("/api/me", headers=E).json()["elder"]["delete_request"] is None
    assert c.get("/api/calls", headers=E).json()["calls"]


def test_elder_agrees_and_history_goes(pair):
    E, F = pair
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    c.post("/api/notes", json=dict(text="Spoke to her"), headers=F)
    c.post("/api/data/delete", json=dict(what="history"), headers=F)
    assert c.post("/api/data/answer", json=dict(yes=True), headers=E).json() == dict(deleted="history")
    assert c.get("/api/calls", headers=E).json()["calls"] == []
    assert c.get("/api/notes", headers=F).json()["notes"] == []
    assert c.get("/api/me", headers=F).json()["elder"]["name"] == "Sunita Sharma"


def test_elder_deletes_account(pair):
    E, F = pair
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    assert c.post("/api/data/delete", json=dict(what="account"), headers=E).json() == dict(deleted="account")
    assert c.get("/api/me", headers=E).status_code == 401
    assert c.get("/api/me", headers=F).status_code == 401


def test_no_ring_again_after_deleting_today(pair):
    E, _ = pair
    c.patch("/api/elders/me", json=dict(call_time="00:00"), headers=E)
    c.post("/api/data/delete", json=dict(what="history"), headers=E)
    assert c.get("/api/me", headers=E).json()["elder"]["today"]["state"] == "done"


def test_second_voice_is_used_when_chosen(pair, monkeypatch):
    E, _ = pair
    monkeypatch.setattr(main.tts, "enabled", lambda: True)
    used = lambda r: main.sqlite3.connect(main.DB).execute(
        "SELECT voice FROM tts_parts WHERE id = ?", (r["say"]["audio"][0][9:-4],)).fetchone()[0]
    one = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    two = c.post("/api/calls", json=dict(kind="checkin"), headers=E | {"X-Saathi-Voice": "2"}).json()
    assert used(one) is None and used(two) == main.tts.guide_voice()


def test_voice_sample_only_two_voices():
    assert c.get("/api/voice-sample?voice=3").status_code == 404


def test_patterns_need_both_yes(pair):
    E, F = pair
    assert c.get("/api/patterns", headers=F).status_code == 403
    assert c.post("/api/patterns/consent", json=dict(on=True), headers=E).status_code == 409
    c.post("/api/patterns/consent", json=dict(on=True), headers=F)
    assert c.get("/api/patterns", headers=F).status_code == 403
    c.post("/api/patterns/consent", json=dict(on=True), headers=E)
    assert c.get("/api/patterns", headers=F).status_code == 200
    c.post("/api/patterns/consent", json=dict(on=False), headers=E)
    assert c.get("/api/patterns", headers=F).status_code == 403


def test_ai_never_sees_real_calls(pair, monkeypatch):
    import seed_demo
    E, F = pair
    talk(E, "checkin", "REAL-WORDS dard hai", "kal se", "haan", "nahi", "nahi")
    eid = main.sqlite3.connect(main.DB).execute("SELECT MAX(id) FROM elders").fetchone()[0]
    c.post("/api/patterns/consent", json=dict(on=True), headers=F)
    c.post("/api/patterns/consent", json=dict(on=True), headers=E)
    sent = []

    async def fake(rows):
        sent.extend(rows)
        return [dict(title="t", detail="d")]
    monkeypatch.setattr(main.patterns, "key", lambda: "x")
    monkeypatch.setattr(main.patterns, "ask_ai", fake)
    assert c.post("/api/patterns/ai", headers=F).status_code == 409   # only real calls: nothing is sent
    seed_demo.seed(eid, 90)
    r = c.post("/api/patterns/ai", headers=F).json()
    assert r["concerns"] and sent and "REAL-WORDS" not in str(sent) and "Sunita" not in str(sent)
    assert any("Pain" in x["title"] for x in c.get("/api/patterns", headers=F).json()["concerns"])


def test_family_logout_ends_the_link_elder_logout_does_not(pair):
    E, F = pair
    assert c.post("/api/logout", headers=E).status_code == 200
    assert c.get("/api/me", headers=E).status_code == 200
    assert c.post("/api/logout", headers=F).status_code == 200
    assert c.get("/api/me", headers=F).status_code == 401
    assert c.get("/api/me", headers=E).json()["elder"]["family"] == []


def family_sets_up():
    r = c.post("/api/family/setup", json=dict(your_name="priya", name="ramesh sharma", family_label="Papa", phone="9876543210",
                                              call_time="09:00", language="hinglish")).json()
    return {"Authorization": "Bearer " + r["token"]}, r["elder"]["elder_code"]


def test_family_sets_up_and_elder_signs_in_with_the_code():
    main.BAD_CODES.clear()
    F, code = family_sets_up()
    me = c.get("/api/me", headers=F).json()["elder"]
    assert me["name"] == "Ramesh Sharma" and me["accepted"] is False and not any(me["consent"].values())
    r = c.post("/api/elder-login", json=dict(code=code)).json()
    E = {"Authorization": "Bearer " + r["token"]}
    assert "elder_code" not in r["elder"]
    assert c.post("/api/elder-login", json=dict(code=code)).status_code == 404   # works once
    assert c.post("/api/elders/me/accept", json=dict(consent_calls=True, consent_share=True, consent_record=False), headers=F).status_code == 403
    c.post("/api/elders/me/accept", json=dict(consent_calls=True, consent_share=True, consent_record=False), headers=E)
    me = c.get("/api/me", headers=F).json()["elder"]
    assert me["accepted"] and me["consent"] == dict(calls=True, share=True, record=False)
    new = c.post("/api/family/elder-code", headers=F).json()["code"]
    c.post("/api/elder-login", json=dict(code=new))
    assert c.get("/api/me", headers=E).status_code == 401   # the old phone is signed out


def test_family_edits_details_not_consent_and_can_remove_before_yes():
    main.BAD_CODES.clear()
    F, _ = family_sets_up()
    c.patch("/api/family/elder", json=dict(call_time="10:30", consent_share=True), headers=F)
    me = c.get("/api/me", headers=F).json()["elder"]
    assert me["call_time"] == "10:30" and me["consent"]["share"] is False
    assert c.post("/api/data/delete", json=dict(what="account"), headers=F).json() == dict(deleted="account")


def test_wrong_codes_are_limited():
    main.BAD_CODES.clear()
    for _ in range(10):
        assert c.post("/api/elder-login", json=dict(code="abc")).status_code == 404
    assert c.post("/api/elder-login", json=dict(code="abc")).status_code == 429
    main.BAD_CODES.clear()


def test_one_persons_wrong_codes_do_not_lock_out_others():
    main.BAD_CODES.clear()
    _, code = family_sets_up()
    guesser = TestClient(main.app, client=("10.0.0.9", 1))
    for _ in range(11):
        guesser.post("/api/elder-login", json=dict(code="abc"))
    assert guesser.post("/api/elder-login", json=dict(code="abc")).status_code == 429
    assert c.post("/api/elder-login", json=dict(code=code)).status_code == 200
    main.BAD_CODES.clear()


def test_guessing_from_many_devices_is_still_stopped():
    main.BAD_CODES.clear()
    for n in range(100):
        TestClient(main.app, client=(f"10.0.1.{n}", 1)).post("/api/elder-login", json=dict(code="abc"))
    assert c.post("/api/elder-login", json=dict(code="abc")).status_code == 429
    main.BAD_CODES.clear()


def test_ai_answer_is_found_in_whatever_wraps_it():
    import patterns
    one = [{"title": "t", "detail": "d"}]
    wrapped = 'Sure!\n```json\n{"concerns": [{"title": "t", "detail": "d"}]}\n```'
    assert patterns.concerns_in({"concerns": one}) == one
    assert patterns.concerns_in({"data": {"text": wrapped}}) == one
    assert patterns.concerns_in({"response": "hello"}) is None


def test_sample_data_can_be_added_and_removed_without_touching_real_checkins(pair):
    E, F = pair
    talk(E, "checkin", "theek", "haan", "nahi", "nahi")
    assert c.post("/api/sample", headers=E).status_code == 403
    n = c.post("/api/sample", headers=F).json()["count"]
    assert n == 30 and c.post("/api/sample", headers=F).json()["count"] == 30   # pressing twice adds nothing
    assert c.get("/api/history", headers=F).json()["doctor_summary"].startswith("SAMPLE DATA")
    assert c.delete("/api/sample", headers=F).json()["count"] == 0
    left = c.get("/api/calls?limit=60", headers=F).json()["calls"]
    assert len(left) == 1
    assert not c.get("/api/history", headers=F).json()["doctor_summary"].startswith("SAMPLE DATA")


def test_excel_report_lists_days_medicine_and_problems_for_family_only(pair):
    import io
    from openpyxl import load_workbook
    E, F = pair
    talk(E, "checkin", "sir mein dard hai", "kal se", "nahi bhool gayi", "bp", "172 over 106", "haan", "nahi")
    assert c.get("/api/report.xlsx", headers=E).status_code == 403
    r = c.get("/api/report.xlsx", headers=F)
    assert r.status_code == 200 and "attachment" in r.headers["content-disposition"]
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Summary", "Medicines", "Problems", "BP and sugar", "Daily log"]
    log = wb["Daily log"]
    row = dict(zip([x.value for x in log[4]], [x.value for x in log[5]]))
    assert row["Medicine"] == "Missed" and "dard" in row["Problem mentioned"] and row["Blood pressure"] == "172/106"
    preview = c.get("/api/report", headers=F).json()["sheets"]
    assert [s["name"] for s in preview] == wb.sheetnames and preview[3]["rows"][0]["cells"][-1] == "High BP"
    assert c.get("/api/report", headers=E).status_code == 403


def test_guessing_the_family_code_is_stopped(pair):
    main.BAD_CODES.clear()
    for _ in range(10):
        assert c.post("/api/link", json={"code": "ZZZZZZ", "name": "Someone"}).status_code == 404
    assert c.post("/api/link", json={"code": "ZZZZZZ", "name": "Someone"}).status_code == 429
    main.BAD_CODES.clear()
