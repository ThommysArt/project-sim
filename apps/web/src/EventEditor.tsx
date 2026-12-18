import {
  effectsSchema,
  minorUnits,
  type ProjectEvent,
  type TaskRow,
  type Effects,
} from "@aspen/core";

type Props = {
  rules: ProjectEvent[];
  setRules: (rules: ProjectEvent[]) => void;
  rows: TaskRow[];
  currency: string;
  scale: number;
};
function response(title: string) {
  return {
    id: crypto.randomUUID(),
    title,
    description: "",
    effects: effectsSchema.parse({}),
  };
}
export function EventEditor({ rules, setRules, rows, currency, scale }: Props) {
  const tasks = rows.filter((r) => r.id);
  const choices = tasks.map((r, i) => (
    <option key={i} value={r.id}>
      {r.name} ({r.id})
    </option>
  ));
  return (
    <section id="case-events">
      <h3 className="subheading">Events and responses</h3>
      <p>
        Events pause work before the selected activity. Use negative adjustments
        for savings or shorter work. Update the wording when changing a rule.
      </p>
      {rules.map((event, i) => {
        const change = (edit: (e: ProjectEvent) => void) => {
          const copy = structuredClone(rules);
          edit(copy[i]);
          setRules(copy);
        };
        return (
          <details key={event.id} className="decision-effects">
            <summary>
              {event.title} · {event.options.length} responses
            </summary>
            <div className="project-fields rule-fields">
              <label>
                Event name
                <input
                  value={event.title}
                  onChange={(e) => change((v) => (v.title = e.target.value))}
                />
              </label>
              <label>
                Before activity
                <select
                  value={event.taskId}
                  onChange={(e) => change((v) => (v.taskId = e.target.value))}
                >
                  {choices}
                </select>
              </label>
              <label>
                Category
                <input
                  value={event.category}
                  onChange={(e) => change((v) => (v.category = e.target.value))}
                />
              </label>
            </div>
            <label className="description-field">
              Situation
              <textarea
                value={event.description}
                onChange={(e) =>
                  change((v) => (v.description = e.target.value))
                }
              />
            </label>
            {event.options.map((o, j) => {
              const update = (
                edit: (item: ProjectEvent["options"][number]) => void,
              ) => change((v) => edit(v.options[j]));
              const effects = (value: Effects, risk = false) => {
                const apply = (edit: (fx: Effects) => void) =>
                  update((item) =>
                    edit(risk ? item.risk!.effects : item.effects),
                  );
                return (
                  <>
                    <label>
                      Direct payment ({currency})
                      <input
                        type="number"
                        min="0"
                        step={1 / scale}
                        value={value.immediateCostCents / scale}
                        onChange={(e) =>
                          apply(
                            (f) =>
                              (f.immediateCostCents = minorUnits(
                                Number(e.target.value),
                                scale,
                              )),
                          )
                        }
                      />
                    </label>
                    {value.taskChanges.map((c, k) => (
                      <div className="project-fields rule-fields" key={k}>
                        <label>
                          Affected work
                          <select
                            value={c.taskId}
                            onChange={(e) =>
                              apply(
                                (f) =>
                                  (f.taskChanges[k].taskId = e.target.value),
                              )
                            }
                          >
                            {choices}
                          </select>
                        </label>
                        <label>
                          Days ±
                          <input
                            type="number"
                            value={c.durationDelta}
                            onChange={(e) =>
                              apply(
                                (f) =>
                                  (f.taskChanges[k].durationDelta = Number(
                                    e.target.value,
                                  )),
                              )
                            }
                          />
                        </label>
                        <label>
                          Cost ± ({currency})
                          <input
                            type="number"
                            step={1 / scale}
                            value={c.costDeltaCents / scale}
                            onChange={(e) =>
                              apply(
                                (f) =>
                                  (f.taskChanges[k].costDeltaCents = minorUnits(
                                    Number(e.target.value),
                                    scale,
                                  )),
                              )
                            }
                          />
                        </label>
                        <label>
                          Wait days
                          <input
                            type="number"
                            min="0"
                            value={c.waitDays}
                            onChange={(e) =>
                              apply(
                                (f) =>
                                  (f.taskChanges[k].waitDays = Number(
                                    e.target.value,
                                  )),
                              )
                            }
                          />
                        </label>
                        <button
                          className="text-button"
                          onClick={() =>
                            apply((f) => f.taskChanges.splice(k, 1))
                          }
                        >
                          Remove change
                        </button>
                      </div>
                    ))}
                    {!!tasks.length && !o.reserveEarly && (
                      <button
                        className="text-button"
                        onClick={() =>
                          apply((f) =>
                            f.taskChanges.push({
                              taskId: event.taskId,
                              durationDelta: 0,
                              costDeltaCents: 0,
                              waitDays: 0,
                            }),
                          )
                        }
                      >
                        Add activity change
                      </button>
                    )}
                    {(value.addTasks.length > 0 ||
                      value.acceptanceChange ||
                      value.taskChanges.some((c) => c.predecessors) ||
                      o.exposure) && (
                      <p>
                        Additional activities, links, approvals and warranty
                        rules are preserved. Edit those in Advanced JSON.
                      </p>
                    )}
                  </>
                );
              };
              return (
                <fieldset key={o.id}>
                  <legend>Response {j + 1}</legend>
                  <label>
                    Response name
                    <input
                      value={o.title}
                      onChange={(e) =>
                        update((v) => (v.title = e.target.value))
                      }
                    />
                  </label>
                  <label>
                    Explanation
                    <textarea
                      value={o.description}
                      onChange={(e) =>
                        update((v) => (v.description = e.target.value))
                      }
                    />
                  </label>
                  {effects(o.effects)}
                  {o.risk ? (
                    <>
                      <h4>Conditional consequence</h4>
                      <label>
                        Probability (%)
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          value={Number((o.risk.probability * 100).toFixed(6))}
                          onChange={(e) =>
                            update(
                              (v) =>
                                (v.risk!.probability =
                                  Number(e.target.value) / 100),
                            )
                          }
                        />
                      </label>
                      <label>
                        Apply before
                        <select
                          value={o.risk.atTaskId ?? ""}
                          onChange={(e) =>
                            update((v) => {
                              if (e.target.value)
                                v.risk!.atTaskId = e.target.value;
                              else delete v.risk!.atTaskId;
                            })
                          }
                        >
                          <option value="">Immediately</option>
                          {choices}
                        </select>
                      </label>
                      <label>
                        Outcome
                        <textarea
                          value={o.risk.description}
                          onChange={(e) =>
                            update(
                              (v) => (v.risk!.description = e.target.value),
                            )
                          }
                        />
                      </label>
                      {effects(o.risk.effects, true)}
                      <button
                        className="text-button"
                        onClick={() => update((v) => delete v.risk)}
                      >
                        Remove risk
                      </button>
                    </>
                  ) : (
                    !o.reserveEarly && (
                      <button
                        className="text-button"
                        onClick={() =>
                          update(
                            (v) =>
                              (v.risk = {
                                probability: 0.25,
                                description: "",
                                effects: effectsSchema.parse({}),
                              }),
                          )
                        }
                      >
                        Add conditional risk
                      </button>
                    )
                  )}
                  {event.options.length > 2 && (
                    <button
                      className="text-button"
                      onClick={() => change((v) => v.options.splice(j, 1))}
                    >
                      Remove response
                    </button>
                  )}
                </fieldset>
              );
            })}
            <button
              className="secondary-button"
              onClick={() =>
                change((v) => v.options.push(response("New response")))
              }
            >
              Add response
            </button>
            <button
              className="text-button"
              onClick={() => setRules(rules.filter((r) => r !== event))}
            >
              Remove event
            </button>
          </details>
        );
      })}
      <button
        className="secondary-button"
        disabled={!tasks.length}
        onClick={() =>
          setRules([
            ...rules,
            {
              id: crypto.randomUUID(),
              title: "New event",
              category: "Delivery",
              description: "",
              taskId: tasks[0].id,
              options: [response("Option A"), response("Option B")],
            },
          ])
        }
      >
        Add event
      </button>
    </section>
  );
}
