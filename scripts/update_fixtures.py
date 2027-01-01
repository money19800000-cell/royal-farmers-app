#!/usr/bin/env python3
"""从战报按正式统计规则重建赛程，区分同日多场和更正。"""
import argparse
from collections import Counter

from reconcile_stats import ROOT, load_data, write_updates
from stats_model import current_season, parse_matches, read_roster, today_code


def fixture_counts(matches):
    # 新战报经常插入表头，行号和据此生成的 id 不能用于对比。
    return Counter((m['date'], m['home'], m['away']) for m in matches)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    cutoff = today_code()
    roster, days, _ = read_roster(as_of=cutoff)
    year = current_season(days)
    matches = [m for m in parse_matches(as_of=cutoff, roster=roster) if m['dateCode'].startswith(year)]
    data = load_data()
    old = data['FIXTURES']
    previous, current = fixture_counts(old), fixture_counts(matches)
    print(f'{year} 赛季原有 {len(old)} 场，更新后 {len(matches)} 场。'
          f'新增 {(current-previous).total()} 场，移出 {(previous-current).total()} 场')
    if matches:
        m = matches[0]
        score = f"{m['homeScore']}:{m['awayScore']}" if m['scoreKnown'] else '比分待补'
        print(f"最近一场 {m['date']} | {m['home']} {score} {m['away']} · {m['comp']}")
    if args.dry_run or old == matches:
        return
    path = ROOT / 'data.jsx'
    path.write_text(write_updates(path.read_text(), data, {'FIXTURES': matches}))
    print('赛程及进球助攻明细已更新')


if __name__ == '__main__':
    main()
