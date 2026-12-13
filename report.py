"""The doctor's report as an Excel file: what was reported, day by day, under plain headings.

Everything in it is self-reported: it lists what the elder said or tapped, and judges nothing beyond the set limits.
"""
import io
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

from history import IST, local_day

HEAD_FILL = PatternFill("solid", fgColor="245B55")
RED_FILL = PatternFill("solid", fgColor="FDECEA")
LINE = Border(bottom=Side(style="thin", color="D9D9D9"))
DOSE_WORDS = {"taken": "Taken", "missed": "Missed", "due": "Not confirmed yet", "snoozed": "Not confirmed yet"}
CALL_MED = {"taken": "Taken", "missed": "Missed", None: "Not reported"}


def _put(ws, row, values, red=False):
    for col, value in enumerate(values, 1):
        cell = ws.cell(row=row, column=col, value=value)
        if isinstance(value, str):
            cell.data_type = "s"          # words the elder said are never run as a formula
        cell.alignment = Alignment(wrap_text=True, vertical="top")
        cell.border = LINE
        if red:
            cell.fill = RED_FILL


def _table(ws, headings, widths, rows):
    """rows: (values, red)."""
    for col, (title, width) in enumerate(zip(headings, widths), 1):
        cell = ws.cell(row=1, column=col, value=title)
        cell.font, cell.fill = Font(bold=True, color="FFFFFF"), HEAD_FILL
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        ws.column_dimensions[cell.column_letter].width = width
    ws.row_dimensions[1].height = 24
    ws.freeze_panes = "A2"
    for i, (values, red) in enumerate(rows, 2):
        _put(ws, i, values, red)


def _day(d):
    return [d.strftime("%d %b %Y"), d.strftime("%a")]


def _log_row(call):
    s = call["summary"]
    at = datetime.fromisoformat(call["started_at"]).astimezone(IST)
    said = [x for x in s["symptoms"] if not x.startswith("Since: ")]
    since = [x.removeprefix("Since: ") for x in s["symptoms"] if x.startswith("Since: ")]
    bp = [f"{r['s']}/{r['d']}" for r in s["readings"] if r["type"] == "bp"]
    sugar = [str(r["v"]) for r in s["readings"] if r["type"] == "sugar"]
    outside = [(f"BP {r['s']}/{r['d']}" if r["type"] == "bp" else f"Sugar {r['v']}") for r in s["readings"] if r.get("out_of_range")]
    if call["kind"] == "help":
        what, med = "Message to family", ""
    else:
        done = call["status"] in ("answered", "ended_early")
        what = {"answered": "Check-in", "ended_early": "Check-in (ended early)", "ok": "Tapped \"I'm OK\""}.get(call["status"], "Not completed")
        med = CALL_MED[s["med"]] if done else ""
    red = bool(call["concern"]) or call["kind"] == "help" or s["med"] == "missed" or bool(outside)
    return _day(at.date()) + [at.strftime("%I:%M %p").lstrip("0"), what, med, "\n".join(said), "\n".join(since),
                              ", ".join(bp), ", ".join(sugar), ", ".join(outside), s.get("help_msg") or ""], red


def build(name, calls, doses, d1: date, d2: date, sample=False):
    """calls: call_out dicts, any order. doses: rows with day, label, time, status. Returns the .xlsx bytes."""
    calls = sorted(calls, key=lambda c: c["started_at"])
    checkins = [c for c in calls if c["kind"] == "checkin" and c["status"] in ("answered", "ended_early")]
    days = lambda picked: len({local_day(c["started_at"]) for c in picked})

    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    ws.column_dimensions["A"].width, ws.column_dimensions["B"].width = 38, 46
    facts = [("Saathi report for", name), ("Dates", f"{d1.strftime('%d %b %Y')} to {d2.strftime('%d %b %Y')}"),
             ("Source", "Self-reported in daily check-ins. Not a medical record or assessment."),
             ("Days with a completed check-in", days(checkins)),
             ("Days medicine reported missed", days([c for c in checkins if c["summary"]["med"] == "missed"])),
             ("Medicine reminders marked missed", sum(d["status"] == "missed" for d in doses)),
             ("Days they mentioned a problem", days([c for c in checkins if any(not x.startswith("Since: ") for x in c["summary"]["symptoms"])])),
             ("Readings outside the set limits", sum(bool(r.get("out_of_range")) for c in checkins for r in c["summary"]["readings"]))]
    if sample:
        facts.insert(0, ("SAMPLE DATA", "Includes made-up check-ins. Not for a doctor."))
    for i, (label, value) in enumerate(facts, 1):
        _put(ws, i, [label, value], red=label == "SAMPLE DATA")
        ws.cell(row=i, column=1).font = Font(bold=True)
        ws.cell(row=i, column=2).alignment = Alignment(wrap_text=True, vertical="top", horizontal="left")

    _table(wb.create_sheet("Daily log"),
           ["Date", "Day", "Time", "Entry", "Medicine", "Problem they mentioned", "Since when", "Blood pressure", "Blood sugar", "Outside limits", "Message to family"],
           [13, 6, 10, 22, 14, 36, 16, 15, 13, 20, 36],
           [_log_row(c) for c in calls])

    meds = [(_day(date.fromisoformat(d["day"])) + [d["label"], d["time"], DOSE_WORDS.get(d["status"], d["status"])], d["status"] == "missed")
            for d in doses]
    _table(wb.create_sheet("Medicines"), ["Date", "Day", "Medicine", "Reminder time", "Taken or missed"], [13, 6, 28, 16, 20],
           meds or [(["", "", "No medicine reminders in these dates. Add them in Saathi to track each medicine.", "", ""], False)])

    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
