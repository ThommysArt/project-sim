# Project simulation guide

## Office and availability

The office uses the frozen case’s station assignments, resource capacities, decision categories and potential added activities. Room identifiers are stable across languages. Procurement handles suppliers. A room needed only for a later branch is labelled Reserved. Imported roles default to the general workspace at project control. Authors should review the Station column. A colleague is the contact for a station. The seat count in Resources is authoritative.

The office previews staffing for the next working day. Open **Resources → Schedule availability**. Dates include the first affected day and exclude the return day. Manually approved qualified cover replaces affected seats immediately with no additional cost or onboarding time. Priced case decisions retain their stated costs. Continue active work applies only to tasks explicitly marked independent after start. Other affected work pauses and new starts require available capacity. Partially available pools allocate active work in case order. Remote work is eligible for all current activities. Short breaks retain full capacity in the whole-day model.

For an unknown return, the engine stops for review after the first affected working day. Forecasts assume a return at that review. Analysis is unavailable until a return is confirmed. Use **Confirm return next day** in Resources. The simulation never infers an absence from a closed browser. Local and hosted replays carry over user-entered intervals. Events create their own intervals from the replay’s decisions. Older runs without intervals retain their original schedule.

## Completion and comparison

The final advance saves the simulation before presenting the summary. Skip the entrance animation or use reduced motion. The summary remains in Reports. Effects are ranked by absolute cost change divided by the budget plus absolute change in forecast finish divided by the deadline. The comparison selector requires matching case ID, seed and currency.

## Language, region and money

Settings offers English and Français. The project decision panel can switch languages without resetting the response or approval. Teaching text is translated at presentation time. Historical entries use the stored event, option and activity identifiers. The original run in the JSON export is retained for audit alongside localized history. Unknown strings fall back to their English source. The French catalogs are stored beside the web components. Run the tests after changing teaching content to detect missing translations.

Region suggests the currency of new projects only. Existing and imported project currencies take precedence. A saved preference overrides a region suggestion. With neither, the suggestion is EUR. New projects use EUR, USD, CAD, GBP, CHF, AUD, INR or NGN. Each uses 100 minor units per major unit. Input ties round away from zero. Activity costs accrue by rounding cumulative productive effort down to whole minor units until the final day. Old saves retain their stored hundredths. There is no conversion or IP lookup.

## Exercise-model estimate

In Reports, select a future response for each unresolved event, a separate analysis seed and trial count. The first listed response is the initial policy. Approvals are assumed granted in the hypothetical trials. Observed effects stay fixed. Only unobserved, defined risks are sampled. A trial uses a common seed and event-specific draws, so repeating it with a different policy keeps shared risk samples matched. The worker receives a copy with the live seed and hidden deferred effects removed.

Deadline and budget use inclusive limits. Original acceptance requires all checks met. Amended acceptance also admits recorded concessions. Each joint result counts trials passing all three criteria together. The 95% Wilson interval covers sampling uncertainty under these assumptions. No distributions are inferred for durations. There are no industry or correlated risk estimates. Post-delivery warranty exposure is excluded. A closed run reports actual achievement.

## Classroom validation still required

Ask a French-speaking and an English-speaking learner to use the same seed independently. Record their chosen actions, resulting day, cost, acceptance and any phrases they found unclear. Ask them to explain a blocked task, an empty desk, a concession and the difference between a marginal and joint estimate without hints. Have a fluent project-management reviewer check the language in both flows, including CSV and charter exports. Record observations before making usability claims.
