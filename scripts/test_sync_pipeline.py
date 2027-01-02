"""Production failure checks for CSV snapshots and rule/data release pairing."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from release_manifest import release_files, digest, verify_local, copy_release, BASE_FILES
from export_numbers_csv import export_tables, EXPORT_TABLES, OPTIONAL_TABLES


class SyncPipelineTests(unittest.TestCase):
    def test_required_export_failure_keeps_previous_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/EXPORT_TABLES[0][2]
            target.write_text('previous snapshot')
            def export(doc,sheet,table,path):
                if path.endswith(EXPORT_TABLES[1][2]):return False
                Path(path).write_text('new snapshot')
                return True
            with patch('export_numbers_csv.export_table',side_effect=export):
                with self.assertRaisesRegex(RuntimeError,'必要数据表'):
                    export_tables(None,folder)
            self.assertEqual(target.read_text(),'previous snapshot')

    def test_only_obsolete_optional_table_can_be_missing(self):
        with tempfile.TemporaryDirectory() as folder:
            def export(doc,sheet,table,path):
                if Path(path).name in OPTIONAL_TABLES:return False
                Path(path).write_text('名字,号码\n甲,8\n' if sheet == '花名册' else 'fresh')
                return True
            with patch('export_numbers_csv.export_table',side_effect=export):
                export_tables(None,folder)
            self.assertTrue((Path(folder)/'每场战报+总数据-具体战况.csv').exists())

    def test_ambiguous_player_keeps_previous_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / '花名册-球队花名册.csv'
            target.write_text('previous snapshot')
            def export(doc, sheet, table, path):
                Path(path).write_text('名字,号码\n甲,8\n甲,9\n' if sheet == '花名册' else 'fresh')
                return True
            with patch('export_numbers_csv.export_table', side_effect=export):
                with self.assertRaisesRegex(ValueError, 'RF-.*甲.*第 2 行.*第 3 行'):
                    export_tables(None, folder)
            self.assertEqual(target.read_text(), 'previous snapshot')
            self.assertFalse((Path(folder) / '每场战报+总数据-具体战况.csv').exists())

    def test_release_rejects_rule_change_after_build(self):
        with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryDirectory() as dest:
            root=Path(folder);(root/'scripts').mkdir()
            for name in BASE_FILES:
                (root/name).parent.mkdir(parents=True,exist_ok=True)
                (root/name).write_text('artifact')
            (root/'scripts/build.sh').write_text('python3 scripts/reconcile_stats.py')
            (root/'scripts/reconcile_stats.py').write_text('import check_milestones')
            calculator=root/'scripts/check_milestones.py';calculator.write_text('RULE = 1')
            (root/'scripts/daily_update.sh').write_text('bash scripts/build.sh')
            (root/'sync-status.json').write_text(json.dumps({'files':{p:digest(root/p) for p in release_files(root)}}))
            stale = Path(dest)/'ib-fund-data.js'
            stale.write_text('retired')
            copy_release(Path(dest),root)
            self.assertFalse(stale.exists())
            self.assertTrue((Path(dest)/'scripts/check_milestones.py').exists())
            calculator.write_text('RULE = 2')
            with self.assertRaisesRegex(ValueError,'混合版本'):
                copy_release(Path(dest),root)

    def test_football_release_excludes_finance_and_local_llm(self):
        files = release_files()
        for name in ('ib-fund-data.js', 'scripts/gen_ib_fund_data.py', 'scripts/qwen_daily_summary.py'):
            self.assertNotIn(name, files)
        updater = Path(__file__).with_name('daily_update.sh').read_text()
        for command in ('gen_ib_fund_data.py', 'qwen_daily_summary.py', 'localhost:8001', 'generate_daily_report.py'):
            self.assertNotIn(command, updater)

    def test_daily_facts_use_published_season_and_attendance(self):
        from release_manifest import report_facts
        from reconcile_stats import load_data
        data = load_data()
        facts = report_facts(data)
        self.assertEqual(facts['赛季'], data['STATS_META']['currentSeason'])
        self.assertEqual(facts['赛季射手前三'], [{'name': p['name'], 'goals': p['goals']} for p in data['GOALS26'][:3]])
        self.assertEqual(len(facts['最近五场']), min(len(data['FIXTURES']), 5))
        for row, match in zip(facts['最近五场'], data['FIXTURES']):
            self.assertEqual(row['date'], match['date'])
            self.assertEqual(row['homeScore'], match['homeScore'])

    def test_real_manifest_includes_updater_rules_and_all_tests(self):
        files=release_files()
        self.assertIn('fixture-archive.json', files)
        for name in ['daily_update.sh','export_numbers_csv.py','stats_model.py','check_milestones.py',
                     'reconcile_stats.py','test_milestones.py','test_sync_pipeline.py','roster_columns.py']:
            self.assertIn('scripts/'+name,files)

    def test_release_detects_stale_public_components_even_when_manifest_matches(self):
        import hashlib
        from release_manifest import verify_remote
        scripts = ['data.min.js', 'components.min.js', 'app.min.js']
        html = ''.join(f'<script src="{name}?v=123"></script>' for name in scripts).encode()
        files = {'index.html': html, 'fixture-archive.json': b'[]', **dict.fromkeys(scripts, b'updated')}
        manifest = {'files': {name:hashlib.sha256(content).hexdigest() for name,content in files.items()}}
        def fetch(args):
            url = args[-1]
            path = url.split('/')[-1].split('?')[0]
            if path == 'sync-status.json':
                return json.dumps(manifest).encode()
            if url.endswith('/components.min.js?v=123'):
                return b'old'
            return files[path or 'index.html']
        with patch('release_manifest.verify_local',return_value=manifest), patch('subprocess.check_output',side_effect=fetch):
            with self.assertRaisesRegex(ValueError,'components.min.js'):
                verify_remote('https://example.test')
