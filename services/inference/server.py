"""Loopback-only HTTP service for structured imports and small specialist models."""

import hashlib
import json
from pathlib import Path
import tempfile
from typing import Annotated

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from import_project import import_file, MAX_BYTES
from local_models import model_status, get_model, extract_activities, read_image, classify_risk
from table_extraction import ocr_table, native_text_table

app = FastAPI(title="ASPEn local project imports", docs_url="/docs")


@app.get("/health")
def health():
    return {"status": "ready", "inference": "local_cpu", **model_status()}


@app.post("/models/prepare")
def prepare_models():
    try:
        get_model()
        return {"message": "GLiNER2.5 Small is ready for local CPU extraction.", **model_status()}
    except Exception as error:
        raise HTTPException(503, detail=f"Local extraction model could not load: {error}") from error


def process_file(data, suffix, name, sheet, use_ai):
    with tempfile.TemporaryDirectory(prefix="aspen-import-") as directory:
        path = Path(directory) / ("upload" + suffix)
        path.write_bytes(data)
        if suffix in {".png", ".jpg", ".jpeg", ".webp"}:
            ocr = read_image(path)
            draft = {"schema_version": "0.1", "status": "draft_requires_review", "source": {"filename": name, "sha256": hashlib.sha256(data).hexdigest(), "format": suffix[1:]}, "tasks": ocr_table(ocr["lines"], {"page": 1}), "metadata": {"ocr_lines": ocr["lines"], "pages": [{"page": 1, "text": ocr["text"]}], "ocr_model": ocr["model"]}, "issues": [{"field": "ocr", "message": "Best-effort OCR. Inspect row grouping, dates and digits. No value is approved automatically."}], "notes": []}
        else:
            draft = import_file(path, sheet)
            draft["source"]["filename"] = name
        if use_ai and suffix in {".pdf", ".png", ".jpg", ".jpeg", ".webp"}:
            pages = draft["metadata"].get("pages", [])
            if suffix == ".pdf" and any(p.get("needs_ocr") for p in pages):
                import subprocess
                for page in pages:
                    if not page.get("needs_ocr"):
                        continue
                    target = Path(directory) / f"page-{page['page']}"
                    try:
                        subprocess.run(["pdftoppm", "-f", str(page["page"]), "-l", str(page["page"]), "-scale-to", "1800", "-png", "-singlefile", str(path), str(target)], check=True, timeout=40, capture_output=True)
                        ocr = read_image(target.with_suffix(".png"))
                        page["text"] = ocr["text"]
                        page["ocr_lines"] = ocr["lines"]
                        page["needs_ocr"] = False
                    except (OSError, subprocess.SubprocessError) as error:
                        draft["issues"].append({"field": "page", "message": f"Page {page['page']} could not be rasterized for OCR: {error}"})
            for page in pages[:20]:
                if page.get("text", "").strip() and not (suffix != ".pdf" and draft["tasks"]):
                    rows = ocr_table(page["ocr_lines"], {"page": page["page"]}) if page.get("ocr_lines") else native_text_table(page["text"], {"page": page["page"]})
                    draft["tasks"].extend(rows or extract_activities(page["text"], {"page": page["page"]}))
            draft["metadata"]["ai_extraction"] = {"model": model_status()["extraction_model"], "review_required": True}
            draft["issues"].append({"field": "ai", "message": "AI activity proposals require review. Missing IDs, durations, costs and relationships remain unresolved."})
            if len(pages) > 20 or any(len(p.get("text", "").splitlines()) > 120 for p in pages[:20]):
                draft["issues"].append({"field": "limits", "message": "AI extraction is limited to the first 20 pages and first 120 text lines per page. All native source text remains available for review."})
        return draft


@app.post("/imports")
async def imports(file: Annotated[UploadFile, File()], sheet: Annotated[str | None, Form()] = None, use_ai: Annotated[bool, Form()] = False):
    name = Path(file.filename or "project").name
    suffix = Path(name).suffix.lower()
    if suffix not in {".json", ".csv", ".xlsx", ".xls", ".pod", ".xml", ".pdf", ".png", ".jpg", ".jpeg", ".webp"}:
        raise HTTPException(415, detail="Choose JSON, CSV, Excel, ProjectLibre POD, PDF or a PNG/JPEG/WebP image.")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, detail="Files are limited to 25 MiB.")
    try:
        return await run_in_threadpool(process_file, data, suffix, name, sheet or None, use_ai)
    except Exception as error:
        raise HTTPException(422, detail=f"Import needs attention: {error}") from error


class DebriefRequest(BaseModel):
    summary: dict
    log: list[dict] = Field(max_length=5000)
    projectTitle: str = Field(max_length=240)


@app.post("/debrief")
def debrief(body: DebriefRequest):
    # Narrative uses recorded facts; the specialist only classifies event text.
    summary = body.summary
    lines = [body.projectTitle, f"Forecast completion: {summary.get('forecastDays')} working days. Baseline: {summary.get('baselineDays')} days.", f"Schedule slippage: {summary.get('slippage')} working days. Escaped defects recorded: {summary.get('escapedDefects')}."]
    events = [entry for entry in body.log if entry.get("type") in {"event", "decision", "risk"}]
    classifications = []
    for event in events:
        lines.append(f"Day {event.get('day')}: {event.get('message')}")
        if event.get("type") == "event":
            try:
                category = classify_risk(event.get("message", ""))
                classifications.append(category)
            except Exception as error:
                lines.append(f"Local classification unavailable: {error}")
    for bottleneck in summary.get("bottlenecks", []):
        lines.append(f"Resource contention: {bottleneck['task']} waited {bottleneck['days']} working days.")
    if not events:
        lines.append("No event decisions have been recorded yet.")
    if classifications:
        lines.append("Local model category suggestions: " + json.dumps(classifications) + ". Review these labels; calculations above come from the engine.")
    return {"text": "\n\n".join(lines), "classifications": classifications, "calculations": "deterministic_engine", "narrative": "recorded_facts_template"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
