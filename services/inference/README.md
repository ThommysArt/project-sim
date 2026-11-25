# ASPEn local imports and specialist model evaluation

Run these commands from the monorepo root. `uv` uses Python 3.12 and the service's checked-in dependency lock.

```bash
uv run --project services/inference --locked python services/inference/import_project.py /path/to/project.csv --output /tmp/aspen-import.json
uv run --project services/inference --locked python services/inference/import_project.py /path/to/project.xlsx --sheet Tasks --output /tmp/aspen-import.json
uv run --project services/inference --locked python -m unittest discover -s services/inference -p 'test_*.py' -v
```

## Structured imports

All output is a draft requiring review. Source IDs, names, dates and values remain as supplied. No model is called and no schedule is calculated.

| Format | Current behavior |
| --- | --- |
| JSON | UTF-8 task object array, or a project object with a `tasks` array. Other project metadata is retained. Duplicate keys are rejected. |
| CSV | UTF-8, optional BOM; comma, semicolon or tab delimiters; header row required. Ambiguous field mappings require review. |
| XLSX | Choose a worksheet when there are several. Excel date cells become ISO strings. Formulas remain text and are flagged, not recalculated. |
| XLS | Legacy Excel values and dates; formulas expose cached values only. Formula freshness requires review. |
| POD | Read the embedded Microsoft Project XML in ProjectLibre 1.5.5+ files. Keep resources, assignments, calendars and raw task links. Never deserialize the Java stream. Older POD needs an XML export. |
| PDF | Native text extracted by page. Empty pages are flagged for possible OCR. No automatic task or table mapping yet. |

Recognized headers include `id`/`task_id`, `name`/`task_name`, `duration`, `duration_unit`, `start`, `finish`, `cost`, `currency`, `predecessors` and `resources`. Matching ignores case and normalizes spaces to underscores. Other fields remain in each source record. Missing IDs or names and duplicate IDs are flagged. Units, dependency expressions, resource assignments and calendar rules still require semantic validation before a case can run.

Files are currently limited to 25 MiB. An Excel header must occupy the first row of the selected table sheet. Workbook formatting and charts are not imported. Sheet discovery and column-mapping UI are not built yet. JSON nested structures remain source data; they are not automatically interpreted as a runnable simulation schema.

## Local classifier smoke check

```bash
uv run --project services/inference --locked python services/inference/benchmark_classifier.py --output /tmp/aspen-classifier-check.json
```

The first run downloads pinned model files from Hugging Face into the user's cache. Inference runs on CPU with two threads and no document upload. Dependencies and model files can be reused offline once cached.

The recorded run matched four of six simple fixture labels. It missed a resource absence and a quality defect, so it is not approved for application routing. The fixture texts are evaluation inputs, not approved scenario content. Its relative NLI scores are not calibrated confidence values. Model revision, artifact hashes, timings and failures are retained in `docs and research/classifier-smoke-check.json`.

## Image and PDF extraction

Run the local HTTP service with `pnpm dev:inference`, or start the full app with `pnpm dev`.

GLiNER2.5 Small loads on demand from its pinned Hugging Face revision. PaddleOCR PP-OCRv6 tiny detection/recognition run through RapidOCR's ONNX CPU conversion. Source page text, OCR boxes and extracted literal spans remain attached to review drafts. The native Paddle artifacts in `docs and research/ocr-model-artifacts.json` are retained for provenance; the active ONNX files are cached by RapidOCR. SLANet is downloaded but not active.

Native PDF text is preferred. Image-only pages are rasterized with `pdftoppm` and read with tiny OCR when AI extraction is selected. Aligned native text or OCR boxes may reconstruct simple table rows. Otherwise GLiNER makes conservative per-line activity proposals. Extraction is limited to the first 20 pages and 120 lines per page, with a visible limit notice. Missing values are not filled from general knowledge.

The HTTP service binds to `127.0.0.1:8765`. Vite proxies `/local-api` to it. Endpoints are `/health`, `/imports`, `/models/prepare` and `/debrief`. The app uses this loopback service; no hosted inference is called. First model setup requires downloads, after which cached models run locally.

A simple printed-text fixture recovered two activity names, durations and costs after noisy cross-line extraction was corrected. This is not evidence of general table/PDF accuracy. Manual correction is required, especially for resources, dependencies, row boundaries and numbers.
