#!/usr/bin/env python3
"""按正式统计规则同时更新对外两队赛明细和赛季战绩。"""
import argparse

from reconcile_stats import ROOT, load_data, match_statistics, write_updates
from stats_model import parse_matches, read_roster, today_code


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    cutoff = today_code()
    roster, days, _ = read_roster(as_of=cutoff)
    matches = parse_matches(as_of=cutoff, roster=roster)
    stats = match_statistics(matches, sorted({d[:4] for d, _ in days}))
    for year, r in stats['SEASON_MATCH_STATS'].items():
        print(f"{year} 对外两队赛 {r['total']}场 {r['w']}胜{r['d']}平{r['l']}负 "
              f"进{r['gf']}失{r['ga']}，另有{r['pending']}场比分待补")
    if not args.dry_run:
        path = ROOT / 'data.jsx'
        path.write_text(write_updates(path.read_text(), load_data(), stats))


if __name__ == '__main__':
    main()
