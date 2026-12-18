import { memo, useMemo, useState } from "react";
import { currencies } from "@aspen/core";
import { regions, setLanguage, useLanguage } from "./locale";
export const CurrencyOptions = memo(function CurrencyOptions({
  current,
}: {
  current?: string;
}) {
  const language = useLanguage();
  const names = new Intl.DisplayNames([language], { type: "currency" });
  const codes =
    current && !currencies.includes(current)
      ? [current, ...currencies]
      : currencies;
  return (
    <>
      {codes.map((code) => {
        const name = names.of(code);
        return (
          <option key={code} value={code} translate="no">
            {name && name !== code ? code + " · " + name : code}
          </option>
        );
      })}
    </>
  );
});
export function Preferences() {
  const language = useLanguage();
  const [region, setRegion] = useState(
    localStorage.getItem("aspen.region") || "",
  );
  const [currency, setCurrency] = useState(
    localStorage.getItem("aspen.currency") || "",
  );
  const options = useMemo(() => {
    const names = new Intl.DisplayNames([language], { type: "region" });
    const sorter = new Intl.Collator(language);
    return Object.keys(regions)
      .map((code) => ({ code, name: names.of(code) ?? code }))
      .sort((a, b) => sorter.compare(a.name, b.name));
  }, [language]);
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
            {options.map(({ code, name }) => (
              <option key={code} value={code} translate="no">
                {name}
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
            <CurrencyOptions />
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
