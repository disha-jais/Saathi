"""Trend alerts: patterns over several days that one call can't show.

Plain rules over the confirmed, self-reported data. They point the family to a
next step ("mention it to the doctor"); they never diagnose.
"""
from datetime import timedelta

from history import COMPLETED, REACHED, local_day

BP_RISE = (10, 8)    # systolic, diastolic: average of the last 3 vs the 3 before
SUGAR_RISE = 30
WINDOW = 14          # days of readings looked at
WEEK = 7
WORDS = {"dard": "pain", "chakkar": "dizziness", "kamzori": "weakness", "bukhar": "fever", "ulti": "vomiting",
         "dizzy": "dizziness", "pain": "pain", "weak": "weakness",
         "दर्द": "pain", "चक्कर": "dizziness", "कमज़ोरी": "weakness", "कमजोरी": "weakness", "बुखार": "fever", "उल्टी": "vomiting"}


def _avg(xs):
    return round(sum(xs) / len(xs))


def compute(calls, end_day, label="them", missed_doses=0):
    """calls: call_out dicts (any order). end_day: the last day to look at (usually today)."""
    L = label
    since = end_day - timedelta(days=WINDOW - 1)
    week = end_day - timedelta(days=WEEK - 1)
    rows = sorted((c for c in calls if since <= local_day(c["started_at"]) <= end_day), key=lambda c: c["started_at"])
    done = [c for c in rows if c["kind"] == "checkin" and c["status"] in COMPLETED]
    reads = [r for c in done for r in c["summary"]["readings"]]
    bp = [r for r in reads if r["type"] == "bp"]
    sugar = [r for r in reads if r["type"] == "sugar"]
    doctor = "Worth mentioning to the doctor. \"Copy summary for doctor\" in History has the readings."
    out = []

    if len(bp) >= 3 and all(r.get("out_of_range") for r in bp[-3:]):
        out.append(dict(key="bp_high", title="BP outside the limits 3 times in a row",
                        detail="Last 3 readings: " + ", ".join(f"{r['s']}/{r['d']}" for r in bp[-3:]),
                        next_step=f"Ask {L} to check again. If it stays outside the limits, talk to the doctor soon."))
    elif len(bp) >= 6:
        old, new = bp[-6:-3], bp[-3:]
        so, do, sn, dn = _avg([r["s"] for r in old]), _avg([r["d"] for r in old]), _avg([r["s"] for r in new]), _avg([r["d"] for r in new])
        if sn - so >= BP_RISE[0] or dn - do >= BP_RISE[1]:
            out.append(dict(key="bp_rising", title="BP has been going up",
                            detail=f"The last 3 readings average {sn}/{dn}, up from {so}/{do} for the 3 before.",
                            next_step=doctor))

    if len(sugar) >= 3 and all(r.get("out_of_range") for r in sugar[-3:]):
        out.append(dict(key="sugar_high", title="Sugar outside the limits 3 times in a row",
                        detail="Last 3 readings: " + ", ".join(str(r["v"]) for r in sugar[-3:]),
                        next_step=f"Ask {L} to check again. If it stays outside the limits, talk to the doctor soon."))
    elif len(sugar) >= 6:
        old, new = _avg([r["v"] for r in sugar[-6:-3]]), _avg([r["v"] for r in sugar[-3:]])
        if new - old >= SUGAR_RISE:
            out.append(dict(key="sugar_rising", title="Sugar has been going up",
                            detail=f"The last 3 readings average {new}, up from {old} for the 3 before.", next_step=doctor))

    missed_med = [c for c in done if local_day(c["started_at"]) >= week and c["summary"]["med"] == "missed"]
    if len(missed_med) + missed_doses >= 3:
        bits = []
        if missed_med:
            bits.append(f"said medicine was missed in {len(missed_med)} check-in{'s' if len(missed_med) != 1 else ''}")
        if missed_doses:
            bits.append(f"{missed_doses} reminder{'s' if missed_doses != 1 else ''} not confirmed")
        out.append(dict(key="med_missed", title="Medicine missed several times this week",
                        detail="In the last 7 days: " + "; ".join(bits) + ".",
                        next_step=f"Ask {L} if something makes the medicine hard to take (running out, side effects, forgetting). A reminder at a better time may help."))

    days_with = {}
    for c in done:
        d = local_day(c["started_at"])
        if d < week:
            continue
        text = " ".join(s for s in c["summary"]["symptoms"] if not s.startswith("Since: ")).lower()
        for w, name in WORDS.items():
            if w in text:
                days_with.setdefault(name, set()).add(d)
    for name, ds in sorted(days_with.items(), key=lambda x: -len(x[1])):
        if len(ds) >= 3:
            out.append(dict(key=f"symptom_{name}", title=f"Mentioned {name} on {len(ds)} days this week",
                            detail="Days: " + ", ".join(f"{d.day} {d.strftime('%b')}" for d in sorted(ds)),
                            next_step=f"Ask {L} how it is now. If it keeps coming back, {doctor[0].lower()}{doctor[1:]}"))

    # check-ins Saathi couldn't complete, on the most recent days in a row
    by_day = {}
    for c in rows:
        if c["kind"] == "checkin":
            by_day.setdefault(local_day(c["started_at"]), []).append(c["status"])
    streak, d = 0, end_day
    while d in by_day and not any(s in REACHED for s in by_day[d]):
        streak, d = streak + 1, d - timedelta(days=1)
    if streak >= 2:
        out.append(dict(key="not_reached", title=f"No completed check-in {streak} days in a row",
                        detail="This doesn't mean something is wrong, and it doesn't mean everything is fine.",
                        next_step=f"Call {L}, and check the phone is charged and the call time still suits {L}."))
    return out


def _bp_avg(rs):
    return (_avg([r["s"] for r in rs]), _avg([r["d"] for r in rs])) if rs else None


def week_summary(calls, end_day, first_day, missed_doses=0):
    """The family's "this week" card: the last 7 days next to the 7 before. Plain counts, no judgement."""
    start = max(end_day - timedelta(days=WEEK - 1), first_day)
    prev = (end_day - timedelta(days=2 * WEEK - 1), end_day - timedelta(days=WEEK))
    days = (end_day - start).days + 1
    this = [c for c in calls if start <= local_day(c["started_at"]) <= end_day]
    last = [c for c in calls if prev[0] <= local_day(c["started_at"]) <= prev[1]]
    reached = {local_day(c["started_at"]) for c in this if c["kind"] == "checkin" and c["status"] in REACHED}
    done = lambda cs: [c for c in cs if c["kind"] == "checkin" and c["status"] in COMPLETED]
    reads = lambda cs, kind: [r for c in done(cs) for r in c["summary"]["readings"] if r["type"] == kind]

    rows = [dict(key="checkins", label="Check-ins", value=f"{len(reached)} of {days} day{'s' if days != 1 else ''}",
                 tone="ok" if len(reached) == days else "warn" if len(reached) < days / 2 else "")]

    bp_now, bp_before = _bp_avg(reads(this, "bp")), _bp_avg(reads(last, "bp"))
    if not bp_now:
        bp = dict(value="No readings", tone="")
    else:
        out = sum(1 for r in reads(this, "bp") if r.get("out_of_range"))
        trend = ""
        if bp_before:
            ds, dd = bp_now[0] - bp_before[0], bp_now[1] - bp_before[1]
            trend = " · going up" if ds >= BP_RISE[0] or dd >= BP_RISE[1] else " · going down" if ds <= -BP_RISE[0] or dd <= -BP_RISE[1] else " · steady"
        bp = dict(value=f"Average {bp_now[0]}/{bp_now[1]}{trend}" + (f" · {out} outside limits" if out else ""),
                  tone="warn" if out or "up" in trend else "ok")
    rows.append(dict(key="bp", label="Blood pressure", **bp))

    s_now, s_before = reads(this, "sugar"), reads(last, "sugar")
    if s_now:
        avg, out = _avg([r["v"] for r in s_now]), sum(1 for r in s_now if r.get("out_of_range"))
        trend = ""
        if s_before:
            diff = avg - _avg([r["v"] for r in s_before])
            trend = " · going up" if diff >= SUGAR_RISE else " · going down" if diff <= -SUGAR_RISE else " · steady"
        rows.append(dict(key="sugar", label="Sugar", value=f"Average {avg}{trend}" + (f" · {out} outside limits" if out else ""),
                         tone="warn" if out or "up" in trend else "ok"))

    said_missed = sum(1 for c in done(this) if c["summary"]["med"] == "missed")
    n = said_missed + missed_doses
    rows.append(dict(key="med", label="Medicine", value="Not missed" if not n else f"Missed {n} time{'s' if n != 1 else ''}",
                     tone="ok" if not n else "warn"))
    msgs = sum(1 for c in this if c["kind"] == "help")
    if msgs:
        rows.append(dict(key="messages", label="Messages sent", value=str(msgs), tone=""))
    return dict(start=start.isoformat(), end=end_day.isoformat(), rows=rows)


def as_text(items):
    return [f"- {t['title']}: {t['detail']}" for t in items]

