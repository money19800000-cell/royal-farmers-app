#!/usr/bin/env python3
"""Synchronize the current season per-match attendance log used by Ranking Race.

The season leaderboard gives authoritative totals, but the race chart needs the
date-level matrix in 花名册 to plot a truthful cumulative trajectory. Keeping
this generated prevents the chart from flatlining when only the leaderboard is
updated.
"""

from stats_model import current_season, read_roster, display_date
import json
import os
import re
import sys

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JSX = os.path.join(PROJECT_DIR, "data.jsx")
DRY_RUN = "--dry-run" in sys.argv


def read_attendance_log():
    roster, dates, _ = read_roster()
    year = current_season(dates)
    return [{'date': display_date(day),
             'attendees': [name for name, p in roster.items() if day in p['attendance']]}
            for day, _ in dates if day.startswith(year)]


def render_log(log):
    lines = ["const ROSTER_LOG_2026 = ["]
    for entry in log:
        names = json.dumps(entry["attendees"], ensure_ascii=False, separators=(",", ":"))
        lines.append(f'  {{date:"{entry["date"]}",attendees:{names}}},')
    lines.append("];")
    return "\n".join(lines)


log = read_attendance_log()
if not log:
    raise ValueError("未找到当前赛季逐场出勤列")

with open(DATA_JSX, encoding="utf-8") as file:
    source = file.read()

replacement = render_log(log)
pattern = r"const ROSTER_LOG_2026 = \[.*?\n\];(?=\n\nconst MATCH_DATA)"
updated_source, replacements = re.subn(pattern, replacement, source, count=1, flags=re.DOTALL)
if replacements != 1:
    raise ValueError("未找到唯一的 ROSTER_LOG_2026 数据块")

if not DRY_RUN and updated_source != source:
    with open(DATA_JSX, "w", encoding="utf-8") as file:
        file.write(updated_source)

print(
    f"✅ ROSTER_LOG_2026 updated: {len(log)} 场，"
    f"{log[0]['date']} → {log[-1]['date']}，"
    f"最新场出勤 {len(log[-1]['attendees'])} 人"
)
if DRY_RUN:
    print("[dry-run] 未写入 data.jsx")
