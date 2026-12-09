/** Price list and tier types, and the same list-price maths as the backend (src/modules/pricing/pricing.ts). */
import { t } from "./i18n";

export const UNIT_KEYS = ["users", "teachers", "gb", "uploads", "hours"] as const;
export type UnitKey = (typeof UNIT_KEYS)[number];
export type Units = Record<UnitKey, number>;

/** Name and hint of a unit, in the portal's language. */
export const unitLabel = (k: UnitKey) => ({ name: t(`unit.${k}`), hint: t(`unit.${k}.hint`) });

export interface Named { name_la: string; name_en: string }
export interface Option extends Named { key: string; choices: (Named & { price: number })[] }
export interface PriceList {
  /** One-time platform fee, the same for every tier. */
  base: number;
  included: Units;
  unit_prices: Units;
  options: Option[];
  day_rate: number;
  care_pct: number;
  yearly_months: number;
}
export interface TierInput extends Named {
  suits_la: string | null;
  suits_en: string | null;
  limits: Units;
  options: Record<string, number>;
  price: number;
  recommended: boolean;
  /** No fixed price: calculated per school and typed in when the plan is assigned. */
  custom: boolean;
}
export interface Tier extends TierInput { id: string; sort: number; archived_at: string | null; schools: number }
export interface PricingData { list: PriceList; updated_at: string | null; tiers: Tier[]; defaults: PriceList }
export interface SchoolPlan {
  tier_id: string | null;
  billing: "monthly" | "yearly";
  starts_at: string | null;
  ends_at: string | null;
  assigned_at?: string;
  snapshot: { tier_name_en: string; tier_name_la: string; monthly: number; yearly: number; yearly_months: number; list_price: number; platform_fee?: number; limits: Units; custom?: boolean };
}

export function listPrice(p: PriceList, t: Pick<TierInput, "limits" | "options">) {
  const extras = UNIT_KEYS.reduce((s, k) => s + Math.max(0, (t.limits[k] || 0) - p.included[k]) * p.unit_prices[k], 0);
  const options = p.options.reduce((s, o) => s + (o.choices[t.options[o.key] ?? 0]?.price ?? 0), 0);
  const sum = extras + options; // per month; the platform fee (base) is paid once
  return { base: p.base, extras, options, sum };
}

export const kip = (n: number) => `${Math.round(n).toLocaleString("en-US")} ₭`;
export const num = (n: number) => Math.round(n).toLocaleString("en-US");

/** "12%" saving of the tier price against its list price, or null when the tier costs more. */
export const saving = (list: number, price: number) => (list > 0 && price < list ? Math.round(((list - price) / list) * 100) : null);

/** Today in Vientiane, YYYY-MM-DD: the day contract end dates are compared with. */
export const todayLa = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Vientiane", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** Whole days from today to `day` (negative once it has passed). */
export const daysUntil = (day: string) => Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${todayLa()}T00:00:00Z`)) / 86_400_000);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const addMonths = (d: string, months: number) => {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  const idx = y * 12 + (m - 1) + months;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
};
/** The term a renewal adds (same rule as the backend: back-to-back while running, else from today). */
export function renewTerm(endsAt: string | null, billing: "monthly" | "yearly") {
  const now = todayLa();
  const start = endsAt && endsAt >= now ? addDays(endsAt, 1) : now;
  return { start, end: addDays(addMonths(start, billing === "yearly" ? 12 : 1), -1) };
}
