import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, CircleAlert, Copy, DollarSign, ExternalLink, GraduationCap, Globe, HardDrive, KeyRound, LogOut, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { errText, Field } from "./ui";
import { PricingPage } from "./Pricing";
import { kip, type PricingData, type SchoolPlan } from "./pricing";
import { api, ApiError, fmtDate, fmtSize, getToken, setToken, setUnauthorized, type Admin, type Overview, type Tenant } from "./api";

const newPin = () => String(Math.floor(100000 + Math.random() * 900000));
const PRESETS = ["#7a1f2e", "#1f3a68", "#1f5a3d", "#0f6b6b", "#5b2a6e", "#a2462b", "#1f6aa5", "#3a3f44"];

export function App() {
  const qc = useQueryClient();
  const [token, setTok] = useState(getToken());
  const signOut = () => (setToken(null), setTok(null), qc.clear());
  useEffect(() => {
    setUnauthorized(signOut);
  });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Admin>("/me"), enabled: !!token });
  if (!token) return <Login onIn={(t) => (setToken(t), setTok(t))} />;
  if (me.isPending) return null;
  if (!me.data) return <Login onIn={(t) => (setToken(t), setTok(t))} />;
  return <Portal me={me.data} onSignOut={signOut} />;
}

function Login({ onIn }: { onIn: (token: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const m = useMutation({ mutationFn: () => api<{ token: string }>("/login", { body: { email, password } }), onSuccess: (r) => onIn(r.token) });
  return (
    <div className="p-login">
      <form className="card stack" onSubmit={(e) => (e.preventDefault(), m.mutate())}>
        <div className="row"><span className="p-logo"><GraduationCap size={22} /></span><div className="p-title">Education platform<small>Admin portal</small></div></div>
        <p className="muted" style={{ margin: "8px 0 0" }}>For the team that runs the platform: create schools, set their web addresses, and follow usage.</p>
        {m.isError && <div className="alert danger" role="alert">{errText(m.error)}</div>}
        <div className="field"><label htmlFor="em">Email</label><input id="em" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
        <div className="field"><label htmlFor="pw">Password</label><input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <button className="btn btn-primary" style={{ width: "100%" }} disabled={m.isPending}>Sign in</button>
      </form>
    </div>
  );
}

function Portal({ me, onSignOut }: { me: Admin; onSignOut: () => void }) {
  const owner = me.role === "owner";
  const ov = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/overview") });
  const list = useQuery({ queryKey: ["tenants"], queryFn: () => api<Tenant[]>("/tenants") });
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState<"schools" | "pricing">(location.hash === "#pricing" ? "pricing" : "schools");
  const go = (p: "schools" | "pricing") => (setPage(p), history.replaceState(null, "", p === "pricing" ? "#pricing" : "#"));
  const rows = (list.data ?? []).filter((x) => !q || `${x.slug} ${x.name_en} ${x.name_la} ${x.domains.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const sel = list.data?.find((x) => x.id === open) ?? null;
  return (
    <>
      <header className="p-top">
        <div className="inner">
          <span className="p-logo"><GraduationCap size={22} /></span>
          <div className="p-title">Education platform<small>Admin portal · *.{me.base_domain}</small></div>
          <nav className="p-nav" aria-label="Sections" style={{ flex: 1, marginLeft: 16 }}>
            <button aria-current={page === "schools" ? "page" : undefined} onClick={() => go("schools")}>Schools</button>
            <button aria-current={page === "pricing" ? "page" : undefined} onClick={() => go("pricing")}>Plans and prices</button>
          </nav>
          <span className="muted" style={{ fontSize: 14 }}>{me.name} <span className="badge">{me.role}</span></span>
          <button className="icon-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={18} /></button>
        </div>
      </header>
      <main className="p-main">
        {page === "pricing" ? <PricingPage owner={owner} /> : <>
        <div className="kpis">
          <Kpi icon={<Building2 size={16} />} label="Schools" value={ov.data ? String(ov.data.tenants.n) : "–"} sub={ov.data ? `${ov.data.tenants.active ?? 0} active` : ""} />
          <Kpi icon={<Users size={16} />} label="Users, all schools" value={ov.data ? String(ov.data.totals.users) : "–"} />
          <Kpi icon={<HardDrive size={16} />} label="Storage, all schools" value={ov.data ? fmtSize(ov.data.totals.bytes) : "–"} sub={ov.data ? `${ov.data.totals.files} files` : ""} />
          <Kpi icon={<DollarSign size={16} />} label="R2 cost this month (est.)" value={ov.data ? `$${ov.data.cost.total.toFixed(2)}` : "–"} sub={ov.data?.ops ? `${(ov.data.ops.classA / 1e6).toFixed(2)}M writes · ${(ov.data.ops.classB / 1e6).toFixed(2)}M reads` : "Request counts after the first daily update"} />
        </div>
        <div className="page-title">
          <h1 style={{ fontSize: 24 }}>Schools</h1>
          <div className="row">
            <div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 14, top: 16 }} className="muted" /><input className="input" style={{ paddingLeft: 38, width: 260 }} placeholder="Search name or address" aria-label="Search schools" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            {owner && <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> New school</button>}
          </div>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>School</th><th>Web address</th><th className="num">Users</th><th className="num">Classes</th><th className="num">Storage</th><th>Plan</th><th>Last sign-in</th><th>Status</th></tr></thead>
            <tbody>
              {list.isLoading && <tr><td colSpan={8} className="muted">Loading…</td></tr>}
              {!list.isLoading && rows.length === 0 && <tr><td colSpan={8} className="muted">No schools yet.</td></tr>}
              {rows.map((x) => (
                <tr key={x.id} onClick={() => setOpen(x.id)} style={{ cursor: "pointer" }}>
                  <td><b>{x.name_en}</b><div className="muted" style={{ fontSize: 13 }} lang="lo">{x.name_la}</div></td>
                  <td><span className="mono">{x.slug}.{me.base_domain}</span>{x.domains.map((d) => <div key={d} className="mono muted">{d}</div>)}</td>
                  <td className="num">{x.users}</td><td className="num">{x.classes}</td><td className="num">{fmtSize(x.bytes)}</td>
                  <td>{x.plan ?? <span className="muted">None</span>}</td>
                  <td>{fmtDate(x.last_login)}</td>
                  <td>{x.status === "active" ? <span className="status-pill present">Active</span> : <span className="status-pill absent">Suspended</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>}
      </main>
      {creating && <CreateSchool base={me.base_domain} onClose={() => setCreating(false)} onCreated={(id) => (setCreating(false), setOpen(id))} />}
      {sel && <SchoolDrawer t={sel} owner={owner} base={me.base_domain} onClose={() => setOpen(null)} />}
    </>
  );
}

function Kpi({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
  return <div className="kpi"><div className="lab">{icon} {label}</div><div className="val">{value}</div>{sub && <div className="muted" style={{ fontSize: 13 }}>{sub}</div>}</div>;
}


interface SlugCheck {
  ok: boolean;
  reason: string | null;
  auto: boolean;
}

/** Checks the subdomain as the owner types: other schools, reserved names, and (in production) the Cloudflare zone shared with the POS. */
function useSlugCheck(slug: string) {
  const [debounced, setDebounced] = useState(slug);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(slug), 400);
    return () => clearTimeout(t);
  }, [slug]);
  const q = useQuery({
    queryKey: ["slug-check", debounced],
    queryFn: () => api<SlugCheck>(`/slug-check?slug=${encodeURIComponent(debounced)}`),
    enabled: debounced.length > 0,
    staleTime: 10_000,
  });
  return { ...q, settled: debounced === slug && !q.isFetching };
}

function SlugStatus({ slug, base, check }: { slug: string; base: string; check: ReturnType<typeof useSlugCheck> }) {
  if (!slug) return null;
  if (!check.settled || !check.data) return <span className="hint" aria-live="polite">Checking {slug}.{base}…</span>;
  return check.data.ok ? (
    <span className="hint" aria-live="polite" style={{ color: "var(--good)", display: "flex", gap: 6, alignItems: "center" }}>
      <Check size={16} aria-hidden /> {slug}.{base} is free{check.data.auto ? ". It will be connected to the school's site when you create it." : "."}
    </span>
  ) : (
    <span className="hint" role="alert" style={{ color: "var(--danger)", display: "flex", gap: 6, alignItems: "center" }}>
      <CircleAlert size={16} aria-hidden /> {check.data.reason}
    </span>
  );
}

function CreateSchool({ base, onClose, onCreated }: { base: string; onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ slug: "", name_la: "", name_en: "", brand: PRESETS[0]!, admin_login: "admin", admin_email: "", admin_pin: newPin(), plan_note: "" });
  const [done, setDone] = useState<Tenant | null>(null);
  const check = useSlugCheck(f.slug);
  const slugBlocked = !!f.slug && check.settled && check.data?.ok === false;
  const m = useMutation({
    mutationFn: () => api<Tenant>("/tenants", { body: { ...f, admin_email: f.admin_email || null, plan_note: f.plan_note || null } }),
    onSuccess: (x) => (void qc.invalidateQueries(), setDone(x)),
  });
  const submit = (e: FormEvent) => (e.preventDefault(), m.mutate());
  if (done) {
    const text = `Web address: https://${done.slug}.${base}/login\nAdmin ID: ${f.admin_login}\nTemporary PIN: ${f.admin_pin}`;
    return (
      <Modal title="School created" onClose={() => onCreated(done.id)} foot={<button className="btn btn-primary" onClick={() => onCreated(done.id)}>Done</button>}>
        <div className="alert good" style={{ marginBottom: 16 }}>{done.name_en} is ready. Send these sign-in details to the school's admin. The PIN is not shown again.</div>
        <pre className="mono panel" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{text}</pre>
        <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={16} /> Copy</button>
        <p className="muted" style={{ fontSize: 13 }}>At first sign-in they add an email, confirm it with a code, and choose a new password.</p>
      </Modal>
    );
  }
  return (
    <Modal title="New school" onClose={onClose} foot={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="new-f" disabled={m.isPending || slugBlocked}>Create school</button></>}>
      <form id="new-f" className="form-grid" onSubmit={submit}>
        {m.isError && <div className="full alert danger" role="alert">{errText(m.error)}</div>}
        <Field label="Name (Lao)"><input className="input" lang="lo" value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} required autoFocus /></Field>
        <Field label="Name (English)"><input className="input" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value, slug: f.slug || "" })} required /></Field>
        <div className="full">
          <Field label="Web address" hint="Lowercase letters, numbers and dashes. The name is checked against other schools and everything else on the domain.">
            <div className="row" style={{ gap: 0 }}><input className="input mono" style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }} value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} placeholder="surgery-nuhs" required /><span className="input mono" style={{ width: "auto", display: "flex", alignItems: "center", borderLeft: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, background: "var(--panel-2)", whiteSpace: "nowrap" }}>.{base}</span></div>
          </Field>
          <SlugStatus slug={f.slug} base={base} check={check} />
        </div>
        <div className="full field"><span className="label">Starting colour</span>
          <div className="row" role="radiogroup" aria-label="Starting colour">{PRESETS.map((c) => <button key={c} type="button" role="radio" aria-checked={f.brand === c} aria-label={c} onClick={() => setF({ ...f, brand: c })} style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: f.brand === c ? "3px solid var(--text)" : "3px solid transparent", outline: "2px solid var(--panel)", outlineOffset: -5, cursor: "pointer" }} />)}</div>
          <span className="hint">The school can change it later in its own settings.</span>
        </div>
        <Field label="First admin ID"><input className="input mono" value={f.admin_login} onChange={(e) => setF({ ...f, admin_login: e.target.value.toLowerCase() })} required /></Field>
        <Field label="Temporary PIN"><div className="row"><input className="input mono" value={f.admin_pin} onChange={(e) => setF({ ...f, admin_pin: e.target.value })} minLength={6} required /><button type="button" className="btn btn-outline btn-sm" onClick={() => setF({ ...f, admin_pin: newPin() })}>New</button></div></Field>
        <div className="full"><Field label="Admin email (optional)"><input className="input" type="email" value={f.admin_email} onChange={(e) => setF({ ...f, admin_email: e.target.value })} /></Field></div>
        <div className="full"><Field label="Plan / contract note (only you see this)"><textarea className="textarea" style={{ minHeight: 70 }} value={f.plan_note} onChange={(e) => setF({ ...f, plan_note: e.target.value })} placeholder="e.g. Base plan + 50 GB block, billed monthly from Jan 2027" /></Field></div>
      </form>
    </Modal>
  );
}

function SchoolDrawer({ t, owner, base, onClose }: { t: Tenant; owner: boolean; base: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name_la: t.name_la, name_en: t.name_en, status: t.status, plan_note: t.plan_note ?? "" });
  const [host, setHost] = useState("");
  const [reset, setReset] = useState({ login: "admin", pin: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["tenants"] });
  const save = useMutation({ mutationFn: () => api(`/tenants/${t.id}`, { method: "PUT", body: { ...f, plan_note: f.plan_note || null } }), onSuccess: () => (refresh(), void qc.invalidateQueries({ queryKey: ["overview"] }), setMsg("Saved.")) });
  const addDomain = useMutation({ mutationFn: () => api(`/tenants/${t.id}/domains`, { body: { host } }), onSuccess: () => (refresh(), setHost("")) });
  const delDomain = useMutation({ mutationFn: (h: string) => api(`/tenants/${t.id}/domains/${encodeURIComponent(h)}`, { method: "DELETE" }), onSuccess: refresh });
  const resetPin = useMutation({ mutationFn: (pin: string) => api(`/tenants/${t.id}/reset-admin`, { body: { login: reset.login, pin } }).then(() => pin), onSuccess: (pin) => setMsg(`New temporary PIN for ${reset.login}: ${pin}`) });
  const err = save.error ?? addDomain.error ?? delDomain.error ?? resetPin.error;
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer-r" role="dialog" aria-label={t.name_en}>
        <header>
          <div style={{ flex: 1, minWidth: 0 }}><h2 style={{ fontSize: 20 }}>{t.name_en}</h2><div className="muted" lang="lo">{t.name_la}</div></div>
          <a className="btn btn-outline btn-sm" href={t.url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open site</a>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        {(err || msg) && <section style={{ paddingBottom: 0, borderBottom: 0 }}>{err ? <div className="alert danger">{errText(err)}</div> : <div className="alert good">{msg}</div>}</section>}
        <section>
          <dl className="dl">
            <dt>Address</dt><dd className="mono">{t.slug}.{base}</dd>
            <dt>Created</dt><dd>{fmtDate(t.created_at)}</dd>
            <dt>Users</dt><dd>{t.users}</dd>
            <dt>Classes</dt><dd>{t.classes}</dd>
            <dt>Storage</dt><dd>{fmtSize(t.bytes)}</dd>
            <dt>Last sign-in</dt><dd>{fmtDate(t.last_login)}</dd>
          </dl>
        </section>
        <section>
          <h3>Details</h3>
          <fieldset disabled={!owner} className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <Field label="Name (Lao)"><input className="input" lang="lo" value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} /></Field>
            <Field label="Name (English)"><input className="input" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} /></Field>
            <Field label="Status" hint="A suspended school's site and sign-in stop working until you make it active again.">
              <select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Tenant["status"] })}><option value="active">Active</option><option value="suspended">Suspended</option></select>
            </Field>
            <Field label="Plan / contract note"><textarea className="textarea" style={{ minHeight: 70 }} value={f.plan_note} onChange={(e) => setF({ ...f, plan_note: e.target.value })} /></Field>
            <button className="btn btn-primary" type="button" onClick={() => (setMsg(null), save.mutate())} disabled={save.isPending}>Save</button>
          </fieldset>
        </section>
        <PlanSection tenantId={t.id} owner={owner} />
        <section>
          <h3 className="row" style={{ gap: 6 }}><Globe size={16} /> Custom domains</h3>
          {t.domains.length === 0 && <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>None. The school uses {t.slug}.{base}.</p>}
          {t.domains.map((d) => <div key={d} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--line)" }}><span className="mono">{d}</span>{owner && <button className="icon-btn" aria-label={`Remove ${d}`} onClick={() => delDomain.mutate(d)}><Trash2 size={16} /></button>}</div>)}
          {owner && <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => (e.preventDefault(), setMsg(null), addDomain.mutate())}><input className="input mono" value={host} onChange={(e) => setHost(e.target.value)} placeholder="im.example.edu.la" aria-label="Domain" /><button className="btn btn-outline" disabled={!host}>Add</button></form>}
          <p className="muted" style={{ fontSize: 13 }}>The school also points this domain to the platform in its DNS (CNAME). See DEPLOY.md.</p>
        </section>
        {owner && (
          <section>
            <h3 className="row" style={{ gap: 6 }}><KeyRound size={16} /> Locked-out admin</h3>
            <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>Gives the school's admin a new temporary PIN and unlocks the account.</p>
            <div className="row"><input className="input mono" value={reset.login} onChange={(e) => setReset({ ...reset, login: e.target.value })} aria-label="Admin ID" style={{ maxWidth: 200 }} /><button className="btn btn-outline" onClick={() => (setMsg(null), resetPin.mutate(newPin()))} disabled={!reset.login || resetPin.isPending}>Reset PIN</button></div>
          </section>
        )}
      </aside>
    </>
  );
}

/** The school's plan: pick a tier and billing; the tier's limits and price are copied as they are today. */
function PlanSection({ tenantId, owner }: { tenantId: string; owner: boolean }) {
  const qc = useQueryClient();
  const plan = useQuery({ queryKey: ["plan", tenantId], queryFn: () => api<SchoolPlan | null>(`/tenants/${tenantId}/plan`) });
  const pricing = useQuery({ queryKey: ["pricing"], queryFn: () => api<PricingData>("/pricing") });
  const [f, setF] = useState<{ tier_id: string; billing: "monthly" | "yearly"; starts_at: string } | null>(null);
  useEffect(() => {
    if (plan.isSuccess && !f) setF({ tier_id: plan.data?.tier_id ?? "", billing: plan.data?.billing ?? "monthly", starts_at: plan.data?.starts_at ?? "" });
  }, [plan.isSuccess, plan.data, f]);
  const assign = useMutation({
    mutationFn: () => api<SchoolPlan>(`/tenants/${tenantId}/plan`, { method: "PUT", body: { ...f, starts_at: f?.starts_at || null } }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["plan", tenantId] }), void qc.invalidateQueries({ queryKey: ["tenants"] }), void qc.invalidateQueries({ queryKey: ["pricing"] })),
  });
  const tiers = (pricing.data?.tiers ?? []).filter((x) => !x.archived_at);
  const cur = plan.data;
  const live = cur?.tier_id ? pricing.data?.tiers.find((x) => x.id === cur.tier_id) : undefined;
  const pick = tiers.find((x) => x.id === f?.tier_id);
  const months = pricing.data?.list.yearly_months ?? 10;
  return (
    <section>
      <h3>Plan</h3>
      {cur ? (
        <div className="alert info" style={{ marginBottom: 12 }}>
          <b>{cur.snapshot.tier_name_en}</b>, billed {cur.billing}: {cur.billing === "yearly" ? `${kip(cur.snapshot.yearly)} a year` : `${kip(cur.snapshot.monthly)} a month`}.
          {" "}Set {fmtDate(cur.assigned_at ?? null)}{cur.starts_at ? `, starts ${fmtDate(cur.starts_at)}` : ""}.
          {live && live.price !== cur.snapshot.monthly && <div style={{ marginTop: 6 }}>The tier now costs {kip(live.price)} a month. This school keeps {kip(cur.snapshot.monthly)} until you assign the plan again.</div>}
        </div>
      ) : plan.isSuccess && <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>No plan yet.</p>}
      {owner && f && (
        <div className="stack">
          <Field label="Tier">
            <select className="select" value={f.tier_id} onChange={(e) => setF({ ...f, tier_id: e.target.value })}>
              <option value="">Choose a tier…</option>
              {tiers.map((x) => <option key={x.id} value={x.id}>{x.name_en}: {kip(x.price)} a month</option>)}
            </select>
          </Field>
          <div className="form-grid">
            <Field label="Billing"><select className="select" value={f.billing} onChange={(e) => setF({ ...f, billing: e.target.value as "monthly" | "yearly" })}><option value="monthly">Monthly</option><option value="yearly">Yearly (pay {months} months)</option></select></Field>
            <Field label="Starts (optional)"><input className="input" type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
          </div>
          {pick && <p className="muted" style={{ fontSize: 14, margin: 0 }}>{pick.limits.users.toLocaleString("en-US")} users, {pick.limits.teachers} teachers, {pick.limits.gb} GB, {pick.limits.uploads} video uploads a month. {f.billing === "yearly" ? `${kip(pick.price * months)} a year.` : `${kip(pick.price)} a month.`}</p>}
          {assign.isError && <div className="alert danger">{errText(assign.error)}</div>}
          <button className="btn btn-primary" style={{ alignSelf: "start" }} disabled={!f.tier_id || assign.isPending} onClick={() => assign.mutate()}>{cur ? "Update plan" : "Assign plan"}</button>
        </div>
      )}
    </section>
  );
}

function Modal({ title, children, foot, onClose }: { title: string; children: ReactNode; foot: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        <div className="modal-body">{children}</div>
        <div className="modal-foot">{foot}</div>
      </div>
    </div>
  );
}
