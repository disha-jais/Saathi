"""History: readings for the charts and the "copy summary for doctor" text.

Pure functions over the call list that main.py already builds (call_out dicts),
so they are easy to test. Days are counted in India time, whatever the server's clock says.
"""
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

import call_engine

IST = ZoneInfo("Asia/Kolkata")
COMPLETED = ("answered", "ended_early")
REACHED = COMPLETED + ("ok",)   # "I'm OK today": no readings, but Saathi heard from them


def today():
    return datetime.now(IST).date()


def local_day(iso):
    return datetime.fromisoformat(iso).astimezone(IST).date()


def utc_bounds(d1, d2):
    """[start of d1, start of the day after d2) in India time, as UTC strings like the ones in the database."""
    to_utc = lambda d: datetime.combine(d, time.min, IST).astimezone(timezone.utc).isoformat(timespec="seconds")
    return to_utc(d1), to_utc(d2 + timedelta(days=1))


def day_label(d):
    return f"{d.day} {d.strftime('%b')}"


def full_date(d):
    return f"{d.day} {d.strftime('%b %Y')}"


def points(calls):
    """Confirmed readings, oldest first, for the BP and sugar charts."""
    out = []
    for c in reversed(calls):
        if c["kind"] != "checkin" or c["status"] not in COMPLETED:
            continue
        for r in c["summary"]["readings"]:
            out.append(dict(at=c["started_at"], call_id=c["id"], **r))
    return out


def _avg(xs):
    return round(sum(xs) / len(xs))


def doctor_summary(name, created_at, calls, d1, d2, trend_items=()):
    """Plain text a family member can paste into a message to the doctor. calls: newest first, any kind."""
    calls = list(reversed(calls))
    checkins = [c for c in calls if c["kind"] == "checkin"]
    done = [c for c in checkins if c["status"] in COMPLETED]
    missed_calls = [c for c in checkins if c["status"] not in REACHED]
    ok_days = {local_day(c["started_at"]) for c in checkins if c["status"] == "ok"}
    first, last = max(d1, local_day(created_at)), min(d2, today())
    days = max((last - first).days + 1, 0)
    done_days = {local_day(c["started_at"]) for c in done}

    lines = [
        f"Saathi summary for {name}",
        f"{full_date(d1)} to {full_date(d2)}",
        "Self-reported by the patient in daily check-in calls. Not a medical record and not a medical assessment.",
        "",
        f"Check-ins completed: on {len(done_days)} of {days} day{'s' if days != 1 else ''}"
        + (f" ({len(missed_calls)} not completed: no answer or \"Not now\")" if missed_calls else ""),
    ]
    if ok_days - done_days:
        n = len(ok_days - done_days)
        lines.append(f"On {n} other day{'s' if n != 1 else ''} they tapped \"I'm OK today\" instead of a call (no readings)")
    if not done:
        lines.append("No completed check-ins in this period.")
        return "\n".join(lines + _messages(calls))

    taken = [c for c in done if c["summary"]["med"] == "taken"]
    missed = [c for c in done if c["summary"]["med"] == "missed"]
    med = f"Medicine: reported taken in {len(taken)} of {len(done)} check-ins"
    if missed:
        med += f"; missed in {len(missed)} ({', '.join(day_label(local_day(c['started_at'])) for c in missed)})"
    lines.append(med)

    L = call_engine.LIMITS
    reads = [(local_day(c["started_at"]), r) for c in done for r in c["summary"]["readings"]]
    bp = [(d, r) for d, r in reads if r["type"] == "bp"]
    sugar = [(d, r) for d, r in reads if r["type"] == "sugar"]
    lines.append("")
    if bp:
        s, dd = [r["s"] for _, r in bp], [r["d"] for _, r in bp]
        lines.append(f"Blood pressure: {len(bp)} reading{'s' if len(bp) != 1 else ''}, average {_avg(s)}/{_avg(dd)}, "
                     f"lowest {min(s)}/{min(dd)}, highest {max(s)}/{max(dd)}")
        out = [f"{day_label(d)}: {r['s']}/{r['d']}" for d, r in bp if r.get("out_of_range")]
        if out:
            lines.append(f"  Outside the set limits (above {L['sys_hi']}/{L['dia_hi']} or below {L['sys_lo']}/{L['dia_lo']}): {', '.join(out)}")
    else:
        lines.append("Blood pressure: no readings given")
    if sugar:
        v = [r["v"] for _, r in sugar]
        lines.append(f"Sugar: {len(sugar)} reading{'s' if len(sugar) != 1 else ''}, average {_avg(v)}, lowest {min(v)}, highest {max(v)}")
        out = [f"{day_label(d)}: {r['v']}" for d, r in sugar if r.get("out_of_range")]
        if out:
            lines.append(f"  Outside the set limits (above {L['sugar_hi']} or below {L['sugar_lo']}): {', '.join(out)}")
    else:
        lines.append("Sugar: no readings given")

    said = []
    for c in done:
        sy = c["summary"]["symptoms"]
        since = next((x.removeprefix("Since: ") for x in sy if x.startswith("Since: ")), None)
        for x in sy:
            if not x.startswith("Since: "):
                said.append(f"- {day_label(local_day(c['started_at']))}: \"{x}\"" + (f" (since: {since})" if since else ""))
    if said:
        lines += ["", "How they said they felt (their words):"] + said
    if trend_items:
        lines += ["", f"Patterns in the last days up to {day_label(d2)}:"] + [f"- {t['title']}: {t['detail']}" for t in trend_items]
    return "\n".join(lines + _messages(calls))


def _messages(calls):
    msgs = [f"- {day_label(local_day(c['started_at']))}: \"{c['summary']['help_msg']}\"" for c in calls if c["kind"] == "help"]
    return ["", "Messages sent to family:"] + msgs if msgs else []
