# ASPEn project simulator

ASPEn runs project-management teaching cases in accelerated working days. The browser presents Aster Works, a Career-style calendar, project stations, decisions and reports. Activities progress automatically when the player uses Continue. Walking does not advance project time.

## Run locally

Requirements: Node.js 22 or newer, pnpm 10, and [uv](https://docs.astral.sh/uv/). Python 3.12 is selected by the local service. Scanned PDF pages also need `pdftoppm` from Poppler.

```bash
pnpm install
pnpm dev
```

Open **http://127.0.0.1:5173/**. The command starts local Convex, the Python import/inference service and Vite. On first use Convex downloads its local backend without requiring an account. The Python environment and optional CPU model dependencies are prepared by uv. The first specialist-model request downloads its open weights. No hosted inference service is used.

If services are already running, the coordinator reuses them. To run them separately:

```bash
pnpm dev:backend
pnpm dev:inference
pnpm dev:web
```

Convex creates the ignored `.env.local` deployment configuration. Keep it local. Model caches are outside the repository. Cases and runs persist in the local Convex database; the browser retains a workspace key and the selected run. This is a personal development workspace, not a production account/authentication system. A fresh browser profile has a different workspace.

## Play

1. Choose one of the three owner-approved prototype cases, or import a project.
2. Review the case, set a project start date and choose a replay seed.
3. Move with WASD, arrow keys, touch controls or a click on the floor. Press E near a marked station to inspect an activity.
4. Open Calendar. Continue for a working day, five days, to a selected date, or until the next decision/completion.
5. Resolve an event to resume project time. Reports retain its causes and effects.
6. Replay the frozen case with the same seed and compare actual outcomes. Export the case, run, history CSV or generated charter.

Connect a controller and press a button with ASPEn focused. Move around Aster Works with the left stick or D-pad and use a nearby station with the bottom face button (Cross on PS5 DualSense). Controllers with the browser's standard layout work with these defaults. If your controller uses a different layout, open **Settings → Controller** and bind each action by pressing a button or moving an axis.

Controller settings are saved in this browser. You can choose a device, adjust the stick dead zone, and turn vibration down or off. Use **Test vibration** to check feedback on your setup. Stations give a short pulse, project events give a longer alert, and realized risks use a stronger pulse when the browser exposes dual rumble for the connected device.

The reviewed teaching cases are sensor prototype delivery, service data migration and laboratory workstation installation. Their assumptions are in [the approved case specification](docs%20and%20research/case-proposals.md) and in the app. They are teaching exercises; external domain validation remains pending.

## Bring project data

The upload/review flow accepts JSON, UTF-8 CSV, Excel XLSX/XLS, modern ProjectLibre POD, Microsoft Project XML exports, PDF and PNG/JPEG/WebP table images.

Structured imports preserve source records. Modern POD uses its embedded schedule XML; POD before ProjectLibre 1.5.5 needs an XML export. The importer does not deserialize Java objects. Worksheets with multiple tabs require a sheet name. XLSX formulas remain source text; XLS readers expose cached values only.

Review durations, costs, currency, resources, dependency IDs and earliest-start dates before saving. Basic table imports normalize to whole Monday–Friday working days, resource capacity one, fixed activity costs and finish-to-start dependencies without lag. Unsupported links, lags and source-calendar rules require explicit correction. Source finish dates remain reference data rather than hard finish constraints. Fractional days are rejected by the simulation. Missing costs and IDs do not receive fabricated defaults.

Use the JSON editor for the full case schema and event rules. Exporting an existing case supplies an editable example. Customizing a teaching case creates a copy. Runs keep their original case snapshot even after a case is edited.

## Local specialist AI

- GLiNER2.5 Small, 74M parameters, extracts source-backed activity proposals and classifies event text. The checkpoint revision is pinned in `services/inference/local_models.py`.
- PaddleOCR PP-OCRv6 tiny detection and recognition run on CPU through RapidOCR's ONNX conversion. Native PDF text is read before OCR. The original Hugging Face Paddle artifacts are also recorded in the research directory; the active ONNX artifacts come from RapidAI's versioned conversion mirror.
- OCR geometry and aligned text columns provide conservative table reconstruction. SLANet weights were downloaded for evaluation but are not in the active extraction path.
- Generated prose is not required. Debriefs use recorded engine facts, with model category suggestions explicitly labelled.

AI imports are proposals. The service checks that proposed values are literal source spans, filters noisy fields and keeps evidence. Users still need to correct misclassification and missing structure. Extraction is limited to 20 pages and 120 lines per page, with a visible notice when these limits apply. It is not a reliable general document-understanding system.

The early XtremeDistil classifier missed two of six basic labels and is not used in the product. AI cannot change the simulation's numerical rules.

## Monorepo

| Location | Responsibility |
| --- | --- |
| `apps/web` | React interface, calendar, imports, reports and game overlays |
| `packages/core` | Shared schemas, reviewed cases, deterministic simulation, import normalization |
| `packages/world` | Phaser rendering, animation, movement and station navigation |
| `convex` | Persistent cases/runs/imports and server-authoritative simulation mutations |
| `services/inference` | Local file parsing, OCR, specialist model inference and HTTP API |
| `tests` | Browser and backend integration checks, isolated evaluation fixtures |

## Checks

```bash
pnpm check
pnpm test:backend
pnpm exec playwright install chromium
pnpm test:e2e
```

The backend and browser checks require the local services to be running. Automated checks cover approved baseline/decision outcomes, seeded risks, resource contention, date handling, source preservation, legacy/modern imports, table grouping, workspace isolation, version guards, persistence, replay and the image-review flow. Evaluation fixtures never populate a user's project library.

## World artwork and movement

Aster Works is an orbital facility with sixteen rooms and fourteen project stations. Movement supports keyboard, touch, click routes, camera follow and station interactions. Navigation follows authored floor rectangles aligned with the new map. The crew use vector artwork shared between the roster and the front, side and rear walking cycles. All audio is synthesized locally from source in `scripts/generate-world-assets.mjs`.

Run `node scripts/generate-world-assets.mjs` to rebuild collision data and WAV files. Existing project files using former room identifiers remain importable through aliases. Asset provenance and generation prompts are recorded in [ASSET_CREDITS.md](ASSET_CREDITS.md).

## Vercel deployments

The repository is connected to the Vercel `project-sim` project. `master` is the production branch; pull requests receive preview deployments. The root Vite application builds with `pnpm build` and serves `dist`.

Set `VITE_CONVEX_URL` separately for production and preview. Production uses the backend deployed from `master`; the current PR preview uses the project's cloud development deployment. Deploy backend changes with Convex before releasing the corresponding frontend. The Python import and local AI service is not hosted on Vercel, so `/local-api` imports and specialist AI require a separately hosted service. Teaching cases, project simulation and saved runs use cloud Convex.
