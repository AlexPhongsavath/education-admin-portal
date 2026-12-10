import { X } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "./api";
import { getLocale, setLocale, t } from "./i18n";

export function Modal({ title, children, foot, onClose, small }: { title: string; children: ReactNode; foot: ReactNode; onClose: () => void; small?: boolean }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className={`modal${small ? "" : " wide"}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label={t("common.close")}><X size={20} /></button></div>
        <div className="modal-body">{children}</div>
        <div className="modal-foot">{foot}</div>
      </div>
    </div>
  );
}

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
