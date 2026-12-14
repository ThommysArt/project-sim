# ASPEn project simulator

ASPEn runs project-management teaching cases in accelerated working days. The browser presents Aster Works, a Career-style calendar, project stations, decisions and reports. Activities progress automatically when the player uses Continue. Walking does not advance project time.

## Run locally

Development requires Node.js 22.13 or newer and pnpm 10. Website users only need a modern browser.

```bash
pnpm install
pnpm dev
```

Open **http://127.0.0.1:5173/**. The command starts local Convex and Vite. You can also run `pnpm dev:backend` and `pnpm dev:web` separately. On first use Convex downloads its local backend without requiring an account.

Convex creates the ignored `.env.local` deployment configuration. Keep it local. Drafts, raw records and evidence stay in the tab until you leave the editor. Only reviewed cases and runs are saved. Cases and runs persist in the local Convex database; the browser retains a workspace key and the selected run. This is a personal development workspace, not a production account/authentication system. A fresh browser profile has a different workspace.

## Play

1. Choose one of the three owner-approved prototype cases, or import a project.
2. Review the case, set a project start date and choose a replay seed.
3. Move with WASD, arrow keys, touch controls or a click on the floor. Press E near a marked station to inspect an activity.
4. Open Calendar. Continue for a working day, five days, to a selected date, or until the next decision/completion.
5. Resolve an event to resume project time. Reports retain its causes and effects.
6. Replay the frozen case with the same seed and compare actual outcomes. Export the case, run, history CSV or generated charter.

Connect a controller and press a button with ASPEn focused. The on-screen hints follow the controller, keyboard, or mouse as you use them. With a PS5 DualSense:

- The left stick or D-pad moves in Aster Works and moves the highlight in menus. Cross uses a station, selects the highlighted action, or enters a settings field. Use the D-pad to adjust a field and Cross or Circle to finish.
- Circle closes the current menu or returns from a project tab to Aster Works. L1 and R1 cycle project tabs.
- Triangle opens the station map. Options opens the project menu with Resume, the station map, Settings, and the project library.

Other standard gamepads use the same physical layout with their own button labels. In **Settings → Controller** you can select a device, remap navigation and movement by pressing a button or moving an axis, adjust the stick dead zone, and turn vibration down or off. Preferences are saved in this browser. Use **Test vibration** to check feedback. Menu focus, selections, back, tab changes, and station interactions use short taps. Project events and realized risks have stronger feedback when the browser exposes dual rumble.

The reviewed teaching cases are sensor prototype delivery, service data migration and laboratory workstation installation. Their assumptions are in [the approved case specification](docs%20and%20research/case-proposals.md) and in the app. They are teaching exercises; external domain validation remains pending.

## Bring project data

The upload/review flow accepts JSON, UTF-8 CSV, Excel XLSX/XLS, modern ProjectLibre POD, Microsoft Project XML exports, PDF and PNG/JPEG/WebP table images.

Structured imports preserve source records. Modern POD uses its embedded schedule XML; POD before ProjectLibre 1.5.5 needs an XML export. The importer does not deserialize Java objects. Worksheets with multiple tabs require a sheet name. XLSX formulas remain source text; Legacy XLS files may expose cached values when formula text is unavailable.

Review durations, costs, currency, resources, dependency IDs and earliest-start dates before saving. Basic table imports normalize to whole Monday–Friday working days, resource capacity one, fixed activity costs and finish-to-start dependencies without lag. Unsupported links, lags and source-calendar rules require explicit correction. Source finish dates remain reference data rather than hard finish constraints. Fractional days are rejected by the simulation. Missing costs and IDs do not receive fabricated defaults.

Use the JSON editor for the full case schema and event rules. Exporting an existing case supplies an editable example. Customizing a teaching case creates a copy. Runs keep their original case snapshot even after a case is edited.

## Local specialist AI

Structured imports and native PDF text work without model downloads. Enable **Use local extraction** before choosing an image or requesting PDF activity proposals. Inference runs on CPU in a dedicated browser worker using ONNX Runtime Web and WebAssembly. Device memory needs exceed the transfer size. Browsers can evict cached weights.

- GLiNER2.5 Small extracts literal activity spans and suggests event categories. The [ONNX export](https://huggingface.co/nicolasembleton/gliner2.5-small-v1-onnx/tree/5e2e3f51adfb0eeb7c1f83464400b4d498d41659) and tokenizer total about 297 MB.
- PP-OCRv6 tiny detection and recognition add 6.3 MB for images and scanned pages. The [RapidOCR conversion](https://www.modelscope.cn/models/RapidAI/RapidOCR/files?Revision=v3.10.0) includes the character dictionary. The browser verifies pinned SHA-256 digests before loading either model family.
- The combined first-use transfer is about 303 MB plus the WASM runtime. The hosts receive ordinary asset requests. Documents and inference inputs remain in the browser.
- PDF review reads up to 20 pages. Automated extraction considers 120 lines per page and up to 1,200 detected regions. Check OCR digits, row boundaries and aligned columns before saving. Rotated text and complex tables may need manual correction.
- Debriefs use recorded engine facts and label suggested categories separately. AI cannot change numerical rules.

## Monorepo

| Location | Responsibility |
| --- | --- |
| `apps/web` | React interface, calendar, imports, reports and game overlays |
| `packages/core` | Shared schemas, reviewed cases, deterministic simulation, import normalization |
| `packages/world` | Phaser rendering, animation, movement and station navigation |
| `convex` | Persistent reviewed cases and runs and server-authoritative simulation mutations |
| `services/inference` | Optional Python reference implementation for comparisons and regression checks |
| `tests` | Browser and backend integration checks, isolated evaluation fixtures |

## Checks

```bash
pnpm check
pnpm test:backend
pnpm exec playwright install chromium
pnpm test:e2e
```

Run the backend and browser checks with `pnpm dev` running. The OCR test requires model downloads. The Python reference checks in `pnpm check` require uv. Automated checks cover approved baseline/decision outcomes, seeded risks, resource contention, date handling, source preservation, legacy/modern imports, table grouping, workspace isolation, version guards, persistence, replay and the image-review flow. Evaluation fixtures never populate a user's project library.

## World artwork and movement

Aster Works is an orbital facility with sixteen rooms and fourteen project stations. Movement supports keyboard, touch, click routes, camera follow and station interactions. Navigation follows authored floor rectangles aligned with the new map. The crew use vector artwork shared between the roster and the front, side and rear walking cycles. All audio is synthesized locally from source in `scripts/generate-world-assets.mjs`.

Run `node scripts/generate-world-assets.mjs` to rebuild collision data and WAV files. Existing project files using former room identifiers remain importable through aliases. Asset provenance and generation prompts are recorded in [ASSET_CREDITS.md](ASSET_CREDITS.md).

## Vercel deployments

The repository is connected to the Vercel `project-sim` project. `master` is the production branch; pull requests receive preview deployments. The root Vite application builds with `pnpm build` and serves `dist`.

Set `VITE_CONVEX_URL` separately for production and preview. Production uses the backend deployed from `master`; the current PR preview uses the project's cloud development deployment. Deploy backend changes with Convex before releasing the corresponding frontend. Model downloads are initiated by the browser. Serve the built assets over HTTPS. No inference backend or loopback proxy is required.
