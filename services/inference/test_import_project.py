import json
from pathlib import Path
import tempfile
import unittest

from import_project import import_file, POD_SEPARATOR


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def write(self, name, data):
        path = self.root / name
        path.write_bytes(data if isinstance(data, bytes) else data.encode())
        return path

    def test_json_preserves_project_metadata_and_missing_values(self):
        path = self.write('project.json', json.dumps({'tasks': [{'id': 'A', 'name': 'Design', 'duration': 3}], 'currency': 'EUR', 'resources': [{'id': 'R'}]}))
        draft = import_file(path)
        self.assertEqual(draft['metadata']['resources'], [{'id': 'R'}])
        self.assertIsNone(draft['tasks'][0]['fields']['duration_unit'])
        self.assertIsNone(draft['tasks'][0]['fields']['start'])
        self.assertEqual(draft['status'], 'draft_requires_review')

    def test_csv_keeps_quoted_delimiters_and_text_ids(self):
        path = self.write('project.csv', '\ufeffTask ID;Task Name;Duration;Predecessors\n001;"Design; review";2 days;\n002;Build;4 days;001\n')
        draft = import_file(path)
        self.assertEqual(draft['tasks'][0]['fields']['name'], 'Design; review')
        self.assertEqual(draft['tasks'][0]['fields']['id'], '001')
        self.assertEqual(draft['tasks'][1]['fields']['predecessors'], '001')

    def test_excel_requires_sheet_selection_and_preserves_formulas(self):
        from openpyxl import Workbook
        book = Workbook()
        book.active.title = 'Tasks'
        book.active.append(['id', 'name', 'duration'])
        book.active.append(['A', 'Design', '=1+2'])
        book.create_sheet('Resources')
        path = self.root / 'project.xlsx'
        book.save(path)
        book.close()
        with self.assertRaisesRegex(ValueError, 'multiple sheets'):
            import_file(path)
        draft = import_file(path, 'Tasks')
        self.assertEqual(draft['tasks'][0]['fields']['duration'], '=1+2')
        self.assertIn('C2', draft['metadata']['formula_cells_not_evaluated'])

    def test_legacy_excel_reads_cached_values(self):
        import xlwt
        book = xlwt.Workbook()
        sheet = book.add_sheet('Tasks')
        for r, row in enumerate([['id', 'name'], ['A', 'Design']]):
            for c, value in enumerate(row):
                sheet.write(r, c, value)
        path = self.root / 'project.xls'
        book.save(str(path))
        draft = import_file(path)
        self.assertEqual(draft['tasks'][0]['fields']['id'], 'A')
        self.assertIn('cached', draft['metadata']['formula_policy'])

    def test_pod_embedded_schedule_keeps_links_calendars_and_assignments(self):
        xml = b'''<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Calendars><Calendar><UID>1</UID></Calendar></Calendars><Tasks><Task><UID>1</UID><Name>Design</Name><Duration>PT16H0M0S</Duration></Task><Task><UID>2</UID><Name>Build</Name><PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type><LinkLag>0</LinkLag></PredecessorLink></Task></Tasks><Assignments><Assignment><TaskUID>1</TaskUID><ResourceUID>5</ResourceUID></Assignment></Assignments></Project>'''
        draft = import_file(self.write('project.pod', b'\xac\xed\x00\x05fake-java-prefix' + POD_SEPARATOR + xml))
        self.assertEqual(draft['tasks'][0]['fields']['duration'], 'PT16H0M0S')
        self.assertEqual(draft['tasks'][1]['fields']['predecessors'][0]['PredecessorUID'], ['1'])
        self.assertIn('Calendars', draft['metadata'])
        self.assertIn('Assignments', draft['metadata'])

    def test_old_pod_returns_specific_error(self):
        with self.assertRaisesRegex(ValueError, 'before 1.5.5'):
            import_file(self.write('old.pod', b'\xac\xed\x00\x05'))

    def test_project_xml_export_is_a_supported_fallback(self):
        xml = '<Project xmlns="http://schemas.microsoft.com/project"><Tasks><Task><UID>1</UID><Name>Design</Name><Duration>PT8H0M0S</Duration></Task></Tasks></Project>'
        draft = import_file(self.write('project.xml', xml))
        self.assertEqual(draft['tasks'][0]['fields']['name'], 'Design')

    def test_ambiguous_columns_and_duplicate_ids_require_review(self):
        draft = import_file(self.write('project.csv', 'id,name,task name\nA,Design,Design work\nA,Build,Build work\n'))
        self.assertIsNone(draft['tasks'][0]['fields']['name'])
        self.assertTrue(any('Duplicate task ID' in issue['message'] for issue in draft['issues']))

    def test_duplicate_json_keys_and_ragged_rows_fail(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate JSON key'):
            import_file(self.write('project.json', '[{"id":"A","id":"B"}]'))
        with self.assertRaisesRegex(ValueError, 'different number'):
            import_file(self.write('project.csv', 'id,name\nA,Design,unexpected\n'))

    def test_pdf_without_text_is_flagged_for_ocr_without_invented_tasks(self):
        from pypdf import PdfWriter
        writer = PdfWriter()
        writer.add_blank_page(width=300, height=300)
        path = self.root / 'blank.pdf'
        writer.write(path)
        draft = import_file(path)
        self.assertTrue(draft['metadata']['pages'][0]['needs_ocr'])
        self.assertEqual(draft['tasks'], [])


if __name__ == '__main__':
    unittest.main()
