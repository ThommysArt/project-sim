# Project simulation guide

## Office and availability

The office uses the frozen case’s station assignments, resource capacities, decision categories and potential added activities. Room identifiers are stable across languages. Procurement handles suppliers. A room needed only for a later branch is labelled Reserved. Imported roles default to the general workspace at project control. Authors should review the Station column. In **Staffing after start**, choose **Independent after start** only for work that can continue without its original staff. The assignment still needs staff to start. A colleague is the contact for a station. The seat count in Resources is authoritative.

The office previews staffing for the next working day. Open **Resources → Schedule availability**. Dates include the first affected day and exclude the return day. Manually approved qualified cover replaces affected seats immediately with no additional cost or onboarding time. Priced case decisions retain their stated costs. Continue active work applies only to tasks explicitly marked independent after start. Other affected work pauses and new starts require available capacity. Independent work with permission to continue uses unavailable seats first. Other active work receives staffed seats in case order. Remote work is eligible for all current activities. Short breaks retain full capacity in the whole-day model.

For an unknown return, the engine stops for review after the first affected working day. Forecasts assume a return at that review. Analysis is unavailable until a return is confirmed. Use **Confirm return next day** in Resources. The simulation never infers an absence from a closed browser. Local and hosted replays carry over user-entered intervals. Events create their own intervals from the replay’s decisions. Older runs without intervals retain their original schedule.

## Teaching budgets

| New case | Baseline cost | Budget including contingency | Deadline |
| --- | ---: | ---: | ---: |
| Sensor prototype | €8,400 | €9,400 | D24 |
| Service migration | €8,100 | €9,300 | D26 |
| Laboratory workstation | €9,900 | €12,800 | D26 |

The baseline covers the initial plan. Responses to mandatory events also come out of the same budget. There is no separate emergency allowance. Saved runs and their replays retain the budget in their original case.

Select a response to see the projected cost at completion and the amount left or over budget. The preview excludes unresolved events and uncertain effects. A forecast within budget can still turn into an overrun. At closure, compare the actual balance with the deadline and the original scope.

The scenario tests explore every response and risk outcome for the initial plan. Each case must have at least two ways to meet the original criteria without relying on a favorable draw. To catch budgets that are too generous or too tight, the tests give each decision sequence equal weight and each risk its specified probability. Between 35% and 75% of that weight must exceed the budget. This is a design check, not an estimate of learner performance.

## Completion and comparison

The final advance saves the simulation before presenting the summary. Skip the entrance animation or use reduced motion. The summary remains in Reports. Effects are ranked by absolute cost change divided by the budget plus absolute change in forecast finish divided by the deadline. The comparison selector requires matching case ID, seed, currency and storage scale.

## Language, region and money

Settings offers English and Français. The project decision panel can switch languages without resetting the response or approval. Teaching text is translated at presentation time. Historical entries use the stored event, option and activity identifiers. The original run in the JSON export is retained for audit alongside localized history. Unknown strings fall back to their English source. The French catalogs are stored beside the web components. Run the tests after changing teaching content to detect missing translations.

Settings offers 248 region suggestions and 165 currency and fund codes. The catalog uses the entries with a numeric minor unit in [ISO 4217 List One](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml) dated 17 September 2026. A saved currency preference overrides the region. The default is EUR. Region selection uses no IP lookup.

Use one currency per project. A currency column, a project currency code or a code alongside a cost takes precedence over preferences. For example, enter `KWD 12.345` or `12.345 KWD`. A bare dollar sign leaves the currency for the reviewer to confirm. Resolve mixed codes in the source before importing. A change to a draft’s currency keeps the entered major amounts, rounded to the selected precision. There is no exchange-rate conversion.

The JSON fields ending in `Cents` store integers. Divide by the case’s `minorPerUnit` to read the amount. JPY uses 1, EUR uses 100, KWD uses 1,000 and CLF uses 10,000. Files without this field always use 100, including older JPY or KWD files. For example, a legacy JPY cost of 12345 reads as 123.45 yen. A new JPY case stores 12345 for 12,345 yen. Existing cases retain their currency and scale. Input ties round away from zero. Activity costs accrue by rounding cumulative productive effort down to whole stored units until the final day.

## Exercise-model estimate

In Reports, select a future response for each unresolved event, a separate analysis seed and trial count. The first listed response is the initial policy. Approvals are assumed granted in the hypothetical trials. Observed effects stay fixed. Only unobserved, defined risks are sampled. A trial uses a common seed and event-specific draws, so repeating it with a different policy keeps shared risk samples matched. The worker receives a copy with the live seed and hidden deferred effects removed.

Deadline and budget use inclusive limits. Original acceptance requires all checks met. Amended acceptance also admits recorded concessions. Each joint result counts trials passing all three criteria together. The 95% Wilson interval covers sampling uncertainty under these assumptions. No distributions are inferred for durations. There are no industry or correlated risk estimates. Post-delivery warranty exposure is excluded. A closed run reports actual achievement.

## Classroom validation still required

Ask a French-speaking and an English-speaking learner to use the same seed independently. Record their chosen actions, resulting day, cost, acceptance and any phrases they found unclear. Ask them to explain a blocked task, an empty desk, a concession and the difference between a marginal and joint estimate without hints. Have a fluent project-management reviewer check the language in both flows, including CSV and charter exports. Record observations before making usability claims.
