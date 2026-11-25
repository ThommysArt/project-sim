"""Import structured project files into review drafts without model inference."""

import argparse
import csv
from datetime import date, datetime
import hashlib
import io
import json
import math
from pathlib import Path
import re
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile

from defusedxml import ElementTree
from defusedxml.common import DefusedXmlException

POD_SEPARATOR = b"@@@@@@@@@@ProjectLibreSeparator_MSXML@@@@@@@@@@"
MAX_BYTES = 25 * 1024 * 1024
FIELDS = {
    "id": {"id", "task_id", "uid"},
    "name": {"name", "task", "task_name", "activity", "activity_name"},
    "duration": {"duration"},
    "duration_unit": {"duration_unit", "duration_units"},
    "start": {"start", "start_date"},
    "finish": {"finish", "finish_date", "end_date"},
    "cost": {"cost", "planned_cost"},
    "currency": {"currency"},
    "predecessors": {"predecessors", "dependencies"},
    "resources": {"resources", "resource", "resource_names"},
}


def serializable(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("Non-finite numeric values are not supported")
    return value


def key(value):
    return re.sub(r"[\s-]+", "_", str(value).strip().lower())


def rows_to_records(rows, label):
    rows = iter(rows)
    header = next(rows, None)
    if header is None:
        return []
    headers = [str(v).strip() if v is not None else "" for v in header]
    if any(not h for h in headers) or len(set(map(key, headers))) != len(headers):
        raise ValueError(f"{label}: headers must be nonempty and unique")
    output = []
    for number, row in enumerate(rows, 2):
        if all(v is None or v == "" for v in row):
            continue
        if len(row) != len(headers):
            raise ValueError(f"{label}: row {number} has a different number of cells than its header")
        output.append({"source": {"table": label, "row": number}, "raw": dict(zip(headers, map(serializable, row)))})
    return output


def xml_value(element):
    if not list(element):
        return element.text
    output = {}
    for child in element:
        name = child.tag.rsplit("}", 1)[-1]
        output.setdefault(name, []).append(xml_value(child))
    # Repeated tags stay arrays, including links, work weeks and exceptions.
    return output


def read_pod(data):
    if POD_SEPARATOR not in data:
        raise ValueError("POD has no embedded MSPDI XML. ProjectLibre files before 1.5.5 are unsupported; export Microsoft Project XML from ProjectLibre.")
    payload = data.split(POD_SEPARATOR, 1)[1].lstrip()
    # Read the embedded schedule only. Never deserialize the Java object stream.
    root = ElementTree.fromstring(payload)
    ns = {"m": "http://schemas.microsoft.com/project"}
    if root.tag != "{http://schemas.microsoft.com/project}Project":
        raise ValueError("POD embedded XML is not a Microsoft Project schedule")
    tasks = []
    for task in root.findall("m:Tasks/m:Task", ns):
        raw = xml_value(task)
        fields = {name: task.findtext("m:" + tag, namespaces=ns) for name, tag in {
            "id": "UID", "name": "Name", "duration": "Duration", "start": "Start", "finish": "Finish", "cost": "Cost", "summary": "Summary", "calendar_id": "CalendarUID",
        }.items()}
        fields["predecessors"] = [xml_value(link) for link in task.findall("m:PredecessorLink", ns)]
        tasks.append({"source": {"xml_path": f"Tasks/Task[UID={fields['id']}]"}, "raw": raw, "fields": fields})
    metadata = {child.tag.rsplit("}", 1)[-1]: xml_value(child) for child in root if child.tag.rsplit("}", 1)[-1] != "Tasks"}
    return tasks, metadata


def read_excel(path, sheet):
    if path.suffix.lower() == ".xls":
        import xlrd
        book = xlrd.open_workbook(path, on_demand=True)
        try:
            names = book.sheet_names()
            if sheet is None and len(names) != 1:
                raise ValueError("Workbook has multiple sheets; select one with --sheet. Available: " + ", ".join(names))
            selected = sheet if sheet is not None else names[0]
            tab = book.sheet_by_name(selected)
            rows = []
            for row in tab.get_rows():
                rows.append([xlrd.xldate_as_datetime(c.value, book.datemode) if c.ctype == xlrd.XL_CELL_DATE else c.value for c in row])
            return rows_to_records(rows, selected), {"sheet_names": names, "selected_sheet": selected, "formula_policy": "XLS exposes cached values only; formulas are not recalculated. Review cached formula results."}
        finally:
            book.release_resources()
    from openpyxl import load_workbook
    book = load_workbook(path, read_only=True, data_only=False)
    try:
        if sheet is None and len(book.sheetnames) != 1:
            raise ValueError("Workbook has multiple sheets; select one with --sheet. Available: " + ", ".join(book.sheetnames))
        selected = sheet if sheet is not None else book.sheetnames[0]
        tab = book[selected]
        rows = []
        formulas = []
        for row in tab.iter_rows():
            rows.append([c.value for c in row])
            formulas.extend(c.coordinate for c in row if c.data_type == "f")
        return rows_to_records(rows, selected), {"sheet_names": book.sheetnames, "selected_sheet": selected, "formula_cells_not_evaluated": formulas}
    finally:
        book.close()


def import_file(path: Path, sheet=None):
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("Structured import currently limits files to 25 MiB")
    data = path.read_bytes()
    suffix = path.suffix.lower()
    metadata = {}
    if suffix == ".json":
        def unique_object(pairs):
            result = {}
            for name, value in pairs:
                if name in result:
                    raise ValueError(f"Duplicate JSON key: {name}")
                result[name] = value
            return result
        document = json.loads(data.decode("utf-8-sig"), object_pairs_hook=unique_object, parse_constant=lambda value: (_ for _ in ()).throw(ValueError(f"Invalid JSON number: {value}")))
        rows = document.get("tasks") if isinstance(document, dict) else document
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            raise ValueError("JSON must be an array of task objects or an object containing a tasks array")
        records = [{"source": {"json_pointer": ("/tasks/" if isinstance(document, dict) else "/") + str(i)}, "raw": row} for i, row in enumerate(rows)]
        metadata = {k: v for k, v in document.items() if k != "tasks"} if isinstance(document, dict) else {}
    elif suffix == ".csv":
        text = data.decode("utf-8-sig")
        try:
            dialect = csv.Sniffer().sniff(text[:8192], delimiters=",;\t")
        except csv.Error:
            dialect = csv.excel
        records = rows_to_records(csv.reader(io.StringIO(text, newline=""), dialect, strict=True), path.name)
    elif suffix in {".xlsx", ".xls"}:
        records, metadata = read_excel(path, sheet)
    elif suffix == ".pod":
        records, metadata = read_pod(data)
    elif suffix == ".xml":
        records, metadata = read_pod(POD_SEPARATOR + data)
    elif suffix == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs are not supported in this first importer")
        pages = []
        for number, page in enumerate(reader.pages, 1):
            text = page.extract_text(extraction_mode="layout") or ""
            pages.append({"page": number, "text": text, "needs_ocr": not bool(text.strip())})
        records = []
        metadata = {"pages": pages, "extraction": "native_pdf_text_only", "requires_field_mapping": True}
    else:
        raise ValueError("Supported inputs: .json, .csv, .xlsx, .xls, .pod, .xml, .pdf")
    issues = []
    ids = set()
    for record in records:
        if "fields" not in record:
            normalized = {}
            for name, aliases in FIELDS.items():
                matches = [(k, v) for k, v in record["raw"].items() if key(k) in aliases]
                if len(matches) > 1:
                    issues.append({"source": record["source"], "field": name, "message": "Multiple columns map to this field; choose a mapping."})
                normalized[name] = matches[0][1] if len(matches) == 1 else None
            record["fields"] = normalized
        for required in ("id", "name"):
            value = record["fields"].get(required)
            if value is None or str(value).strip() == "":
                issues.append({"source": record["source"], "field": required, "message": "Missing value; review required."})
        identifier = record["fields"].get("id")
        if identifier is not None:
            identifier = str(identifier)
            if identifier in ids:
                issues.append({"source": record["source"], "field": "id", "message": "Duplicate task ID; review required."})
            ids.add(identifier)
    if metadata.get("formula_cells_not_evaluated"):
        issues.append({"field": "formulas", "message": "Excel formulas were preserved as text, not calculated.", "cells": metadata["formula_cells_not_evaluated"]})
    if suffix == ".pdf":
        issues.append({"field": "tasks", "message": "Native PDF text extracted by page only. Task and table mapping requires review; OCR has not run."})
    return {"schema_version": "0.1", "status": "draft_requires_review", "source": {"filename": path.name, "sha256": hashlib.sha256(data).hexdigest(), "format": suffix[1:]}, "tasks": records, "metadata": metadata, "issues": issues, "notes": ["Source values are preserved. No dates, currencies, durations, missing IDs or dependencies were invented.", "Durations and predecessor expressions are not yet interpreted or scheduled. Calendars, lags and units require semantic validation before simulation."]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--sheet")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        result = import_file(args.file, args.sheet)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n")
    except (ValueError, OSError, KeyError, ParseError, BadZipFile, DefusedXmlException) as error:
        parser.exit(2, f"Import failed: {error}\n")
    print(f"Imported {len(result['tasks'])} task rows as a review draft; {len(result['issues'])} issues. Saved {args.output}")


if __name__ == "__main__":
    main()
