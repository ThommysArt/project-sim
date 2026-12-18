# ASPEn project simulator

ASPEn runs project-management teaching cases in accelerated working days. The browser presents Aster Works, a Career-style calendar, project stations, decisions and reports. Activities progress automatically when the player uses Continue. Walking does not advance project time.

## License

Keabou Thomson (ThommysArt) licenses the original ASPEn source code they own under the [Apache License, Version 2.0](LICENSE).

This grant excludes earlier contributions by other authors, including work credited to Yversson Kairil Nguepi Zankia (kidkiller001). Check the Git history and obtain any necessary permissions before redistributing the complete application.

Dependencies, fonts, and model weights retain their own licenses. Artwork, audio, and materials in `docs and research/` are outside this source code grant. See [asset credits](ASSET_CREDITS.md) for provenance and font licenses.

## Run locally

Development requires Node.js 22.13 or newer and pnpm 10. Website users only need a modern browser.

```bash
pnpm install
pnpm dev
```

Open **http://127.0.0.1:5173/**. The default local workspace runs the simulator in the browser and saves reviewed cases and runs in IndexedDB. It starts without an account or a backend. Local saves are specific to the site origin and browser profile. Clearing site data removes them. Case JSON can be imported again, while run exports are assessment records without a restore flow.

A configured deployment offers **Hosted workspace** in the project library. Sign in to save reviewed cases and runs to your account in Convex and access them on another device. Local and hosted saves are separate. In either mode, source files, raw records, drafts and evidence stay in the tab during review. Saved case fields can include source-derived names, dates, and costs.

## Play

1. Choose one of the three owner-approved prototype cases, or import a project.
2. Review the case, set a project start date and choose a replay seed.
3. In Aster Works, click a colleague to talk or enable **Minor office problems** under Settings → World and choose **Start shift** for one, two or four yellow alerts. Red project decisions always take priority. Move with WASD, arrow keys, touch controls or a click on the floor. Press E near a colleague to talk or elsewhere in a department to inspect its project activity.
4. Open Calendar. Continue for a working day, five days, to a selected date, or until the next decision/completion.
5. A single working day shows the team leaving and returning the next morning. Skip the transition or enable reduced motion to bypass it. Resolve an event to resume project time. Reports retain its causes and effects.
6. Replay the frozen case with the same seed and compare actual outcomes. Export the case, run, history CSV or generated charter.

Connect a controller and press a button with ASPEn focused. The on-screen hints follow the controller, keyboard, or mouse as you use them. With a PS5 DualSense:

- The left stick or D-pad moves in Aster Works and moves the highlight in menus. Cross uses a station, selects the highlighted action, or enters a settings field. Use the D-pad to adjust a field and Cross or Circle to finish.
- Circle closes the current menu or returns from a project tab to Aster Works. L1 and R1 cycle project tabs.
- Triangle opens Departments, the station map and staff directory. Options opens the project menu with Resume, the station map, Settings, and the project library.

Other standard gamepads use the same physical layout with their own button labels. In **Settings → Controller** you can select a device, remap navigation and movement by pressing a button or moving an axis, adjust the stick dead zone, and turn vibration down or off. Preferences are saved in this browser. Use **Test vibration** to check feedback. Menu focus, selections, back, tab changes, and station interactions use short taps. Project events and realized risks have stronger feedback when the browser exposes dual rumble.

The reviewed teaching cases are sensor prototype delivery, service data migration and laboratory workstation installation. Their assumptions are in [the approved case specification](docs%20and%20research/case-proposals.md) and in the app. They are teaching exercises; external domain validation remains pending.

## Plan and review a run

Open an activity in **Activities** or at its office station. Priority gives one unstarted activity first claim on its qualified resources when ready. A new priority replaces the previous one. Work already underway cannot be interrupted. A one-day deferral is offered only for ready work when it would preserve the forecast finish. Both actions show the projected finish before and after the change.

**Risks** opens in learning mode. In Migration you can reserve cover before the developer absence. Instructor view reveals triggers and options. When a decision relaxes a requirement, record the simulated customer approval before confirming.

Sensor procurement uses one buyer day for ordering, an unstaffed supplier interval and one buyer day for receipt. Daily overhead defaults to zero. Set it in a copy to charge once per elapsed working day, including waiting days. **Reports** compares the baseline, commitments and outcome, records approval and delivery evidence separately, and keeps warranty exposure outside the project. The debrief runs without downloads. Resource comparisons hold other known decisions fixed and exclude future events. For projects above 80 activities the simulator records holders and waits without running additional schedule comparisons.

## Bring project data

The upload/review flow accepts JSON, UTF-8 CSV, Excel XLSX/XLS, modern ProjectLibre POD, Microsoft Project XML exports, PDF and PNG/JPEG/WebP table images.

Choose or drop several files together, or use **Add files** during review. Activities are appended and labelled charter text can fill empty project charter fields. Review the source records for each document. Use **Change source** to start over. Import a complete case JSON on its own.

When a POD or XML activity has no total cost, the importer adds its fixed cost and assignment costs. For assignments without a total, it uses assigned work hours multiplied by the resource’s standard hourly rate plus any per-use charge. Check overtime and variable rates separately.

Structured imports preserve source records. Modern POD uses its embedded schedule XML; POD before ProjectLibre 1.5.5 needs an XML export. The importer does not deserialize Java objects. Worksheets with multiple tabs require a sheet name. XLSX formulas remain source text; Legacy XLS files may expose cached values when formula text is unavailable.

Review durations, costs, currency, resources, dependency IDs and earliest-start dates before saving. Basic table imports normalize to whole Monday–Friday working days, resource capacity one, fixed activity costs and finish-to-start dependencies without lag. Unsupported links, lags and source-calendar rules require explicit correction. Source finish dates remain reference data rather than hard finish constraints. Fractional days are rejected by the simulation. Missing costs and IDs do not receive fabricated defaults.

Customize a copy opens the activity table. Events and responses lets you edit triggers, costs, durations, waits and conditional risks. Advanced JSON retains access to additional activities, dependency replacements, approvals and warranty rules. Exporting an existing case supplies an editable example. Customizing a teaching case creates a copy. Runs keep their original case snapshot even after a case is edited.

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
| `packages/world` | Three.js office, animation, incident rules, movement and station navigation |
| `convex` | Persistent reviewed cases and runs and server-authoritative simulation mutations |
| `services/inference` | Optional Python reference implementation for comparisons and regression checks |
| `tests` | Browser and backend integration checks, isolated evaluation fixtures |

## Checks

```bash
pnpm check
pnpm test:backend
ASPEN_STRESS_CASES=2500 pnpm exec vitest run scheduleStress
pnpm exec playwright install chromium
pnpm test:e2e
```

Run the browser checks with `pnpm dev` running. The isolated world test loads TypeScript directly from the development server. The extended stress check compares daily advances, batch advances and forecasts for 2,500 generated schedules. The default suite also checks all decision and risk outcomes in the three teaching cases. Backend tests use simulated identities and an in-memory Convex database. The OCR test requires model downloads. The Python reference checks in `pnpm check` require uv. Automated checks cover approved baseline/decision outcomes, seeded risks, resource contention, date handling, source preservation, legacy/modern imports, table grouping, workspace isolation, version guards, persistence, replay and the image-review flow. Evaluation fixtures never populate a user's project library.

## Office shifts

Aster Works builds a compact WebGL 2 office around project control. Each case selects stations from its assignments, approvals and potential branches. Reserved areas stay neutral until needed. The layout stays fixed when staff leave or activities finish. Use **Departments** to reach a station, or select an activity directly. Scroll to zoom and select the room name to reset the camera. The directory and project controls also work without WebGL 2.

**Resources → Schedule availability** records absences, training, remote work and breaks. The office previews the next working day. The return day is the first day back. A missing return date requires review after one day. Only activities marked `autonomousAfterStart` can continue independently when the continuation policy is selected. Manual qualified cover is immediate and cost-free in this model. Case decisions may charge for a replacement.

**Reports → View report** opens a status or closure document. Print it on A4, save it as PDF using the browser, or download Markdown. **Risks, issues, actions and changes** links follow-ups to the history. **Review case → Download draft charter** works before a run. In a run, the charter uses the frozen case and start date. See the [reporting guide](docs%20and%20research/reporting.md) for spreadsheet units, privacy and limitations, and the [simulation guide](docs%20and%20research/project-improvements.md) for analysis assumptions, replay and classroom checks.

**Start shift** opens the selected number of optional incidents. With four per shift, the rotation takes three shifts. The first shift covers the server outage, coffee machine, board deadline and copier. The next two cover schedule alignment, retention, scope, client requests, deployment, cross-team conflict, compliance and burnout. After the third shift the rotation repeats. Click a yellow marker or a minor issue in the list. A red decision pauses minor timers until resolved. Ask for advice, choose a response and finish any remaining deliveries. **Shift stats** shows the consequences and recent decisions.

Optional shifts use real seconds. Project team opens the project resource schedule. Shift controls disappear when the project finishes. Deadlines keep running during conversations. Opening the project menu, changing tabs, hiding the page or opening the directory or shift stats pauses the clock. An overdue case reduces morale and trust once and can still be resolved. Staff feedback and shifts are saved locally per run, including for hosted projects. Replaying a project gives it a new office.

The office shows the project's budget ceiling, spending and remaining funds. Select any amount to open Budget. Settings offers English and Français, a region suggestion and a separate currency preference for new cases. New cases support 165 ISO 4217 currency and fund codes with zero, two, three or four decimal places. Pick a region for a suggestion or choose the currency directly. Imported and saved amounts keep their base currency. Use a single currency per file. There is no exchange-rate conversion. Activity costs accrue on productive working days and decisions apply their planned costs. Office shifts and check-ins affect team feedback independently of finances and project time.

## Vercel deployments

The repository is connected to the Vercel `project-sim` project. `master` is the production branch; pull requests receive preview deployments. The root Vite application builds with `pnpm build` and serves `dist`.

Serve the built assets over HTTPS. A local-only deployment requires no environment variables. Model downloads are initiated by the browser when requested.

### Enable hosted accounts

1. Create an Auth0 **Single Page Application** and enable refresh token rotation. Add the exact site origin to Allowed Callback URLs, Allowed Logout URLs, and Allowed Web Origins, including `http://127.0.0.1:5173` if testing locally. Use stable preview URLs if you want to test hosted sign-in on previews. The Auth0 tenant domain works with the free plan.
2. On the site build set `VITE_CONVEX_URL`, `VITE_AUTH0_DOMAIN` (hostname only), and `VITE_AUTH0_CLIENT_ID`. These values are public configuration. On the matching Convex deployment set `AUTH0_DOMAIN` (the same hostname) and `AUTH0_CLIENT_ID`. For a hosted development workspace use `pnpm dev:backend` alongside `pnpm dev`.
3. Deploy the Convex functions and matching web build together. The former guest API stops accepting guest keys for workspace access. Keep the existing Convex deployment and website origin to recover prior data. In the hosted workspace, sign in and choose **Recover previous guest workspace** on the original browser. Confirming moves its reviewed cases and runs into the account, preserving their IDs and history. If a case ID already exists in the account, the move stops before changing records. Legacy import drafts remain outside the move.
4. Smoke-test the hosted URL with two test accounts. Save a case and start a run with the first account, sign in from another profile to verify recovery, and confirm the second account has an empty library and run history. Verify signing out and returning to the local workspace.

See the [Convex Auth0 setup guide](https://docs.convex.dev/auth/auth0) for tenant and token configuration.
