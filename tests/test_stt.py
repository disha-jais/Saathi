"""Speech-to-text (ElevenLabs Scribe or Wispr Flow): which one is on, the requests, and the /hear endpoint."""
import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from test_api import c, main, pair  # noqa: E402,F401  (pair is a fixture)

import stt  # noqa: E402

WAV = b"RIFF" + b"\0" * 2000


def keys(monkeypatch, eleven=None, wispr=None, choice=None):
    for name, val in (("ELEVENLABS_API_KEY", eleven), ("WISPR_API_KEY", wispr), ("SAATHI_STT", choice)):
        if val is None:
            monkeypatch.delenv(name, raising=False)
        else:
            monkeypatch.setenv(name, val)
    monkeypatch.setattr(stt, "_rejected", set())


def test_which_service(monkeypatch):
    keys(monkeypatch)
    assert stt.provider() is None
    keys(monkeypatch, eleven="sk")
    assert stt.provider() == "elevenlabs"
    keys(monkeypatch, eleven="sk", wispr="fl")
    assert stt.provider() == "wispr"
    keys(monkeypatch, eleven="sk", wispr="fl", choice="elevenlabs")
    assert stt.provider() == "elevenlabs"
    keys(monkeypatch, eleven="sk", choice="off")
    assert stt.provider() is None
    keys(monkeypatch, eleven="sk", choice="wispr")   # asked for Wispr but no key
    assert stt.provider() is None


def test_off_without_a_key(pair, monkeypatch):
    E, _ = pair
    keys(monkeypatch)
    assert c.get("/api/me", headers=E).json()["elder"]["stt"] is None
    call = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    r = c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**E, "Content-Type": "audio/wav"})
    assert r.status_code == 200 and r.json() == {"text": None}


def test_request_shapes():
    body = stt.wispr_body(b"abc", "hi", ["Sunita", "BP", "BP", ""])
    assert base64.b64decode(body["audio"]) == b"abc"
    assert body["language"] == ["hi"] and body["context"]["dictionary_context"] == ["Sunita", "BP"]
    form = stt.eleven_form("hi", ["Sunita", "BP", "BP", "x" * 60, "a b c d e f", "<bad>"])
    assert form["model_id"] == "scribe_v2" and form["language_code"] == "hin"
    assert form["keyterms"] == ["Sunita", "BP"]
    assert stt.eleven_form("en", [])["language_code"] == "eng" and "keyterms" not in stt.eleven_form("en", [])


def test_hear_uses_the_service_text(pair, monkeypatch):
    E, F = pair
    keys(monkeypatch, eleven="sk-test")
    sent = {}

    async def fake(wav, lang, words):
        sent.update(wav=wav, lang=lang, words=words)
        return "मेरे सर में दर्द है"
    monkeypatch.setattr(stt, "transcribe", fake)
    assert c.get("/api/me", headers=E).json()["elder"]["stt"] == "elevenlabs"
    call = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    h = {**E, "Content-Type": "audio/wav"}
    r = c.post(f"/api/calls/{call['id']}/hear?lang=hi", content=WAV, headers=h)
    assert r.json() == {"text": "मेरे सर में दर्द है"} and sent["wav"] == WAV and sent["lang"] == "hi" and "BP" in sent["words"]
    assert c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**E, "Content-Type": "audio/webm"}).status_code == 415
    assert c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**F, "Content-Type": "audio/wav"}).status_code == 403
    assert c.post("/api/calls/999999/hear", content=WAV, headers=h).status_code == 404


def test_words_in_other_scripts_are_dropped():
    assert stt.clean("हाँ मैं के ना知道 क्या बात है।") == "हाँ मैं के क्या बात है।"
    assert stt.clean("call बंद कर दे।") == "call बंद कर दे।"
    assert stt.clean("BP 140/90, शुगर 110 ₹") == "BP 140/90, शुगर 110 ₹"
    assert stt.clean("知道 你好 हाँ") is None          # mostly wrong: use the browser's text
    assert stt.clean("   ") is None
