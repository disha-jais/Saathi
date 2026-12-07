"""Demo mode: a sample family to show the whole app in two minutes.

"Try a demo" on the welcome screen makes Sunita (Mummy) with 30 days of history and
Priya and Rohit linked, and gives this device both the elder's and Priya's token, so
"Switch role" flips between the two phones. The buttons below set things off now
instead of waiting for the call time. They only work on demo elders, never real ones.
"""
import json
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException

import call_engine
import history
import main
import seed_demo

router = APIRouter(prefix="/api/demo")


def demo_elder(me=Depends(main.whoami)):
    with main.db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
    if not e["demo"]:
        raise HTTPException(403, "Only works in the demo")
    return e


def reset_today(con, e):
    """Forget today's check-in and tries, so the demo can ring again."""
    a, b = history.utc_bounds(history.today(), history.today())
    con.execute("DELETE FROM calls WHERE elder_id = ? AND kind = 'checkin' AND started_at >= ? AND started_at < ?", (e["id"], a, b))
    con.execute("DELETE FROM attempts WHERE elder_id = ? AND day = ?", (e["id"], history.today().isoformat()))


@router.post("")
def start_demo():
    with main.db() as con:
        token = main.secrets.token_urlsafe(24)
        cur = con.execute(
            """INSERT INTO elders (token, name, family_label, phone, call_time, language, link_code, created_at, demo)
               VALUES (?,?,?,?,?,?,?,?,1)""",
            (token, "Sunita Sharma", "Mummy", "+919876543210", "09:00", "hinglish", main.new_code(con), main.now()))
        eid = cur.lastrowid
        fam = {}
        for name in ("Priya", "Rohit"):
            fam[name] = main.secrets.token_urlsafe(24)
            con.execute("INSERT INTO family (token, elder_id, name, created_at) VALUES (?,?,?,?)", (fam[name], eid, name, main.now()))
        con.execute("INSERT INTO contacts (elder_id, name, relation, phone, created_by, created_at) VALUES (?,?,?,?,?,?)",
                    (eid, "Mehra ji", "Neighbour, flat 4B", "+919811000111", "Priya", main.now()))
        for label, at in (("BP ki goli", "08:00"), ("Sugar ki goli", "20:00")):
            con.execute("INSERT INTO reminders (elder_id, label, time, created_by, created_at) VALUES (?,?,?,?,?)",
                        (eid, label, at, "Priya", main.now()))
    seed_demo.seed(eid, 30)
    with main.db() as con:
        last = con.execute("SELECT id FROM calls WHERE elder_id = ? AND status = 'answered' ORDER BY started_at DESC LIMIT 1", (eid,)).fetchone()
        con.execute("INSERT INTO notes (elder_id, call_id, author, text, created_at) VALUES (?,?,?,?,?)",
                    (eid, last["id"], "Rohit", "Spoke to Mummy in the evening, she sounded fine.", main.now()))
    return dict(elder_token=token, family_token=fam["Priya"])


@router.post("/ring")
async def ring_now(e=Depends(demo_elder)):
    at = main.ist_now()
    with main.db() as con:
        reset_today(con, e)
        con.execute("INSERT INTO attempts (elder_id, day, n, at, outcome) VALUES (?,?,1,?,'ringing')",
                    (e["id"], at.date().isoformat(), main.iso(at)))
    await main.hub.send(e["id"], dict(type="ring", n=1, of=main.TRIES))
    return dict(ok=True)


@router.post("/help")
async def help_message(e=Depends(demo_elder)):
    st, _ = call_engine.start("help", e["name"].split()[0])
    for said in ("Beta, dawai khatam ho gayi hai, shaam ko le aana", "haan"):
        st, _ = call_engine.reply(st, said)
    with main.db() as con:
        cur = con.execute("INSERT INTO calls (elder_id, kind, status, state, started_at, ended_at) VALUES (?,?,?,?,?,?)",
                          (e["id"], "help", st["status"], json.dumps(st, ensure_ascii=False), main.now(), main.now()))
    await main.hub.send(e["id"], dict(type="call_done", id=cur.lastrowid, kind="help"))
    return dict(ok=True)


@router.post("/reminder")
async def reminder_now(e=Depends(demo_elder)):
    at = main.ist_now()
    with main.db() as con:
        r = con.execute("SELECT * FROM reminders WHERE elder_id = ? AND active = 1 ORDER BY time LIMIT 1", (e["id"],)).fetchone()
        rid = r["id"] if r else con.execute("INSERT INTO reminders (elder_id, label, time, created_by, created_at) VALUES (?,?,?,?,?)",
                                             (e["id"], "BP ki goli", "08:00", "Priya", main.now())).lastrowid
        label = r["label"] if r else "BP ki goli"
        con.execute("DELETE FROM doses WHERE reminder_id = ? AND day = ?", (rid, at.date().isoformat()))
        cur = con.execute("INSERT INTO doses (reminder_id, elder_id, day, status, due_at) VALUES (?,?,?,?,?)",
                          (rid, e["id"], at.date().isoformat(), "due", main.iso(at)))
    await main.hub.send(e["id"], dict(type="reminder", id=cur.lastrowid, label=label))
    return dict(ok=True)


@router.post("/missed")
async def missed_day(e=Depends(demo_elder)):
    """Three tries with no completed call, as if 30 minutes had passed."""
    at = main.ist_now()
    with main.db() as con:
        reset_today(con, e)
        for n, (back, outcome) in enumerate([(2 * main.RETRY_MIN, "no_answer"), (main.RETRY_MIN, "declined"), (0, "no_answer")], 1):
            con.execute("INSERT INTO attempts (elder_id, day, n, at, outcome) VALUES (?,?,?,?,?)",
                        (e["id"], at.date().isoformat(), n, main.iso(at - timedelta(minutes=back)), outcome))
        events = main.tick_calls(con, e, at)
    for ev in events:
        await main.hub.send(*ev)
    return dict(ok=True)


@router.delete("")
def end_demo(e=Depends(demo_elder)):
    with main.db() as con:
        con.execute("DELETE FROM doses WHERE elder_id = ?", (e["id"],))
        con.execute("DELETE FROM elders WHERE id = ?", (e["id"],))
    return dict(ok=True)
