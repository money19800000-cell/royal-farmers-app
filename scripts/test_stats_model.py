"""Regression cases for authoritative statistics and CSV format boundaries."""
import csv
import json
import tempfile
import unittest
from pathlib import Path
from stats_model import current_season, parse_matches, external_stats, read_roster, EXTERNAL_TWO, normalize_type
from reconcile_stats import fixture_archive, load_data, reconcile, validate, write_updates, ROOT

class StatsTests(unittest.TestCase):
    def csv_file(self, rows):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name)/'source.csv'
        with path.open('w', newline='') as out:
            csv.writer(out).writerows(rows)
        return path

    def test_missing_score_not_draw_and_repeated_date_not_header(self):
        path = self.csv_file([
            ['', '260226', '对外友谊赛（两队）', '场地', '蓝队', '', '', '', '对手', ''],
            ['', '260226', '', '', '甲', '乙', '', '', '', ''],
            ['', '260226', '', '', '甲', '甲', '', '', '', ''],
            ['', '261015', '外部友谊赛（两队）', '', '蓝队', '', '1', '0', '对手', ''],
        ])
        matches = parse_matches(path, '20261014')
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]['result'], 'U')
        self.assertIsNone(matches[0]['homeScore'])
        self.assertEqual(matches[0]['homeScorers'], ['甲', '甲'])
        self.assertEqual(matches[0]['homeAssists'], ['乙', ''])
        summary = external_stats(matches)['all']['record']
        self.assertEqual((summary['played'], summary['drawn'], summary['pending']), (0,0,1))

    def test_invalid_date_block_cannot_become_previous_match_goals(self):
        path=self.csv_file([
            ['', '250830', '对内友谊赛（三队）', '台地球场', '蓝队', '', '1', '0', '红队', ''],
            ['', '250830', '', '', '甲', '乙', '', '', '', ''],
            ['', '2508027', '对外友谊赛（两队）', '琦逸足球场', '蓝队', '', '20', '6', '对手', ''],
            ['', '2508027', '', '琦逸足球场', '甲', '乙', '', '', '', ''],
        ])
        matches=parse_matches(path,'20261014')
        self.assertEqual(len(matches),1)
        self.assertEqual(matches[0]['homeScorers'],['甲'])

    def test_external_scope_and_away_perspective(self):
        rows=[]
        for i,kind in enumerate(['对外友谊赛（两队）','外部友谊赛（三队）','内部友谊赛（两队）']):
            rows.append(['',f'260101-{i}',kind,'','对手','','1','3','蓝队',''])
        matches=parse_matches(self.csv_file(rows),'20261014')
        r=external_stats(matches)['all']['record']
        self.assertEqual((r['played'],r['won'],r['gf'],r['ga']), (1,1,3,1))
        self.assertEqual(normalize_type('对内友谊赛(三队)'), '内部友谊赛（三队）')

    def test_six_digit_date_and_two_team_alias(self):
        from reconcile_stats import match_statistics
        rows = [
            ['', '261231', '外部友谊赛（二队）', '', '红队', '', '18', '2', '钱队', ''],
            *[['', '', '', '', 'yeti', '乙', '', '', '', ''] for _ in range(18)],
            ['', '261231-2', '对外友谊赛(三队)', '', '二队', '', '1', '0', '钱队', ''],
        ]
        matches = parse_matches(self.csv_file(rows), '20270101', {'Yeti': {}})
        self.assertEqual(matches[0]['comp'], EXTERNAL_TWO)
        self.assertEqual(normalize_type('对外友谊赛(二队)'), EXTERNAL_TWO)
        self.assertEqual(matches[1]['home'], 'Royal Farmers二队')
        data = match_statistics(matches, ['2026'])
        season = data['SEASON_MATCH_STATS']['2026']
        self.assertEqual([season[k] for k in ('total', 'w', 'gf', 'ga')], [1, 1, 18, 2])
        external = data['EXTERNAL_MATCH_STATS']['all']
        self.assertEqual(external['matches'][0]['date'], '2026.12.31')
        self.assertEqual(external['scorers'], [{'name': 'Yeti', 'goals': 18}])
        self.assertEqual(external['assists'], [{'name': '乙', 'assists': 18}])

    def test_roster_date_columns_include_empty_days_exclude_future(self):
        path=self.csv_file([
            ['名字','出场','进球','助攻','团队总成绩','2026出场','2026进球','2026助攻','2026团队分','20261001','20261002','20261015'],
            ['甲','2','1','0','4','2','1','0','2','3','','1'],
        ])
        players,dates,_=read_roster(path,'20261014')
        self.assertEqual([d for d,_ in dates], ['20261001','20261002'])
        self.assertEqual(players['甲']['attendance'], {'20261001':'3'})
        self.assertEqual(players['甲']['careerRating'], 3)
        self.assertEqual(players['甲']['apps'], 1)
        self.assertEqual(players['甲']['seasons'][0]['rating'], 3)

    def test_scorer_columns_never_shift_for_venue_text(self):
        path=self.csv_file([
            ['', '260514', '外部友谊赛（两队）', '球场', '蓝队', '', '2', '0', '对手', ''],
            ['', '', '', '潘磊', '姜珂', '', '', '', '', ''],
            ['', '', '', '姜珂', '潘磊', '', '', '', '', ''],
        ])
        m=parse_matches(path,'20261017')[0]
        self.assertEqual(m['homeScorers'],['姜珂','潘磊'])
        self.assertEqual(m['homeAssists'],['',''])

    def test_named_internal_team_and_combined_header_goal(self):
        path=self.csv_file([
            ['', '251122', '内部友谊赛（三队）', '', '张伟的红队', '', '1', '1', '白队', ''],
            ['', '', '', '', '潘磊', '夏泉', '', '', '姜珂', '刘洋'],
            ['', '210803', '', '', '杨勇', '马继海', '2', '0', '', ''],
            ['', '', '', '', '姜珂', '李成杰', '', '', '', ''],
        ])
        internal,combined=parse_matches(path,'20261017')
        self.assertTrue(internal['homeRf'] and internal['awayRf'])
        self.assertTrue(combined['homeRf'])
        self.assertEqual(combined['homeScorers'],['杨勇','姜珂'])
        self.assertEqual(combined['homeAssists'],['马继海','李成杰'])

    def test_repeated_detail_date_uses_matching_explicit_match_id(self):
        path=self.csv_file([
            ['342','241207','外部友谊赛（两队）','','白队','','1','0','对手',''],
            ['342','241211','外部友谊赛（两队）','','潘磊','姜珂','','','',''],
            ['343','241211','外部友谊赛（两队）','','潘磊','姜珂','','','',''],
        ])
        m=parse_matches(path,'20261017')[0]
        self.assertEqual(m['dateCode'],'20241207')
        self.assertEqual(m['homeScorers'],['潘磊'])
        self.assertTrue(any('按比赛ID' in issue for issue in m['issues']))

    def test_new_season_starts_on_first_valid_roster_day(self):
        path = self.csv_file([
            ['名字', '2026出场', '20270105', '20270100', '20261231', '20270229'],
            ['甲', '1', '3', '1', '1', '3'],
        ])
        _, dates, _ = read_roster(path, '20270101')
        self.assertEqual(current_season(dates), '2026')
        players, dates, years = read_roster(path, '20270105')
        self.assertEqual(current_season(dates), '2027')
        self.assertEqual(years, ['2026', '2027'])
        self.assertEqual(players['甲']['seasons'][-1]['apps'], 1)
        self.assertEqual(players['甲']['seasons'][-1]['rating'], 3)
        self.assertEqual(read_roster(path, '20270301')[1], dates)
        with self.assertRaisesRegex(ValueError, '没有.*有效比赛日期'):
            current_season(read_roster(path, '20260101')[1])

    def test_new_year_keeps_season_but_advances_calendar(self):
        from unittest.mock import patch
        # 冻结本次快照，模拟跨年而没有新增比赛，避免按固定日期截断实时战报。
        snapshot = load_data()
        cutoff = snapshot['STATS_META']['asOf']
        roster, dates, years = read_roster(as_of=cutoff)
        matches = parse_matches(as_of=cutoff, roster=roster)
        season = dates[-1][0][:4]
        january = f'{int(season) + 1}0101'
        with patch('reconcile_stats.read_roster', return_value=(roster, dates, years)), \
             patch('reconcile_stats.parse_matches', return_value=matches):
            data, _ = reconcile(load_data(), january)
        self.assertEqual(data['STATS_META']['asOf'], january)
        self.assertEqual(data['MONTHLY_PERIOD'], f'{january[:4]}年1月')
        self.assertEqual(data['STATS_META']['currentSeason'], season)
        self.assertEqual(data['SEASONS'][1], season)
        self.assertEqual(len(data['ROSTER_LOG_2026']), sum(day.startswith(season) for day, _ in dates))
        for key in ('GOALS26', 'ASSISTS26', 'APPS26', 'FIXTURES'):
            self.assertEqual(data[key], snapshot[key], key)

    def test_adding_season_preserves_next_data_block(self):
        source = 'const SEASONS = ["总榜","2026"];\nconst FIXTURES = [\n];'
        updated = write_updates(source, {}, {'SEASONS': ['总榜', '2027', '2026']})
        self.assertIn('"2027","2026"', updated)
        self.assertTrue(updated.endswith('const FIXTURES = [\n];'))

    def test_fixture_archive_contains_every_dated_match_once(self):
        archive = json.loads((ROOT/'fixture-archive.json').read_text(encoding='utf-8'))
        matches = parse_matches(as_of=load_data()['STATS_META']['asOf'])
        self.assertEqual(archive, fixture_archive(matches))
        self.assertEqual(len({row['id'] for row in archive}), len(matches))
        self.assertEqual([row['date'] for row in archive], sorted((m['date'] for m in matches), reverse=True))
        self.assertTrue(all(row['date'].replace('.', '') == m['dateCode'] for row, m in zip(archive, matches)))

    def test_full_snapshot_consistency_and_idempotence(self):
        import copy
        old=load_data()
        data,matches=reconcile(copy.deepcopy(old))
        validate(data)
        second,_=reconcile(copy.deepcopy(data))
        self.assertEqual(data,second)
        self.assertEqual(write_updates((ROOT/'data.jsx').read_text(),old,data),(ROOT/'data.jsx').read_text())
        self.assertTrue(all(p['scorer'] != p['ast'] for rows in data['GOLDEN_PAIRS'].values() for p in rows))
        meta = data['STATS_META']
        year = meta['lastMatchDay'][:4]
        self.assertEqual(meta['currentSeason'], year)
        self.assertEqual(len(data['ROSTER_LOG_2026']), meta['seasonMatchDays'][year])
        self.assertEqual(data['FIXTURES'], [m for m in matches if m['dateCode'].startswith(year)])
        for n in ['童超','吴能']:
            p=next(p for p in [*data['PLAYERS'],*data['PLAYER_LOOKUP'].values()] if p['name']==n)
            self.assertTrue(not p['photo'] or n in p['photo'])

if __name__=='__main__': unittest.main()
