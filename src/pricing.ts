/** Price list and tier types, and the same list-price maths as the backend (src/modules/pricing/pricing.ts). */
export const UNIT_KEYS = ["users", "teachers", "gb", "uploads", "hours"] as const;
export type UnitKey = (typeof UNIT_KEYS)[number];
export type Units = Record<UnitKey, number>;

export const UNIT_LABEL: Record<UnitKey, { name: string; hint: string }> = {
  users: { name: "Users", hint: "students and staff" },
  teachers: { name: "Teacher / editor accounts", hint: "" },
  gb: { name: "Storage (GB)", hint: "files and uploaded video" },
  uploads: { name: "Video uploads per month", hint: "YouTube / Drive links are free" },
  hours: { name: "Support hours per month", hint: "" },
};

export interface Named { name_la: string; name_en: string }
export interface Option extends Named { key: string; choices: (Named & { price: number })[] }
export interface Feature extends Named { key: string; desc_la: string; desc_en: string; price: number }
export interface PriceList {
  base: number;
  min: number;
  included: Units;
  unit_prices: Units;
  options: Option[];
  features: Feature[];
  implementation: number;
  day_rate: number;
  care_pct: number;
  yearly_months: number;
}
export interface TierInput extends Named {
  suits_la: string | null;
  suits_en: string | null;
  limits: Units;
  options: Record<string, number>;
  features: string[];
  price: number;
  recommended: boolean;
}
export interface Tier extends TierInput { id: string; sort: number; archived_at: string | null; schools: number }
export interface PricingData { list: PriceList; updated_at: string | null; tiers: Tier[]; defaults: PriceList }
export interface SchoolPlan {
  tier_id: string | null;
  billing: "monthly" | "yearly";
  starts_at: string | null;
  assigned_at?: string;
  snapshot: { tier_name_en: string; tier_name_la: string; monthly: number; yearly: number; yearly_months: number; list_price: number; limits: Units; features: string[] };
}

export function listPrice(p: PriceList, t: Pick<TierInput, "limits" | "options" | "features">) {
  const extras = UNIT_KEYS.reduce((s, k) => s + Math.max(0, (t.limits[k] || 0) - p.included[k]) * p.unit_prices[k], 0);
  const options = p.options.reduce((s, o) => s + (o.choices[t.options[o.key] ?? 0]?.price ?? 0), 0);
  const features = p.features.filter((f) => t.features.includes(f.key)).reduce((s, f) => s + f.price, 0);
  const sum = p.base + extras + options + features;
  return { base: p.base, extras, options, features, sum, monthly: Math.max(p.min, sum) };
}

export const kip = (n: number) => `${Math.round(n).toLocaleString("en-US")} ₭`;
export const num = (n: number) => Math.round(n).toLocaleString("en-US");

/** "12%" saving of the tier price against its list price, or null when the tier costs more. */
export const saving = (list: number, price: number) => (list > 0 && price < list ? Math.round(((list - price) / list) * 100) : null);
