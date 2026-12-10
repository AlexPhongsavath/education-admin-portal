/** Calls to /api/platform/* with the portal's own sign-in token (separate from school accounts). */
const KEY = "edu.portal.token";
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
let onUnauthorized: () => void = () => undefined;
export function setUnauthorized(fn: () => void): void {
  onUnauthorized = fn;
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`/api/platform${path}`, { method: init.method ?? (init.body !== undefined ? "POST" : "GET"), headers, body: init.body !== undefined ? JSON.stringify(init.body) : undefined });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: { message: string } } | null;
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data?.error?.message ?? `HTTP ${res.status}`);
  }
  return data as T;
}

export interface Admin { id: string; email: string; name: string; role: "owner" | "viewer" | string; base_domain: string }
export interface Tenant {
  id: string;
  slug: string;
  name_la: string;
  name_en: string;
  status: "active" | "suspended";
  plan_note: string | null;
  created_at: string;
  domains: string[];
  users: number;
  classes: number;
  bytes: number;
  last_login: string | null;
  plan: string | null;
  ends_at: string | null;
  url: string;
  logo_url: string | null;
}
export interface Overview {
  tenants: { n: number; active: number };
  totals: { bytes: number; files: number; users: number };
  ops: { classA: number; classB: number } | null;
  cost: { storage: number; class_a: number; class_b: number; total: number };
}
export const fmtSize = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : n > 0 ? `${Math.max(1, Math.round(n / 1024))} KB` : "0");
export { fmtDate } from "./i18n";
export interface SchoolAdmin {
  id: string;
  login_id: string;
  email: string | null;
  name_la: string;
  name_en: string;
  status: "active" | "inactive";
  must_change_password: number;
  locked_until_ms: number | null;
  last_login_at: string | null;
  created_at: string;
}
