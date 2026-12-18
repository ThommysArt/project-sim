import { useState } from "react";
import { currencies } from "@aspen/core";
import { regions, setLanguage, useLanguage } from "./locale";
export function Preferences() {
  const language = useLanguage();
  const [region, setRegion] = useState(
    localStorage.getItem("aspen.region") || "",
  );
  const [currency, setCurrency] = useState(
    localStorage.getItem("aspen.currency") || "",
  );
  const names = new Intl.DisplayNames([language], { type: "region" });
  return (
    <section className="learning">
      <div className="lesson-fields">
        <label>
          Language
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
        <label>
          Region
          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              localStorage.setItem("aspen.region", e.target.value);
            }}
          >
            <option value="">Choose region</option>
            {Object.keys(regions).map((r) => (
              <option key={r} value={r}>
                {names.of(r)}
              </option>
            ))}
          </select>
        </label>
        <label>
          New project currency
          <select
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              localStorage.setItem("aspen.currency", e.target.value);
            }}
          >
            <option value="">Suggested · {regions[region] ?? "EUR"}</option>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <small>
        Confirm the currency when creating a project. Existing amounts and
        working days stay unchanged.
      </small>
    </section>
  );
}
