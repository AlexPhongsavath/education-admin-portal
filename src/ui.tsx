import type { ReactNode } from "react";
import { ApiError } from "./api";
import { getLocale, setLocale, t } from "./i18n";

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : t("common.error"));

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span className="label">{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>;
}

/** ລາວ | EN switch; the choice is kept in this browser. */
export function LangSwitch() {
  const loc = getLocale();
  return (
    <div className="seg p-seg" role="group" aria-label={t("lang.switch")}>
      <button type="button" aria-pressed={loc === "lo"} onClick={() => setLocale("lo")} lang="lo">ລາວ</button>
      <button type="button" aria-pressed={loc === "en"} onClick={() => setLocale("en")} lang="en">EN</button>
    </div>
  );
}
