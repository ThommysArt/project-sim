# ASPEn case proposals for review

Status: approved by the project owner for prototype implementation on 25 November 2026. These are authored teaching cases, not real project records. The durations, costs, capacities and probabilities below are approved teaching assumptions. The supplied charter requires three realistic cases but does not supply their data. Domain validation remains necessary before describing these cases as validated realistic examples.

## Shared proposed rules

- Durations use whole working days, Monday through Friday, without holidays. No calendar start date has been chosen.
- Each listed resource has capacity for one activity per working day. Parallel activities require different resources. Work starts on the first available day after all predecessors finish.
- Costs are fixed work-package estimates in EUR, charged evenly over productive days. Waiting adds delay but no idle wages or overhead in this first teaching model. Event costs are additional. This simplification needs review.
- Budgets include contingency. Unused contingency is not expenditure. Finishing late does not stop a run; it appears in the results.
- Baselines below exclude disruptions. Each case initially has one specified teaching event. Additional events need separate review.
- The replay stores the case version, event parameters, random seed and decisions. Approved events are frozen for a comparison so both decision paths face the same disruption.
- Quality is measured through required checks passed, omitted checks and defects discovered or escaped. No unexplained overall quality percentage is proposed.

## Case 1 Sensor prototype delivery

Deliver an environmental sensor prototype and an acceptance record. Practice managing a supplier delay when hardware and firmware proceed in parallel.

Proposed deadline: end of working day 20. Budget ceiling: EUR 8,000. Undisrupted baseline: 18 working days and EUR 6,800.

| ID | Activity | Days | Predecessors | Resource | Cost EUR |
| --- | --- | ---: | --- | --- | ---: |
| A | Agree requirements and acceptance checks | 2 | None | Analyst | 400 |
| B | Design electronics | 3 | A | Engineer | 900 |
| C | Obtain components | 5 | A | Buyer | 1,800 |
| D | Implement firmware | 5 | B | Developer | 1,500 |
| E | Assemble prototype | 3 | C, D | Technician | 900 |
| F | Run functional and calibration checks | 3 | E | Engineer and technician | 900 |
| G | Complete customer acceptance | 2 | F | Analyst | 400 |

Revision for issue #18 (15 December 2026): component specifications are agreed during requirements. Procurement starts after A, overlapping electronics design; firmware still requires completed design. Assembly still requires both procurement and firmware, calibration requires assembly, and acceptance requires calibration. This gives procurement three working days of float without shortening any work package. Saved runs and replays retain their original case snapshot.

The procurement duration includes supplier lead time. Reserving the buyer for that whole period is a deliberate first-version simplification.

At the start of C, the supplier announces an additional four working days. Stop calendar advancement for a decision before C progresses.

- Accept the delay. Add four days to C, with no direct cost increment. Expected finish: day 19 at EUR 6,800.
- Expedite the shipment. Pay EUR 600 and reduce the additional delay to one day. Expected finish: day 18 at EUR 7,400.
- Use a substitute component. Pay EUR 250, retain C's original duration and add one day to F for compatibility checks. The substitute has a proposed 20% chance of failing those checks. Failure adds two days of rework and EUR 400, followed by a required successful check. Expected finish without failure: day 19 at EUR 7,050. With failure: day 21 at EUR 7,450.

The 20% is an exercise parameter, not a supplier reliability statistic. The seeded outcome is fixed when the event is created. A failed check cannot silently count as acceptance.

## Case 2 Small service data migration

Move a small internal service to a replacement data store. Practice balancing specialist availability, verification effort and escaped defects.

Proposed deadline: end of working day 19. Budget ceiling: EUR 6,500. Undisrupted baseline: 17 working days and EUR 5,100.

| ID | Activity | Days | Predecessors | Resource | Cost EUR |
| --- | --- | ---: | --- | --- | ---: |
| A | Audit data and agree acceptance checks | 2 | None | Analyst | 400 |
| B | Define transformation mappings | 3 | A | Developer | 900 |
| C | Prepare sandbox | 2 | A | Platform engineer | 600 |
| D | Build migration scripts | 4 | B, C | Developer | 1,200 |
| E | Integrate with the service | 3 | D | Developer | 900 |
| F | Verify migrated data | 4 | E | Tester | 800 |
| G | Cut over and confirm operation | 1 | F | Platform engineer | 300 |

At the start of D, the developer becomes unavailable for two working days. The exercise also introduces one known-to-the-engine mapping defect into D's output, hidden from the player until checks expose it.

- Wait for the developer and retain full verification. Add two waiting days before D. Full verification detects and corrects the seeded defect within its four-day allocation. Expected finish: day 19 at EUR 5,100.
- Hire temporary cover for the absence. Pay EUR 700, preserve the original schedule and retain full verification. Expected finish: day 17 at EUR 5,800.
- Wait, then shorten verification from four days to two. Verification costs EUR 400 rather than EUR 800. Proposed defect detection probability: 50%. If detected, correction fits within this allocation. If missed, cutover exposes the defect and mandatory recovery adds three working days, EUR 900 and one escaped defect to the report. Finish if detected: day 17 at EUR 4,700. Finish if missed: day 20 at EUR 5,600.

The seeded defect and detection probabilities are teaching assumptions. Full verification's guaranteed detection applies only to this defined exercise defect, not to software testing in general. Temporary cover is assumed productive immediately. The reports must retain the escaped defect even after successful recovery.

## Case 3 Laboratory workstation installation

Install and certify a small laboratory workstation. Practice resource bottlenecks and mandatory safety work with a shared technician.

Proposed deadline: end of working day 18. Budget ceiling: EUR 7,500. Undisrupted baseline: 16 working days and EUR 6,400.

| ID | Activity | Days | Predecessors | Resource | Cost EUR |
| --- | --- | ---: | --- | --- | ---: |
| A | Survey the room | 2 | None | Engineer | 600 |
| B | Approve installation layout | 3 | A | Engineer | 900 |
| C | Obtain workstation equipment | 4 | B | Buyer | 2,000 |
| D | Prepare the room | 3 | B | Technician | 900 |
| E | Install equipment | 3 | C, D | Technician | 900 |
| F | Calibrate equipment | 2 | E | Engineer | 600 |
| G | Complete safety inspection | 2 | F | Inspector | 500 |

At the start of D, an electrical issue creates mandatory rewiring activity R. R follows D, and E now requires C and R. Safety inspection cannot be skipped.

- Use the existing technician. R needs three days and EUR 900. Expected finish: day 18 at EUR 7,300.
- Hire an external electrician. R needs one day and EUR 1,200. Expected finish: day 16 at EUR 7,600, above budget by EUR 100.
- Arrange an extended shift with the existing technician. R needs two days and EUR 1,100. Expected finish: day 17 at EUR 7,500. No extra reliability effect is assumed without a reviewed fatigue model.

The resource constraint is explicit: the existing technician cannot prepare the room, rewire it and install equipment simultaneously. Procurement can continue while room work proceeds. Different rewiring choices affect the join between these two branches.

## Implementation notes

The project owner approved these case subjects and stated assumptions for the prototype on 25 November 2026. The app maps activities to operational stations in the Aster Works workshop. Room assignments are visible and editable in the case definition; they do not alter duration, cost or resource calculations.
