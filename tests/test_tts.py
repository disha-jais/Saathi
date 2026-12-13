"""Saathi's ElevenLabs voice, with ElevenLabs faked: no network, no key needed."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from test_api import c, main, pair, talk  # noqa: E402,F401  (pair is a fixture)

import tts  # noqa: E402

calls = []


class FakeEleven:
    def __init__(self, **kw): pass
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False
    async def post(self, url, params, headers, json):
        calls.append(dict(url=url, headers=headers, json=json))
        return type("R", (), dict(status_code=200, content=b"ID3fake-mp3", text=""))()


def setup_voice(monkeypatch, tmp_path):
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key")
    monkeypatch.setattr(tts, "CACHE", tmp_path)
    monkeypatch.setattr(tts, "_rejected", False)          # an earlier test may have left the voice switched off
    monkeypatch.setattr(tts.httpx, "AsyncClient", FakeEleven)
    calls.clear()


def test_no_key_no_audio(pair, monkeypatch):
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    E, _ = pair
    r = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    assert r["say"]["audio"] == [] and r["say"]["latin"]   # the app uses the browser voice


def test_call_lines_come_with_saathi_voice(pair, monkeypatch, tmp_path):
    setup_voice(monkeypatch, tmp_path)
    E, _ = pair
    r = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    urls = r["say"]["audio"]
    assert len(urls) == 2 and all(u.startswith("/api/tts/") for u in urls)   # "Namaste Sunita ji!" + the fixed question
    a = c.get(urls[1])
    assert a.status_code == 200 and a.headers["content-type"] == "audio/mpeg" and a.content == b"ID3fake-mp3"
    assert calls[0]["json"]["text"] == "मैं साथी हूँ। आज आप कैसे हैं?"       # Hindi elder: read from Devanagari
    assert calls[0]["headers"]["xi-api-key"] == "test-key"
    c.get(urls[1])
    assert len(calls) == 1                                                  # second time: from the cache
    # the same fixed sentence in another call: same file
    r2 = talk(E, "checkin", "theek hoon")
    assert c.get("/api/tts/" + "0" * 32 + ".mp3").status_code == 404        # made-up ids don't speak
    assert c.get("/api/tts/not-an-id.mp3").status_code == 404


def test_english_elder_hears_english(monkeypatch, tmp_path):
    setup_voice(monkeypatch, tmp_path)
    r = c.post("/api/elders", json=dict(name="Meera Iyer", family_label="Amma", phone="9876500044",
                                        call_time="09:00", language="english")).json()
    E = {"Authorization": "Bearer " + r["token"]}
    out = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()
    c.get(out["say"]["audio"][1])
    assert calls[-1]["json"]["text"] == "I'm Saathi. How are you today?"


def test_elevenlabs_down_gives_503(pair, monkeypatch, tmp_path):
    setup_voice(monkeypatch, tmp_path)

    class Down(FakeEleven):
        async def post(self, *a, **kw):
            return type("R", (), dict(status_code=401, content=b"", text="bad key"))()
    monkeypatch.setattr(tts.httpx, "AsyncClient", Down)
    E, _ = pair
    r = c.post("/api/calls", json=dict(kind="help"), headers=E).json()
    assert c.get(r["say"]["audio"][0]).status_code == 503                   # the app then falls back to the browser voice
    r = c.post("/api/calls", json=dict(kind="help"), headers=E).json()
    assert r["say"]["audio"] == []                                          # a rejected key isn't tried on every line
    monkeypatch.setattr(tts, "_rejected", False)


def test_used_up_key_limit_keeps_saved_sentences(pair, monkeypatch, tmp_path):
    setup_voice(monkeypatch, tmp_path)
    E, _ = pair
    first = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()["say"]["audio"]
    assert c.get(first[1]).status_code == 200                               # this sentence is now saved

    class Full(FakeEleven):
        async def post(self, *a, **kw):
            return type("R", (), dict(status_code=401, content=b"", text='{"detail":{"code":"quota_exceeded"}}'))()
    monkeypatch.setattr(tts.httpx, "AsyncClient", Full)
    assert c.get(first[0]).status_code == 503                               # a new sentence: the browser voice
    again = c.post("/api/calls", json=dict(kind="checkin"), headers=E).json()["say"]["audio"]
    assert c.get(again[1]).status_code == 200                               # the saved one still plays


def test_nahi_is_spoken_clearly():
    assert tts.spoken_text(("Haan ya nahi boliye.", "हाँ या नहीं बोलिए।", "Say yes or no."), "hindi") == "हाँ या न-हीं बोलिए।"
    assert tts.spoken_text(("Haan ya nahi boliye.", "हाँ या नहीं बोलिए।", "Say yes or no."), "english") == "Say yes or no."
