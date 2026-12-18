# ASPEn management reports

## Read a snapshot

Reports shows the status date and four measures first. The finish variance is the forecast or actual working day minus the baseline working day. Deadline headroom is the deadline minus that finish. For example, a baseline of D20, forecast of D22 and deadline of D26 give a two-day slip with four working days remaining before the deadline. The cost measures use the same sign conventions. Unused ceiling is not automatically an approved reserve. D0 is the selected start date before work. D1 is the first working day on or after it.

**View report** opens the HTML document for the current run revision. Use **Print / PDF** for a paginated A4 copy or **Download Markdown** for a portable text copy. Print headers, page counters and repeating column headings depend on the browser. The schedule appendix uses scalable row bars plus a full text table of IDs, dates and links. The interactive network is represented by its predecessor data so large diagrams do not get cropped. Reports use the frozen case baseline and recorded decisions. An open return is assumed at the review boundary. Future decisions, unobserved risk consequences and warranty costs are excluded from the deterministic forecast.

**Risks, issues, actions and changes** distinguishes remaining exposures, observed interruptions, follow-ups and recorded decisions. Choose an evidence reference, enter an optional role and due working day, record a response or outcome, then save. H1 is the first recorded entry for that run. Follow-ups are current annotations, editable even after closure. Updating one increments the run revision without advancing work or granting approval. Closing it retains the originating entry. An annotation is not an immutable audit trail of edits. Replay creates a separate run.

## Draft charter and classroom visibility

Use **Project charter · optional** in the case table editor. Enter existing activity IDs separated by commas to designate completion milestones. These marks do not change activity durations. A blank charter field stays explicitly unknown. The named approver is a request, never proof of authorization. Acceptance criteria reference their evidence activities.

Use **Review case** before a run or the charter button in Reports during a run. A case without a selected start has relative working days only. Learner documents omit future response menus. In **Risks**, enable **Instructor view** for the separate appendix. The exercise estimate uses the first response for undisclosed choices unless an instructor selects another policy. Instructor view is a teaching control, not an access boundary. Case files and simulation JSON contain scenario definitions. Share the management report with learners when those definitions should remain undisclosed.

## Export contract, aspen.pm.v2

The snapshot timestamp is captured on report entry or refresh after a state or language change. Compare artifacts using case ID, run ID, revision and generated UTC timestamp. The JSON is an analysis archive with original authored strings, integer money, localized history and no hidden deferred-effect queue. It is not a resumable save or a secret-free file. The replay seed and defined rules remain available for analysis.

History CSV uses UTF-8 with a byte order mark, comma separators, quoted data cells and stable field names in both languages. Text with a spreadsheet formula prefix is prefixed with an apostrophe. Parse as CSV, including multiline quoted text. Use JSON for the unmodified strings. Blank means unrecorded, while zero means recorded zero. A run with no history has one metadata-only row of type `snapshot`.

| Fields | Meaning |
| --- | --- |
| schema, case_id, run_id, revision, generated_utc, language | Document provenance and snapshot language |
| status_day, status_date | Run position at export |
| evidence, working_day, calendar_date, type, message | History reference, entry date, category and localized message |
| activity_id, event_id, decision_id, approver | Recorded activity, event, selected option and approval identity |
| forecast_before_day, forecast_after_day | Forecast finish immediately before and after the change, in working days |
| total_impact_minor | Change in total forecast cost, including direct payment, changed work and overhead |
| direct_payment_minor | Immediate payment recorded on the decision. **Do not add this to total impact.** |
| currency, minor_per_unit | Project currency and stored units per major unit. Divide integer amounts by this value (1, 100, 1,000 or 10,000). Legacy runs use 100. |
| resource, affected_activities, seats, first_day, return_day, cover | Resource ID, semicolon-separated affected IDs and availability details. The return day is the first day back. An unknown return stays blank on the original entry. A later confirmation records the return on a separate row. |
| owner, due_day, status, response | Optional follow-up role, due working day, action state and response or outcome |

## Schedule interpretation

In Activities, use **Trace** to emphasize an activity and its direct links. **Direct links** isolates that neighborhood. Filtering removes unrelated nodes and edges from the diagram. Clear the filter to restore the full graph. Use **Fit width**, **Fit diagram** or reset to 100% for inspection. Tab to a task and press Enter to inspect it. The table remains available at every zoom level.

**Finish drivers** adds one working day to each unfinished activity separately in an isolated worker and reforecasts using current resource competition, availability, priorities and dependencies. A task appears when its individual increase pushes the finish later. This does not measure total float, simultaneous changes or a formal critical path. For completed work the filter shows activities ending on the last day. Historical wait estimates test a different question by removing one resource requirement at the start of a recorded wait. These comparisons are independent and cannot be summed.

Software tests check reconciliation, downloads, keyboard interaction and Chromium A4 output. Sponsor usefulness, student comprehension, bilingual wording and accessibility conformance still require human review.
