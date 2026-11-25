"""Conservative table reconstruction from native layout text or OCR boxes."""
import re
from statistics import median
from import_project import FIELDS, key


def canonical_header(text):
    text = re.sub(r"[():]", "", text).strip()
    for name, aliases in FIELDS.items():
        if key(text) in aliases:
            return name
    return None


def records_from_grid(rows, source):
    for header_index, cells in enumerate(rows):
        mapping = [canonical_header(str(cell)) for cell in cells]
        known = [name for name in mapping if name]
        if "name" not in known or len(known) < 3 or len(known) != len(set(known)):
            continue
        records = []
        for index, row in enumerate(rows[header_index + 1:], header_index + 2):
            if len(row) != len(mapping):
                continue
            fields = {name: value for name, value in zip(mapping, row) if name}
            if not str(fields.get("name", "")).strip():
                continue
            records.append({"source": {**source, "row": index, "method": "table_geometry"}, "raw": {str(k): v for k, v in zip(cells, row)}, "fields": fields})
        if records:
            return records
    return []


def native_text_table(text, source):
    rows = [re.split(r"\t+| {2,}", line.strip()) for line in text.splitlines() if line.strip()]
    return records_from_grid(rows, source)


def ocr_table(lines, source):
    if not lines:
        return []
    heights = [max(p[1] for p in line["box"]) - min(p[1] for p in line["box"]) for line in lines]
    tolerance = max(5, median(heights) * 0.55)
    ordered = sorted(lines, key=lambda line: sum(p[1] for p in line["box"]) / 4)
    groups = []
    for line in ordered:
        y = sum(p[1] for p in line["box"]) / 4
        if not groups or abs(groups[-1][0] - y) > tolerance:
            groups.append((y, [line]))
        else:
            groups[-1][1].append(line)
    rows = [[line["text"] for line in sorted(group, key=lambda line: min(p[0] for p in line["box"]))] for _, group in groups]
    return records_from_grid(rows, source)
