"""The doctor's report: what was reported, day by day, under plain headings.

sheets() decides what is in the report; build() writes it as an Excel file. The app's preview shows the same sheets.
Everything in it is self-reported: it lists what the elder said or tapped, and judges nothing beyond the set limits.
"""
import io
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.chart import LineChart, Reference
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

import call_engine
from history import IST, local_day

BRAND, BAND, RED, RED_TEXT = "245B55", "F4F1E8", "FDECEA", "9B1F1F"
FILL = lambda colour: PatternFill("solid", fgColor=colour)
THIN = Side(style="thin", color="D5DDD8")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
DOSE_WORDS = {"taken": "Taken", "missed": "Missed", "due": "Not confirmed yet", "snoozed": "Not confirmed yet"}
CALL_MED = {"taken": "Taken", "missed": "Missed"}
SOURCE = "Self-reported in daily check-ins. Not a medical record or assessment."
DAILY_MEDICINES = "Daily medicines"     # the call asks about medicines together, not one by one
HEAD_ROW = 4    # rows 1-3 hold the sheet's title


def _date(d):
    return d.strftime("%d %b %Y")


def _when(call):
    at = datetime.fromisoformat(call["started_at"]).astimezone(IST)
    return [_date(at), at.strftime("%a"), at.strftime("%I:%M %p").lstrip("0")]


def _split(symptoms):
    """The elder's words, and since when, as two cells."""
    said = [x for x in symptoms if not x.startswith("Since: ")]
    since = [x.removeprefix("Since: ") for x in symptoms if x.startswith("Since: ")]
    return "\n".join(said), "\n".join(since)


def _status(r):
    if not r.get("out_of_range"):
        return "In range"
    L = call_engine.LIMITS
    high = r["s"] > L["sys_hi"] or r["d"] > L["dia_hi"] if r["type"] == "bp" else r["v"] > L["sugar_hi"]
    return "High" if high else "Low"


def _sheet(name, headings, widths, rows, empty):
    """rows: (cells, red). An empty sheet says why."""
    if not rows:
        rows = [([empty] + [""] * (len(headings) - 1), False)]
    return dict(name=name, headings=headings, widths=widths, rows=[dict(cells=cells, red=red) for cells, red in rows])


def sheets(name, calls, doses, d1: date, d2: date, sample=False):
    """calls: call_out dicts, any order. doses: rows with day, label, time, status."""
    calls = sorted(calls, key=lambda c: c["started_at"])
    checkins = [c for c in calls if c["kind"] == "checkin" and c["status"] in ("answered", "ended_early")]
    days = lambda picked: len({local_day(c["started_at"]) for c in picked})
    readings = [(c, r) for c in checkins for r in c["summary"]["readings"]]

    facts = [("Name", name), ("Dates", f"{_date(d1)} to {_date(d2)}"), ("Source", SOURCE),
             ("Days with a completed check-in", days(checkins)),
             ("Days medicine reported missed", days([c for c in checkins if c["summary"]["med"] == "missed"])),
             ("Medicine reminders marked missed", sum(d["status"] == "missed" for d in doses)),
             ("Days they mentioned a problem", days([c for c in checkins if _split(c["summary"]["symptoms"])[0]])),
             ("Readings outside the set limits", sum(bool(r.get("out_of_range")) for _, r in readings))]
    if sample:
        facts.insert(0, ("SAMPLE DATA", "Includes made-up check-ins. Not for a doctor."))
    summary = _sheet("Summary", ["What", "Details"], [38, 60],
                     [([label, value], label == "SAMPLE DATA") for label, value in facts], "")

    meds = [((d["day"], d["time"]), [_date(date.fromisoformat(d["day"])), date.fromisoformat(d["day"]).strftime("%a"),
                                     d["label"], DOSE_WORDS.get(d["status"], d["status"]), d["time"]], d["status"] == "missed")
            for d in doses]
    for c in checkins:
        if (med := CALL_MED.get(c["summary"]["med"])):
            day, weekday, time = _when(c)
            meds.append(((local_day(c["started_at"]).isoformat(), "99"), [day, weekday, DAILY_MEDICINES, med, time], med == "Missed"))
    meds.sort(key=lambda m: m[0])
    medicines = _sheet("Medicines", ["Date", "Day", "Medicine", "Status", "Time"], [14, 7, 32, 20, 11],
                       [(cells, red) for _, cells, red in meds], "No medicine answers in these dates.")

    problems = []
    for c in calls:
        s = c["summary"]
        said, since = _split(s["symptoms"])
        if c["kind"] == "help":
            problems.append((_when(c) + ["Message to family", s.get("help_msg") or "", ""], True))
        elif said:
            problems.append((_when(c) + ["Check-in", said, since], True))
    problems = _sheet("Problems", ["Date", "Day", "Time", "Where", "In their words", "Since when"], [14, 7, 11, 19, 52, 20],
                      problems, "No problems mentioned in these dates.")

    vitals = []      # one row per check-in, so BP and sugar sit side by side
    for c in checkins:
        rs = c["summary"]["readings"]
        if not rs:
            continue
        bp = next((r for r in rs if r["type"] == "bp"), None)
        sugar = next((r for r in rs if r["type"] == "sugar"), None)
        flags = [f"{_status(r)} {'BP' if r['type'] == 'bp' else 'sugar'}" for r in rs if r.get("out_of_range")]
        vitals.append((_when(c) + [bp["s"] if bp else "", bp["d"] if bp else "", sugar["v"] if sugar else "",
                                   ", ".join(flags) or "In range"], bool(flags)))
    vitals = _sheet("BP and sugar", ["Date", "Day", "Time", "Systolic", "Diastolic", "Blood sugar", "Status"], [14, 7, 11, 11, 11, 13, 20],
                    vitals, "No readings in these dates.")

    log = []
    for c in calls:
        s = c["summary"]
        said, since = _split(s["symptoms"])
        bp = ", ".join(f"{r['s']}/{r['d']}" for r in s["readings"] if r["type"] == "bp")
        sugar = ", ".join(str(r["v"]) for r in s["readings"] if r["type"] == "sugar")
        if c["kind"] == "help":
            what, med = "Message to family", ""
        else:
            what = {"answered": "Check-in", "ended_early": "Check-in (ended early)", "ok": "Tapped \"I'm OK\""}.get(c["status"], "Not completed")
            med = CALL_MED.get(s["med"], "Not reported") if c["status"] in ("answered", "ended_early") else ""
        red = bool(c["concern"]) or c["kind"] == "help" or s["med"] == "missed" or any(r.get("out_of_range") for r in s["readings"])
        log.append((_when(c) + [what, med, said, since, bp, sugar, s.get("help_msg") or ""], red))
    log = _sheet("Daily log", ["Date", "Day", "Time", "Entry", "Medicine", "Problem mentioned", "Since when", "Blood pressure", "Blood sugar", "Message to family"],
                 [14, 7, 11, 22, 14, 40, 18, 16, 13, 36], log, "No check-ins in these dates.")

    return [summary, medicines, problems, vitals, log]


def _cell(ws, row, col, value):
    if isinstance(value, str):
        value = ILLEGAL_CHARACTERS_RE.sub("", value)
    cell = ws.cell(row=row, column=col, value=value)
    if isinstance(value, str):
        cell.data_type = "s"          # words the elder said are never run as a formula
    return cell


def _write(ws, sheet, subtitle, sample):
    cols = len(sheet["headings"])
    ws.sheet_view.showGridLines = False
    _cell(ws, 1, 1, f"Saathi · {sheet['name']}").font = Font(bold=True, size=18, color=BRAND)
    _cell(ws, 2, 1, subtitle).font = Font(size=11, color="5C6B66")
    if sample:
        _cell(ws, 3, 1, "SAMPLE DATA: includes made-up check-ins. Not for a doctor.").font = Font(bold=True, color=RED_TEXT)
    ws.row_dimensions[1].height = 28
    for col, (title, width) in enumerate(zip(sheet["headings"], sheet["widths"]), 1):
        cell = _cell(ws, HEAD_ROW, col, title)
        cell.font, cell.fill, cell.border = Font(bold=True, color="FFFFFF", size=12), FILL(BRAND), BOX
        cell.alignment = Alignment(vertical="center", wrap_text=True, indent=1)
        ws.column_dimensions[cell.column_letter].width = width
    ws.row_dimensions[HEAD_ROW].height = 28
    for i, row in enumerate(sheet["rows"]):
        for col, value in enumerate(row["cells"], 1):
            cell = _cell(ws, HEAD_ROW + 1 + i, col, value)
            cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="left", indent=1)
            cell.border = BOX
            cell.font = Font(color=RED_TEXT, bold=True) if row["red"] else Font(color="1F2A27")
            if row["red"] or i % 2:
                cell.fill = FILL(RED if row["red"] else BAND)
    ws.freeze_panes = f"A{HEAD_ROW + 1}"
    if sheet["name"] != "Summary":
        ws.auto_filter.ref = f"A{HEAD_ROW}:{ws.cell(row=HEAD_ROW, column=cols).column_letter}{HEAD_ROW + len(sheet['rows'])}"
    # printing: one page wide, headings repeated
    ws.print_title_rows = f"{HEAD_ROW}:{HEAD_ROW}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0


def _charts(ws, sheet):
    """Blood pressure and blood sugar lines beside the readings."""
    first, last = HEAD_ROW + 1, HEAD_ROW + len(sheet["rows"])
    anchor = 2
    for title, cols in (("Blood pressure", (4, 5)), ("Blood sugar", (6,))):
        if not any(isinstance(row["cells"][cols[0] - 1], (int, float)) for row in sheet["rows"]):
            continue
        chart = LineChart()
        chart.title, chart.width, chart.height = title, 20, 7.5
        for col in cols:
            chart.add_data(Reference(ws, min_col=col, min_row=HEAD_ROW, max_row=last), titles_from_data=True)
        chart.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
        chart.x_axis.delete = chart.y_axis.delete = False
        chart.display_blanks = "span"          # BP and sugar are on different rows
        chart.legend.position = "b"
        for series in chart.series:
            series.marker.symbol, series.smooth = "circle", False
        ws.add_chart(chart, f"I{anchor}")
        anchor += 17


def build(name, calls, doses, d1: date, d2: date, sample=False):
    """The .xlsx bytes."""
    wb = Workbook()
    wb.remove(wb.active)
    subtitle = f"{name} · {_date(d1)} to {_date(d2)} · {SOURCE}"
    for sheet in sheets(name, calls, doses, d1, d2, sample):
        ws = wb.create_sheet(sheet["name"])
        _write(ws, sheet, subtitle, sample)
        if sheet["name"] == "BP and sugar":
            _charts(ws, sheet)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
