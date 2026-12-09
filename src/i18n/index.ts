/** Portal language: Lao first, English one tap away. Switching reloads so every label rebuilds. */
import { en, type Key } from "./en";
import { lo } from "./lo";

export type { Key };
export type Locale = "lo" | "en";
const KEY = "edu.portal.locale";

function read(): Locale {
  try {
    const v = localStorage.getItem(KEY);
    return v === "en" || v === "lo" ? v : "lo";
  } catch {
    return "lo";
  }
}
const current: Locale = read();
export const getLocale = (): Locale => current;

export function setLocale(next: Locale): void {
  if (next === current) return;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* private window */
  }
  window.location.reload();
}

/** `t("key", {n: 3})`: Lao or English; an empty Lao string falls back to English. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const text = (current === "lo" ? lo[key] : en[key]) || (en[key] ?? key);
  return vars ? text.replace(/\{(\w+)\}/g, (w, n: string) => (n in vars ? String(vars[n]) : w)) : text;
}

/** The Lao or English field of bilingual data: L(tier, "name") → tier.name_la / tier.name_en. */
export function L(obj: object | null | undefined, field: string): string {
  if (!obj) return "";
  const o = obj as Record<string, unknown>;
  const la = (o[`${field}_la`] as string | null | undefined) ?? "";
  const en = (o[`${field}_en`] as string | null | undefined) ?? "";
  return current === "lo" ? la || en : en || la;
}
/** The other language's field, for the small second line under a name. */
export function L2(obj: object | null | undefined, field: string): string {
  if (!obj) return "";
  const o = obj as Record<string, unknown>;
  return ((current === "lo" ? o[`${field}_en`] : o[`${field}_la`]) as string | null | undefined) ?? "";
}
/** `lang` attribute for text in the chosen / the other language. */
export const lang1 = (): Locale => current;
export const lang2 = (): Locale => (current === "lo" ? "en" : "lo");

const LAO_MONTHS = ["ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ", "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ"];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "14 ທັນວາ 2026" / "14 Dec 2026", optionally with HH:MM. Lao months written here: not every browser ships Lao date data. */
export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "–";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const s = `${d.getDate()} ${(current === "lo" ? LAO_MONTHS : EN_MONTHS)[d.getMonth()]} ${d.getFullYear()}`;
  return withTime ? `${s}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : s;
}
