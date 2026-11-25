"""Small specialist inference. No hosted inference or generative model fallback."""

import os
from pathlib import Path
import threading
import time

MODEL_ID = "fastino/gliner2.5-small-v1"
MODEL_REVISION = "b5d42bf7dc7d01c40304ae4ed43c2f13c325a75b"
_model = None
_ocr = None
_lock = threading.RLock()


def get_model():
    global _model
    with _lock:
        if _model is None:
            import torch
            from gliner2 import AutoExtractor
            torch.set_num_threads(2)
            _model = AutoExtractor.from_pretrained(MODEL_ID, revision=MODEL_REVISION, map_location="cpu")
            _model.eval()
        return _model


def model_status():
    return {"extraction_loaded": _model is not None, "ocr_loaded": _ocr is not None, "extraction_model": MODEL_ID, "extraction_revision": MODEL_REVISION}


def extract_activities(text, source):
    import re
    model = get_model()
    output = []
    seen = set()
    # Keep each proposed record within one source line. A conservative score
    # filter reduces noisy fields; these scores are not calibrated confidence.
    with _lock:
        for line in list(re.finditer(r"[^\n]+", text))[:120]:
            chunk = line.group().strip()
            offset = line.start() + len(line.group()) - len(line.group().lstrip())
            if len(chunk) < 12:
                continue
            chunk = chunk[:1800]
            if not re.search(r"\b\d+(?:\.\d+)?\s*(?:working\s+)?(?:days?|hours?|weeks?)\b|(?:EUR|USD|GBP|€|\$|£)\s*\d", chunk, re.I):
                continue
            extracted = model.extract_json(chunk, {"task": ["name::str::Project task name", "duration::str::Task duration", "cost::str::Task cost", "resource::str::Assigned resource"]}, threshold=0.7, include_spans=True, include_confidence=True)
            candidates = []
            for item in extracted.get("task", []):
                fields, evidence = {}, {}
                for field in ["name", "duration", "cost", "resource"]:
                    value = item.get(field)
                    if isinstance(value, list):
                        value = value[0] if value else None
                    if not isinstance(value, dict) or value.get("confidence", 0) < 0.65:
                        continue
                    candidate = value.get("text", "")
                    start = value.get("start", -1)
                    end = value.get("end", start + len(candidate))
                    if not candidate or not isinstance(start, int) or start < 0 or chunk[start:end] != candidate:
                        continue
                    if field == "name" and (len(candidate) > 180 or re.search(r"\b(?:costs?|days?|hours?)\b", candidate, re.I)):
                        continue
                    if field == "duration" and not re.fullmatch(r"\d+(?:\.\d+)?\s*(?:working\s+)?(?:days?|hours?|weeks?)", candidate, re.I):
                        continue
                    if field == "cost" and not re.fullmatch(r"(?:(?:[A-Z]{3}|[€$£])\s*)?\d[\d,. ]*(?:\s*[A-Z]{3})?", candidate):
                        continue
                    normalized = "resources" if field == "resource" else field
                    fields[normalized] = candidate
                    evidence[normalized] = {"text": candidate, "start": offset + start, "end": offset + end, "score": value["confidence"]}
                # Only a named activity with an explicit duration or cost becomes
                # a draft row. General charter statements remain source text.
                if fields.get("name") and (fields.get("duration") or fields.get("cost")):
                    candidates.append((evidence["name"]["score"], fields, evidence))
            if candidates:
                _, fields, evidence = max(candidates, key=lambda item: item[0])
                if fields["name"] in seen:
                    continue
                seen.add(fields["name"])
                output.append({"source": {**source, "model": MODEL_ID, "revision": MODEL_REVISION, "evidence": evidence}, "raw": fields.copy(), "fields": {"id": None, **fields}})
    return output


def classify_risk(text):
    with _lock:
        model = get_model()
        return model.classify_text(text[:1800], {"category": ["supplier delay", "resource unavailability", "requirements change", "quality defect", "site conditions", "other"]})


def read_image(path):
    global _ocr
    with _lock:
        if _ocr is None:
            from rapidocr import RapidOCR, ModelType
            root = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache")) / "aspen" / "rapidocr"
            _ocr = RapidOCR(params={"Global.model_root_dir": str(root), "Global.use_cls": False, "Det.model_type": ModelType.TINY, "Rec.model_type": ModelType.TINY, "EngineConfig.onnxruntime.intra_op_num_threads": 2, "EngineConfig.onnxruntime.inter_op_num_threads": 1})
        started = time.perf_counter()
        result = _ocr(str(path), use_cls=False)
        lines = []
        if result.txts:
            for box, text, score in zip(result.boxes, result.txts, result.scores):
                lines.append({"text": text, "score": float(score), "box": box.tolist()})
        lines.sort(key=lambda line: (round(sum(p[1] for p in line["box"]) / 4 / 12), min(p[0] for p in line["box"])))
        return {"text": "\n".join(line["text"] for line in lines), "lines": lines, "elapsed_ms": round((time.perf_counter() - started) * 1000), "model": "PaddleOCR PP-OCRv6 tiny, RapidOCR ONNX conversion"}
