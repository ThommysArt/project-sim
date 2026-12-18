> Superseded art direction, 25 November 2026: the owner requested original assets. The current build uses Aster Works, original vector robots, authored navigation and synthesized audio. Earlier references below to preserving the extracted map or characters are historical. See ASSET_CREDITS.md and aster-art-prompts.md.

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
| convex | Reviewed cases and runs, workspace isolation, version guards and server-authoritative commands |
| services/inference | Optional Python reference pipeline for offline comparison |
| tests | Browser workflows, backend integration and isolated extraction fixtures |

## Delivery decision for ISS-03

Use the website for both the MVP and final submission, following the browser-based direction in charter v2.0 §3. The default local workspace runs the engine in the browser and saves reviewed cases and runs in IndexedDB. A configured hosted workspace runs commands in Convex and scopes its data to the verified Auth0 identity. Drafts and source evidence stay in tab memory. Closing the editor discards them. Existing saved drafts are unaffected. Earlier hosted guest cases and runs can be claimed from the original browser into a signed-in account. See the [README](../README.md#enable-hosted-accounts) for deployment setup.

Browser imports use TypeScript, PDF.js and a dedicated ONNX Runtime Web worker. WASM runs without WebGPU or cross-origin isolation. Models are optional and downloaded on demand. Allow roughly 303 MB plus the runtime for both specialists. The 20–50 MB estimate in issue #7 was too low. This cost and device memory are the main tradeoffs for avoiding an installer and hosted inference.

## Simulation rules

The engine uses whole working days and reviewed working-day calendars. Activities require all predecessors to finish and all assigned resources to be available. Each resource supplies its stated capacity. Productive days accrue fixed work-package costs in integer currency units at the project’s stored scale. Waiting does not add idle wages in the approved model.

Explicit imported earliest-start dates are retained as release constraints. Basic table imports require review of whole-day conversion, currency, fixed costs and finish-to-start links without lag. Non-FS POD links and lags are left visibly unresolved. Source finish dates, actual progress, per-resource calendars and rate-based costing do not automatically become engine rules.

Continue advances to a chosen working day or the next decision/completion. It stops before a pending decision's trigger activity progresses. Server mutations check the expected run version, so a stale request cannot advance twice. Case definitions, seeds, decisions, risk effects, history and snapshots are frozen for replay. Risk draws never come from a model.

## Local AI and extraction

The browser uses revision 5e2e3f51adfb0eeb7c1f83464400b4d498d41659 of nicolasembleton/gliner2.5-small-v1-onnx. The Python comparison model remains pinned to b5d42bf7dc7d01c40304ae4ed43c2f13c325a75b. It supplies extractive activity proposals and category suggestions on CPU. Proposed values must match literal source spans. Conservative field filters and per-line records reduce cross-line errors; they do not establish general extraction accuracy. Missing IDs and unsupported relationships stay unresolved for review.

PaddleOCR PP-OCRv6 tiny detection and recognition run through RapidOCR 3.10's ONNX conversion. Original Paddle-format Hugging Face artifacts remain in the model registry. The active ONNX models are obtained from RapidAI's versioned conversion mirror. OCR and native aligned columns support conservative table grouping. SLANet is downloaded but not active. The earlier XtremeDistil model failed two basic category fixtures and is not used in the app. No general-purpose 4B/9B LLM is loaded.

Debriefs format recorded engine facts and label model category suggestions separately. They do not claim to be free-form generative explanations or calibrated management recommendations. Case JSON supports explicitly reviewed event rules; AI does not generate unbounded numerical effects.

## Verification and limits

See the root README for current commands and format limits. The automated suite includes approved baseline and decision paths, seeded outcomes, resource contention, earliest dates, native/legacy file parsing, source preservation, table grouping, backend workspace isolation, version guards, persistence, replay, mobile layout and a small OCR-to-review fixture.

The extracted Skeld artwork, walking frames and audio are integrated. The browser movement/collision implementation is authorized; exact Unity timing, dynamic occlusion and audio mixing are not claimed. Asset provenance is in ASSET_CREDITS.md. Vercel builds the website from the repository root.

### Browser extraction smoke check

Run `pnpm test:e2e --grep "table image"` against the website with Convex running. The activity test uses the authored `tests/fixtures/printed-project.png` image. Chromium on Linux recovered both names, durations, costs and resource names (8 of 8 fields) and left missing IDs empty. The production build repeated the same result with external HTTPS requests blocked after caching the models. A fresh Chromium profile took about one minute including downloads. A cached run took about 21 seconds including browser startup, navigation and model initialization. This single clean image gives no accuracy estimate for arbitrary student documents or performance guarantee for mobile devices.

The TypeScript adapter follows the [revision 5 graph protocol](https://github.com/Pastel-Org/gliner2.5-onnx-webgpu/tree/9f8173223d84bb65e6952d070137a990f93ef298/packages/gliner25). It uses the best scoring valid span per field within a line. Multiple activities on one line may need manual separation.
