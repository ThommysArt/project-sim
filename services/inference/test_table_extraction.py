import unittest
from table_extraction import native_text_table, ocr_table


class TableTests(unittest.TestCase):
    def test_native_text_columns_keep_ids_and_missing_values(self):
        text = 'ID  Task Name  Duration  Cost\n001  Design circuit  3 days  900\n002  Assemble unit  2 days  600'
        rows = native_text_table(text, {'page': 2})
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]['fields']['id'], '001')
        self.assertEqual(rows[1]['fields']['name'], 'Assemble unit')
        self.assertEqual(rows[1]['source']['page'], 2)

    def test_prose_does_not_become_a_table(self):
        self.assertEqual(native_text_table('Projects are difficult.\nWe need a realistic simulation.', {'page': 1}), [])

    def test_ocr_boxes_group_rows_without_filling_missing_cells(self):
        def cell(text, x, y):
            return {'text': text, 'score': 0.9, 'box': [[x,y],[x+70,y],[x+70,y+20],[x,y+20]]}
        lines = [cell('ID',0,0),cell('Name',100,0),cell('Duration',300,0),cell('A',0,50),cell('Design',100,50),cell('2 days',300,50)]
        rows = ocr_table(lines, {'page': 1})
        self.assertEqual(rows[0]['fields'], {'id':'A','name':'Design','duration':'2 days'})
        self.assertNotIn('cost', rows[0]['fields'])


if __name__ == '__main__':
    unittest.main()
