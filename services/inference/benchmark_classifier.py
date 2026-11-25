"""CPU-only classification smoke check. Fixtures are not approved product content."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import time
import urllib.request

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

REPO = "MoritzLaurer/xtremedistil-l6-h256-zeroshot-v1.1-all-33"
REVISION = "c07f66d9cbf781191bee66edfe8ad7856f045781"
FILES = ["config.json", "tokenizer.json", "onnx/model_quantized.onnx"]
LABELS = [
    "supplier delay",
    "resource unavailability",
    "requirements change",
    "quality defect",
    "unrelated to project execution",
]
# Deliberately simple, authored evaluation fixtures. Not training examples or cases.
FIXTURES = [
    ("The supplier says the components will arrive four days late.", "supplier delay"),
    ("The developer is unavailable for the next two working days.", "resource unavailability"),
    ("The customer has requested additional features after approving the scope.", "requirements change"),
    ("Calibration checks found that the sensor readings are outside the accepted tolerance.", "quality defect"),
    ("The delivery truck broke down and our equipment shipment is postponed.", "supplier delay"),
    ("What is the capital city of France?", "unrelated to project execution"),
]


def download(cache: Path) -> dict:
    hashes = {}
    for name in FILES:
        target = cache / name
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            print(f"Downloading pinned {name}", flush=True)
            request = urllib.request.Request(
                f"https://huggingface.co/{REPO}/resolve/{REVISION}/{name}",
                headers={"User-Agent": "aspen-local-evaluation/0.1"},
            )
            partial = target.with_suffix(target.suffix + ".part")
            try:
                with urllib.request.urlopen(request, timeout=60) as source, partial.open("wb") as dest:
                    while chunk := source.read(1024 * 1024):
                        dest.write(chunk)
                partial.replace(target)
            except Exception:
                partial.unlink(missing_ok=True)
                raise
        hashes[name] = {"sha256": hashlib.sha256(target.read_bytes()).hexdigest(), "bytes": target.stat().st_size}
    return hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    root = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache"))
    cache = root / "aspen" / "models" / "xtremedistil" / REVISION
    hashes = download(cache)
    config = json.loads((cache / "config.json").read_text())
    entailment_id = int(config["label2id"]["entailment"])
    tokenizer = Tokenizer.from_file(str(cache / "tokenizer.json"))
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=512)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    loaded = time.perf_counter()
    session = ort.InferenceSession(str(cache / "onnx/model_quantized.onnx"), sess_options=options, providers=["CPUExecutionProvider"])
    load_ms = (time.perf_counter() - loaded) * 1000
    names = {item.name for item in session.get_inputs()}

    def classify(text):
        encodings = tokenizer.encode_batch([(text, f"This example is about {label}.") for label in LABELS])
        arrays = {
            "input_ids": np.asarray([e.ids for e in encodings], dtype=np.int64),
            "attention_mask": np.asarray([e.attention_mask for e in encodings], dtype=np.int64),
            "token_type_ids": np.asarray([e.type_ids for e in encodings], dtype=np.int64),
        }
        unknown = names - arrays.keys()
        if unknown:
            raise ValueError(f"Unsupported model inputs: {unknown}")
        logits = session.run(None, {name: arrays[name] for name in names})[0]
        # Standard single-label NLI classification: normalize entailment logits
        # across candidate labels. Scores are relative, not calibrated confidence.
        scores = logits[:, entailment_id]
        scores = np.exp(scores - scores.max())
        scores = scores / scores.sum()
        return sorted(zip(LABELS, scores.tolist()), key=lambda pair: pair[1], reverse=True)

    classify(FIXTURES[0][0])  # Warm-up excluded from measured fixture timings.
    rows = []
    for text, expected in FIXTURES:
        started = time.perf_counter()
        ranked = classify(text)
        rows.append({"text": text, "expected": expected, "predicted": ranked[0][0], "correct": ranked[0][0] == expected, "elapsed_ms": round((time.perf_counter() - started) * 1000, 3), "relative_scores": dict(ranked)})
        print(f"{rows[-1]['predicted']}: {rows[-1]['elapsed_ms']} ms", flush=True)
    report = {
        "model": REPO, "revision": REVISION, "artifact": "onnx/model_quantized.onnx", "files": hashes,
        "provider": session.get_providers(), "threads": 2, "model_load_ms": round(load_ms, 3),
        "hypothesis_template": "This example is about {}.", "labels": LABELS,
        "correct": sum(row["correct"] for row in rows), "count": len(rows), "results": rows,
        "limitations": ["One warm-up and one pass over six simple authored fixtures.", "Not a domain validation, extraction test, decision policy or calibrated abstention test.", "No network requests during inference; first run downloads pinned model artifacts.", "Scores are relative to the supplied label set and do not establish calibrated confidence."],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n")
    print(f"Saved {args.output}; {report['correct']}/{report['count']} expected labels matched.")


if __name__ == "__main__":
    main()
