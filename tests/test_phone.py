"""Twilio phone calls, with fake (signed) webhook requests. No real calls, no network."""
import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import test_api  # noqa: E402  (sets up the throwaway database first)
from test_api import c, main  # noqa: E402

import phone  # noqa: E402

CONF = dict(TWILIO_ACCOUNT_SID="AC_test", TWILIO_AUTH_TOKEN="secret-token", TWILIO_FROM="+15550001111",
            SAATHI_PUBLIC_URL="https://saathi.example")


def signed(path, fields, token="secret-token"):
    fields = {"AccountSid": "AC_test", **fields}
    sig = phone.signature(token, "https://saathi.example" + path, fields)
    return c.post(path, data=fields, headers={"X-Twilio-Signature": sig})


def new_elder():
    r = c.post("/api/elders", json=dict(name="Kamla Devi", family_label="Nani", phone="9876500022",
                                        call_time="10:00", language="hindi")).json()
    with main.db() as con:
        return con.execute("SELECT id FROM elders WHERE token = ?", (r["token"],)).fetchone()["id"], r["token"]


def test_off_without_keys(monkeypatch):
    for k in CONF:
        monkeypatch.delenv(k, raising=False)
    assert not phone.enabled()
    assert c.post("/twilio/answer?elder=1", data={}).status_code == 404


def test_signature_matches_twilio_docs_example():
    params = {"CallSid": "CA1234567890ABCDE", "Caller": "+12349013030", "Digits": "1234", "From": "+12349013030", "To": "+18005551212"}
    assert phone.signature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", params) == "0/KCTR6DLpKmkAf8muzZqo1nDgQ="


def test_signature_round_trip():
    s = phone.signature("tok", "https://x.example/twilio/turn?call=1", {"b": "2", "a": "1"})
    assert s == phone.signature("tok", "https://x.example/twilio/turn?call=1", {"a": "1", "b": "2"})   # field order doesn't matter
    assert s != phone.signature("tok2", "https://x.example/twilio/turn?call=1", {"a": "1", "b": "2"})


def test_phone_checkin_end_to_end(monkeypatch):
    for k, v in CONF.items():
        monkeypatch.setenv(k, v)
    eid, token = new_elder()
    # forged requests are refused
    assert c.post(f"/twilio/answer?elder={eid}", data={"AccountSid": "AC_test"}, headers={"X-Twilio-Signature": "nope"}).status_code == 403
    assert signed(f"/twilio/answer?elder={eid}", {}, token="wrong").status_code == 403

    r = signed(f"/twilio/answer?elder={eid}", {"CallSid": "CA1"})
    assert r.status_code == 200 and "<Gather" in r.text and 'language="hi-IN"' in r.text
    call_id = int(r.text.split("call=")[1].split("&")[0])
    path = f"/twilio/turn?call={call_id}&elder={eid}"
    for said in ["sar dard hai", "kal se", "haan", "bp", "140 over 90", "haan"]:
        r = signed(path, {"SpeechResult": said})
        assert "<Gather" in r.text
        if said == "bp":
            assert 'language="en-IN"' in r.text   # numbers are heard in Indian English
    r = signed(path, {"SpeechResult": "nahi"})
    assert "<Hangup/>" in r.text
    calls = c.get("/api/calls", headers={"Authorization": "Bearer " + token}).json()["calls"]
    done = next(x for x in calls if x["id"] == call_id)
    assert done["status"] == "answered" and done["summary"]["readings"][0]["s"] == 140


def test_silence_and_hang_up(monkeypatch):
    for k, v in CONF.items():
        monkeypatch.setenv(k, v)
    eid, token = new_elder()
    r = signed(f"/twilio/answer?elder={eid}", {})
    call_id = int(r.text.split("call=")[1].split("&")[0])
    r = signed(f"/twilio/turn?call={call_id}&elder={eid}&silent=1", {})
    assert r.status_code == 200
    assert signed(f"/twilio/status?elder={eid}", {"CallStatus": "completed"}).status_code == 204
    calls = c.get("/api/calls", headers={"Authorization": "Bearer " + token}).json()["calls"]
    assert next(x for x in calls if x["id"] == call_id)["status"] != "in_progress"


def test_place_call_request(monkeypatch):
    for k, v in CONF.items():
        monkeypatch.setenv(k, v)
    sent = {}

    class Fake:
        def __init__(self, **kw): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *a): return False
        async def post(self, url, data, auth):
            sent.update(url=url, data=data, auth=auth)
            return type("R", (), dict(status_code=201, content=b"{}", json=lambda self: {"sid": "CA9"}))()
    monkeypatch.setattr(phone.httpx, "AsyncClient", Fake)
    assert asyncio.run(phone.place_call(7, "+919876500022")) == "CA9"
    assert sent["url"].endswith("/Accounts/AC_test/Calls.json") and sent["auth"] == ("AC_test", "secret-token")
    assert sent["data"]["To"] == "+919876500022" and sent["data"]["Url"] == "https://saathi.example/twilio/answer?elder=7"


def test_call_my_phone_now(monkeypatch):
    _, token = new_elder()
    E = {"Authorization": "Bearer " + token}
    assert c.post("/api/phone/call-now", headers=E).status_code == 400          # Twilio not set up
    for k, v in CONF.items():
        monkeypatch.setenv(k, v)
    assert c.get("/api/me", headers=E).json()["elder"]["phone_calls"] is True
    placed = []

    async def fake_place(elder_id, number):
        placed.append(number)
        return "CA1"
    monkeypatch.setattr(phone, "place_call", fake_place)
    r = c.post("/api/phone/call-now", headers=E)
    assert r.status_code == 200 and placed == ["+919876500022"]

    async def failing(elder_id, number):
        return None
    monkeypatch.setattr(phone, "place_call", failing)
    assert c.post("/api/phone/call-now", headers=E).status_code == 502
