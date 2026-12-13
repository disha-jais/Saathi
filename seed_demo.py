"""Fill an elder's history with past check-ins, for the demo and for trying History.

    python3 seed_demo.py            # adds 30 days to the most recently set-up elder
    python3 seed_demo.py --days 60 --elder 2

Each day runs the real call engine with typed answers, then the call is dated back.
Readings drift a little and a few days are bad on purpose (headache, missed medicine,
high BP, a missed call), so the charts and the doctor summary have something to show.
"""
import argparse
import json
import random
from datetime import datetime, time, timedelta

import call_engine
import main
from history import IST

GOOD = ["theek hoon", "achha hoon", "badhiya", "theek hai beta"]


def answers(day, rng, bp, sugar):
    """Typed answers for one call, in the order Saathi asks."""
    if day % 9 == 4:
        feel = ["sar dard hai", "kal se"]
    elif day % 13 == 7:
        feel = ["thoda chakkar aa raha hai", "aaj subah se"]
    else:
        feel = [rng.choice(GOOD)]
    med = ["nahi bhool gayi"] if day % 8 == 3 else ["haan le li"]
    if day % 3 == 0:
        read = ["both", f"{bp[0]} over {bp[1]}", "haan", str(sugar), "haan"]
    elif day % 3 == 1:
        read = ["bp", f"{bp[0]} over {bp[1]}", "haan"]
    else:
        read = ["nahi"]
    return feel + med + read + ["nahi"]


def seed(elder_id, days):
    rng = random.Random(elder_id)
    today = datetime.now(IST).date()
    with main.db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (elder_id,)).fetchone()
        hh, mm = map(int, e["call_time"].split(":"))
        made = 0
        family = [r["name"] for r in con.execute("SELECT name FROM family WHERE elder_id = ? ORDER BY id", (elder_id,))]
        for back in range(days, 0, -1):
            day = days - back
            when = datetime.combine(today - timedelta(days=back), time(hh, mm), IST) + timedelta(minutes=rng.randint(0, 6))
            start = when.astimezone(main.timezone.utc).isoformat(timespec="seconds")
            end = (when + timedelta(minutes=2)).astimezone(main.timezone.utc).isoformat(timespec="seconds")
            st, _ = call_engine.start("checkin", e["name"].split()[0])
            if day % 11 == 5:  # three tries, no completed call
                tries = [dict(at=main.iso(when + timedelta(minutes=main.RETRY_MIN * i)), outcome=o)
                         for i, o in enumerate(["no_answer", "declined", "no_answer"])]
                st.update(done=True, status="missed", step="done", transcript=[], missed_note=main.missed_note(tries))
            else:
                trend = round(6 * day / max(days, 1))  # BP creeps up a little over the month
                bp = (rng.randint(128, 142) + trend, rng.randint(80, 90) + trend // 2)
                if day % 10 == 8:
                    bp = (rng.randint(162, 170), rng.randint(98, 104))
                sugar = rng.randint(105, 160) if day % 12 != 9 else rng.randint(255, 270)
                for a in answers(day, rng, bp, sugar):
                    if st["done"]:
                        break
                    st, _ = call_engine.reply(st, a)
            cur = con.execute("INSERT INTO calls (elder_id, kind, status, state, started_at, ended_at, sample) VALUES (?,?,?,?,?,?,1)",
                              (elder_id, "checkin", st["status"], json.dumps(st, ensure_ascii=False), start, end))
            made += 1
            # the family already handled concerns older than two days; the last two stay open for the demo
            if family and back > 2 and call_engine.is_concern(call_engine.summary(st)):
                by = family[day % len(family)]
                at = (when + timedelta(hours=3)).astimezone(main.timezone.utc).isoformat(timespec="seconds")
                con.execute("INSERT INTO reviews (call_id, action, by_name, at) VALUES (?,?,?,?)",
                            (cur.lastrowid, "contacted" if day % 2 else "reviewed", by, at))
        # history should not start after the first seeded call
        first = (datetime.combine(today - timedelta(days=days), time(8, 0), IST)).astimezone(main.timezone.utc).isoformat(timespec="seconds")
        con.execute("UPDATE elders SET created_at = MIN(created_at, ?) WHERE id = ?", (first, elder_id))
    return e["name"], made


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--elder", type=int, help="elder id (default: the most recently set up)")
    a = ap.parse_args()
    with main.db() as con:
        row = con.execute("SELECT id FROM elders WHERE id = ?" if a.elder else "SELECT id FROM elders ORDER BY id DESC LIMIT 1",
                          (a.elder,) if a.elder else ()).fetchone()
    if not row:
        raise SystemExit("No elder found. Set one up in the app first.")
    name, n = seed(row["id"], a.days)
    print(f"Added {n} past check-ins for {name}.")
