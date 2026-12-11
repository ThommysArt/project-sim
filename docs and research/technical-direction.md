> Superseded art direction, 25 November 2026: the owner requested original assets. The current build uses Aster Works, generated workshop robots, authored navigation and synthesized audio. Earlier references below to preserving the extracted map or characters are historical. See ASSET_CREDITS.md and aster-art-prompts.md.

# ASPEn implementation decisions

## Confirmed requirements

The project is a React and Convex monorepo. The playable world is the literal classic Skeld map. Activities progress automatically, while the player advances project time through the FC Career-style calendar's Continue action. AI assists parsing, proposals and explanation; tested code owns schedule, cost, resource and decision calculations. Local inference takes priority, using small specialist models. The project owner approved all three teaching cases on 25 November 2026.

The owner clarified on 25 November that exact native physics is not critically important and authorized a browser movement/collision implementation. Preserve the original Skeld and character visual direction. Native Unity collider parity is no longer a blocker.

## Implemented architecture

| Location | Responsibility |
| --- | --- |
| apps/web | React case selection, import review/editor, calendar, decisions, data views, reports and export |
| packages/core | Zod contracts, approved teaching cases, deterministic engine, date helpers and import normalization |
| packages/world | Phaser rendering, original walk artwork, keyboard/touch/click movement, camera and navigation |
| convex | Local persistent cases/runs/imports, workspace isolation, version guards and server-authoritative commands |
| services/inference | Python structured import, native PDF text, tiny OCR, source-backed GLiNER proposals and debrief classification |
| tests | Browser workflows, backend integration and isolated extraction fixtures |

The app's loopback Python service is called through the local Vite proxy. The reviewed draft then goes to local Convex. This local build does not need a cloud job worker. A hosted Convex deployment cannot contact a user's localhost directly; future hosting would need a deliberate local-worker protocol and production authentication.

## Simulation rules

The engine uses whole working days and reviewed working-day calendars. Activities require all predecessors to finish and all assigned resources to be available. Each resource supplies its stated capacity. Productive days accrue fixed work-package costs in integer cents; waiting does not add idle wages in the approved model.

Explicit imported earliest-start dates are retained as release constraints. Basic table imports require review of whole-day conversion, currency, fixed costs and finish-to-start links without lag. Non-FS POD links and lags are left visibly unresolved. Source finish dates, actual progress, per-resource calendars and rate-based costing do not automatically become engine rules.

Continue advances to a chosen working day or the next decision/completion. It stops before a pending decision's trigger activity progresses. Server mutations check the expected run version, so a stale request cannot advance twice. Case definitions, seeds, decisions, risk effects, history and snapshots are frozen for replay. Risk draws never come from a model.

## Local AI and extraction

GLiNER2.5 Small is pinned to b5d42bf7dc7d01c40304ae4ed43c2f13c325a75b. It supplies extractive activity proposals and category suggestions on CPU. Proposed values must match literal source spans. Conservative field filters and per-line records reduce cross-line errors; they do not establish general extraction accuracy. Missing IDs and unsupported relationships stay unresolved for review.

PaddleOCR PP-OCRv6 tiny detection and recognition run through RapidOCR 3.10's ONNX conversion. Original Paddle-format Hugging Face artifacts remain in the model registry. The active ONNX models are obtained from RapidAI's versioned conversion mirror. OCR and native aligned columns support conservative table grouping. SLANet is downloaded but not active. The earlier XtremeDistil model failed two basic category fixtures and is not used in the app. No general-purpose 4B/9B LLM is loaded.

Debriefs format recorded engine facts and label model category suggestions separately. They do not claim to be free-form generative explanations or calibrated management recommendations. Case JSON supports explicitly reviewed event rules; AI does not generate unbounded numerical effects.

## Verification and limits

See the root README for current commands and format limits. The automated suite includes approved baseline and decision paths, seeded outcomes, resource contention, earliest dates, native/legacy file parsing, source preservation, table grouping, backend workspace isolation, version guards, persistence, replay, mobile layout and a small OCR-to-review fixture.

The extracted Skeld artwork, walking frames and audio are integrated. The browser movement/collision implementation is authorized; exact Unity timing, dynamic occlusion and audio mixing are not claimed. Asset provenance is in ASSET_CREDITS.md. The current build is local and has not been published.
