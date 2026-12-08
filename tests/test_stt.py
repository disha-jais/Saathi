"""Wispr Flow speech-to-text: off without a key, the request it sends, and the /hear endpoint."""
import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from test_api import c, main, pair  # noqa: E402,F401  (pair is a fixture)

import stt  # noqa: E402

WAV = b"RIFF" + b"\0" * 2000


def test_off_without_a_key(pair, monkeypatch):
    E, _ = pair
    monkeypatch.delenv("WISPR_API_KEY", raising=False)
    assert not c.get("/api/me", headers=E).json()["elder"]["wispr"]
    call = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    r = c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**E, "Content-Type": "audio/wav"})
    assert r.status_code == 200 and r.json() == {"text": None}


def test_request_shape():
    body = stt.request_body(b"abc", "hi", ["Sunita", "BP", "BP", ""])
    assert base64.b64decode(body["audio"]) == b"abc"
    assert body["language"] == ["hi"] and body["context"]["dictionary_context"] == ["Sunita", "BP"]
    assert body["properties"]["language"] == "hi"


def test_hear_uses_wispr_text(pair, monkeypatch):
    E, F = pair
    monkeypatch.setenv("WISPR_API_KEY", "fl-test")
    sent = {}

    async def fake(wav, lang, words):
        sent.update(wav=wav, lang=lang, words=words)
        return "मेरे सर में दर्द है"
    monkeypatch.setattr(stt, "transcribe", fake)
    assert c.get("/api/me", headers=E).json()["elder"]["wispr"]
    call = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    h = {**E, "Content-Type": "audio/wav"}
    r = c.post(f"/api/calls/{call['id']}/hear?lang=hi", content=WAV, headers=h)
    assert r.json() == {"text": "मेरे सर में दर्द है"} and sent["wav"] == WAV and sent["lang"] == "hi" and "BP" in sent["words"]
    assert c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**E, "Content-Type": "audio/webm"}).status_code == 415
    assert c.post(f"/api/calls/{call['id']}/hear", content=WAV, headers={**F, "Content-Type": "audio/wav"}).status_code == 403
    assert c.post("/api/calls/999999/hear", content=WAV, headers=h).status_code == 404
