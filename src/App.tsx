import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarClock, Check, CircleAlert, Copy, DollarSign, ExternalLink, GraduationCap, Globe, HardDrive, KeyRound, LogOut, PauseCircle, PlayCircle, Plus, Power, RefreshCw, Search, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { errText, Field, LangSwitch, Modal } from "./ui";
import { MenuSection, SectorPicker } from "./MenuPages";
import { PricingPage } from "./PricingPage";
import { TemplatesPage } from "./TemplatesPage";
import { daysUntil, kip, renewTerm, UNIT_KEYS, unitLabel, type PricingData, type SchoolPlan, type Units } from "./pricing";
import { api, fmtDate, fmtSize, getToken, setToken, setUnauthorized, type Admin, type Overview, type SchoolAdmin, type Tenant } from "./api";
import { getLocale, L, L2, lang1, lang2, t } from "./i18n";

const newPin = () => String(Math.floor(100000 + Math.random() * 900000));
const PRESETS = ["#7a1f2e", "#1f3a68", "#1f5a3d", "#0f6b6b", "#5b2a6e", "#a2462b", "#1f6aa5", "#3a3f44"];
const roleName = (r: string) => (r === "owner" ? t("role.owner") : r === "viewer" ? t("role.viewer") : r);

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
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
          <div className="row"><span className="p-logo"><GraduationCap size={22} /></span><div className="p-title">{t("app.title")}<small>{t("app.sub")}</small></div></div>
          <LangSwitch />
        </div>
        <p className="muted" style={{ margin: "8px 0 0" }}>{t("login.intro")}</p>
        {m.isError && <div className="alert danger" role="alert">{errText(m.error)}</div>}
        <div className="field"><label htmlFor="em">{t("login.email")}</label><input id="em" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
        <div className="field"><label htmlFor="pw">{t("login.password")}</label><input id="pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <button className="btn btn-primary" style={{ width: "100%" }} disabled={m.isPending}>{t("login.submit")}</button>
      </form>
    </div>
  );
}

const PAGES = ["schools", "pricing", "templates"] as const;
type Page = (typeof PAGES)[number];

function Portal({ me, onSignOut }: { me: Admin; onSignOut: () => void }) {
  const owner = me.role === "owner";
  const ov = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("/overview") });
  const list = useQuery({ queryKey: ["tenants"], queryFn: () => api<Tenant[]>("/tenants") });
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState<Page>(PAGES.find((p) => location.hash === `#${p}`) ?? "schools");
  const go = (p: Page) => (setPage(p), history.replaceState(null, "", p === "schools" ? "#" : `#${p}`));
  const rows = (list.data ?? []).filter((x) => !q || `${x.slug} ${x.name_en} ${x.name_la} ${x.domains.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const sel = list.data?.find((x) => x.id === open) ?? null;
  return (
    <>
      <header className="p-top">
        <div className="inner">
          <span className="p-logo"><GraduationCap size={22} /></span>
          <div className="p-title">{t("app.title")}<small>{t("app.subBase", { base: me.base_domain })}</small></div>
          <nav className="p-nav" aria-label={t("nav.sections")} style={{ flex: 1, marginLeft: 16 }}>
            <button aria-current={page === "schools" ? "page" : undefined} onClick={() => go("schools")}>{t("nav.schools")}</button>
            <button aria-current={page === "pricing" ? "page" : undefined} onClick={() => go("pricing")}>{t("nav.pricing")}</button>
            <button aria-current={page === "templates" ? "page" : undefined} onClick={() => go("templates")}>{t("nav.templates")}</button>
          </nav>
          <LangSwitch />
          <span className="muted" style={{ fontSize: 14 }}>{me.name} <span className="badge">{roleName(me.role)}</span></span>
          <button className="icon-btn" onClick={onSignOut} aria-label={t("nav.signOut")} title={t("nav.signOut")}><LogOut size={18} /></button>
        </div>
      </header>
      <main className="p-main">
        {page === "pricing" ? <PricingPage owner={owner} /> : page === "templates" ? <TemplatesPage owner={owner} /> : <>
        <div className="kpis">
          <Kpi icon={<Building2 size={16} />} label={t("kpi.schools")} value={ov.data ? String(ov.data.tenants.n) : "–"} sub={ov.data ? t("kpi.active", { n: ov.data.tenants.active ?? 0 }) : ""} />
          <Kpi icon={<Users size={16} />} label={t("kpi.users")} value={ov.data ? String(ov.data.totals.users) : "–"} />
          <Kpi icon={<HardDrive size={16} />} label={t("kpi.storage")} value={ov.data ? fmtSize(ov.data.totals.bytes) : "–"} sub={ov.data ? t("kpi.files", { n: ov.data.totals.files }) : ""} />
          <Kpi icon={<DollarSign size={16} />} label={t("kpi.cost")} value={ov.data ? `$${ov.data.cost.total.toFixed(2)}` : "–"} sub={ov.data?.ops ? t("kpi.ops", { a: (ov.data.ops.classA / 1e6).toFixed(2), b: (ov.data.ops.classB / 1e6).toFixed(2) }) : t("kpi.opsLater")} />
        </div>
        <div className="page-title">
          <h1 style={{ fontSize: 24 }}>{t("schools.title")}</h1>
          <div className="row">
            <div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 14, top: 16 }} className="muted" /><input className="input" style={{ paddingLeft: 38, width: 260 }} placeholder={t("schools.search")} aria-label={t("schools.searchLabel")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            {owner && <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> {t("schools.new")}</button>}
          </div>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>{t("col.school")}</th><th>{t("col.address")}</th><th className="num">{t("col.users")}</th><th className="num">{t("col.classes")}</th><th className="num">{t("col.storage")}</th><th>{t("col.plan")}</th><th>{t("col.lastLogin")}</th><th>{t("col.status")}</th></tr></thead>
            <tbody>
              {list.isLoading && <tr><td colSpan={8} className="muted">{t("common.loading")}</td></tr>}
              {!list.isLoading && rows.length === 0 && <tr><td colSpan={8} className="muted">{t("schools.empty")}</td></tr>}
              {rows.map((x) => (
                <tr key={x.id} onClick={() => setOpen(x.id)} style={{ cursor: "pointer" }}>
                  <td><div className="row" style={{ gap: 12, flexWrap: "nowrap" }}><SchoolLogo s={x} /><div><b lang={lang1()}>{L(x, "name")}</b><div className="muted" style={{ fontSize: 13 }} lang={lang2()}>{L2(x, "name")}</div></div></div></td>
                  <td><span className="mono">{x.slug}.{me.base_domain}</span>{x.domains.map((d) => <div key={d} className="mono muted">{d}</div>)}</td>
                  <td className="num">{x.users}</td><td className="num">{x.classes}</td><td className="num">{fmtSize(x.bytes)}</td>
                  <td>{x.plan ?? <span className="muted">{t("common.none")}</span>}{x.ends_at && <div className="muted" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{t("status.endsOn", { date: fmtDate(x.ends_at) })}</div>}</td>
                  <td>{fmtDate(x.last_login)}</td>
                  <td>
                    {x.status === "active" ? <span className="status-pill present">{t("status.active")}</span> : <span className="status-pill absent">{t("status.suspended")}</span>}
                    {x.ends_at && daysUntil(x.ends_at) < 0 && <div style={{ marginTop: 4 }}><span className="status-pill late">{t("status.expired")}</span></div>}
                  </td>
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

/** The school's own logo (uploaded in its Settings), or the generic school icon. */
function SchoolLogo({ s, size = 40 }: { s: Tenant; size?: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [s.logo_url]);
  if (!s.logo_url || broken) return <span className="p-logo" style={{ width: size, height: size }} aria-hidden><GraduationCap size={size * 0.55} /></span>;
  return <img className="school-logo" src={s.logo_url} alt="" width={size} height={size} onError={() => setBroken(true)} />;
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
  const host = `${slug}.${base}`;
  if (!check.settled || !check.data) return <span className="hint" aria-live="polite">{t("slug.checking", { host })}</span>;
  return check.data.ok ? (
    <span className="hint" aria-live="polite" style={{ color: "var(--good)", display: "flex", gap: 6, alignItems: "center" }}>
      <Check size={16} aria-hidden /> {t(check.data.auto ? "slug.freeAuto" : "slug.free", { host })}
    </span>
  ) : (
    <span className="hint" role="alert" style={{ color: "var(--danger)", display: "flex", gap: 6, alignItems: "center" }}>
      <CircleAlert size={16} aria-hidden /> {check.data.reason}
    </span>
  );
}

function CreateSchool({ base, onClose, onCreated }: { base: string; onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ slug: "", name_la: "", name_en: "", brand: PRESETS[0]!, admin_login: "admin", admin_email: "", admin_pin: newPin(), plan_note: "", sector: "" });
  const [done, setDone] = useState<Tenant | null>(null);
  const check = useSlugCheck(f.slug);
  const slugBlocked = !!f.slug && check.settled && check.data?.ok === false;
  const m = useMutation({
    mutationFn: () => api<Tenant>("/tenants", { body: { ...f, admin_email: f.admin_email || null, plan_note: f.plan_note || null } }),
    onSuccess: (x) => (void qc.invalidateQueries(), setDone(x)),
  });
  const submit = (e: FormEvent) => (e.preventDefault(), m.mutate());
  const nameField = (k: "name_la" | "name_en", first: boolean) =>
    k === "name_la"
      ? <Field key={k} label={t("common.nameLa")}><input className="input" lang="lo" value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} required autoFocus={first} /></Field>
      : <Field key={k} label={t("common.nameEn")}><input className="input" lang="en" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} required autoFocus={first} /></Field>;
  if (done) {
    const text = t("created.text", { url: `https://${done.slug}.${base}/login`, login: f.admin_login, pin: f.admin_pin });
    return (
      <Modal title={t("created.title")} onClose={() => onCreated(done.id)} foot={<button className="btn btn-primary" onClick={() => onCreated(done.id)}>{t("common.done")}</button>}>
        <div className="alert good" style={{ marginBottom: 16 }}>{t("created.ready", { name: L(done, "name") })}</div>
        <pre className="mono panel" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{text}</pre>
        <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={16} /> {t("common.copy")}</button>
        <p className="muted" style={{ fontSize: 13 }}>{t("created.next")}</p>
      </Modal>
    );
  }
  return (
    <Modal title={t("create.title")} onClose={onClose} foot={<><button className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" form="new-f" disabled={m.isPending || slugBlocked}>{t("create.submit")}</button></>}>
      <form id="new-f" className="form-grid" onSubmit={submit}>
        {m.isError && <div className="full alert danger" role="alert">{errText(m.error)}</div>}
        {getLocale() === "lo" ? [nameField("name_la", true), nameField("name_en", false)] : [nameField("name_en", true), nameField("name_la", false)]}
        <div className="full">
          <Field label={t("create.address")} hint={t("create.addressHint")}>
            <div className="row" style={{ gap: 0 }}><input className="input mono" style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }} value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} placeholder="surgery-nuhs" required /><span className="input mono" style={{ width: "auto", display: "flex", alignItems: "center", borderLeft: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, background: "var(--panel-2)", whiteSpace: "nowrap" }}>.{base}</span></div>
          </Field>
          <SlugStatus slug={f.slug} base={base} check={check} />
        </div>
        <div className="full field"><span className="label">{t("create.colour")}</span>
          <div className="row" role="radiogroup" aria-label={t("create.colour")}>{PRESETS.map((c) => <button key={c} type="button" role="radio" aria-checked={f.brand === c} aria-label={c} onClick={() => setF({ ...f, brand: c })} style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: f.brand === c ? "3px solid var(--text)" : "3px solid transparent", outline: "2px solid var(--panel)", outlineOffset: -5, cursor: "pointer" }} />)}</div>
          <span className="hint">{t("create.colourHint")}</span>
        </div>
        <SectorPicker value={f.sector} onChange={(sector) => setF({ ...f, sector })} />
        <Field label={t("create.adminId")}><input className="input mono" value={f.admin_login} onChange={(e) => setF({ ...f, admin_login: e.target.value.toLowerCase() })} required /></Field>
        <Field label={t("create.pin")}><div className="row"><input className="input mono" value={f.admin_pin} onChange={(e) => setF({ ...f, admin_pin: e.target.value })} minLength={6} required /><button type="button" className="btn btn-outline btn-sm" onClick={() => setF({ ...f, admin_pin: newPin() })}>{t("common.new")}</button></div></Field>
        <div className="full"><Field label={t("create.email")}><input className="input" type="email" value={f.admin_email} onChange={(e) => setF({ ...f, admin_email: e.target.value })} /></Field></div>
        <div className="full"><Field label={t("create.note")}><textarea className="textarea" style={{ minHeight: 70 }} value={f.plan_note} onChange={(e) => setF({ ...f, plan_note: e.target.value })} placeholder={t("create.notePlaceholder")} /></Field></div>
      </form>
    </Modal>
  );
}

function SchoolDrawer({ t: s, owner, base, onClose }: { t: Tenant; owner: boolean; base: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name_la: s.name_la, name_en: s.name_en, plan_note: s.plan_note ?? "" });
  const [host, setHost] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["tenants"] });
  const save = useMutation({ mutationFn: () => api(`/tenants/${s.id}`, { method: "PUT", body: { ...f, status: s.status, plan_note: f.plan_note || null } }), onSuccess: () => (refresh(), void qc.invalidateQueries({ queryKey: ["overview"] }), setMsg(t("common.saved"))) });
  const addDomain = useMutation({ mutationFn: () => api(`/tenants/${s.id}/domains`, { body: { host } }), onSuccess: () => (refresh(), setHost("")) });
  const delDomain = useMutation({ mutationFn: (h: string) => api(`/tenants/${s.id}/domains/${encodeURIComponent(h)}`, { method: "DELETE" }), onSuccess: refresh });
  const err = save.error ?? addDomain.error ?? delDomain.error;
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector(".modal-backdrop") && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const nameLa = <Field key="la" label={t("common.nameLa")}><input className="input" lang="lo" value={f.name_la} onChange={(e) => setF({ ...f, name_la: e.target.value })} /></Field>;
  const nameEn = <Field key="en" label={t("common.nameEn")}><input className="input" lang="en" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} /></Field>;
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer-r" role="dialog" aria-label={L(s, "name")}>
        <header>
          <SchoolLogo s={s} size={48} />
          <div style={{ flex: 1, minWidth: 0 }}><h2 style={{ fontSize: 20 }} lang={lang1()}>{L(s, "name")}</h2><div className="muted" lang={lang2()}>{L2(s, "name")}</div></div>
          <a className="btn btn-outline btn-sm" href={s.url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {t("drawer.openSite")}</a>
          <button className="icon-btn" onClick={onClose} aria-label={t("common.close")}><X size={20} /></button>
        </header>
        {(err || msg) && <section style={{ paddingBottom: 0, borderBottom: 0 }}>{err ? <div className="alert danger">{errText(err)}</div> : <div className="alert good">{msg}</div>}</section>}
        <section>
          <dl className="dl">
            <dt>{t("drawer.address")}</dt><dd className="mono">{s.slug}.{base}</dd>
            <dt>{t("drawer.created")}</dt><dd>{fmtDate(s.created_at)}</dd>
            <dt>{t("col.users")}</dt><dd>{s.users}</dd>
            <dt>{t("col.classes")}</dt><dd>{s.classes}</dd>
            <dt>{t("col.storage")}</dt><dd>{fmtSize(s.bytes)}</dd>
            <dt>{t("col.lastLogin")}</dt><dd>{fmtDate(s.last_login)}</dd>
          </dl>
        </section>
        <AccessSection s={s} owner={owner} />
        <PlanSection tenant={s} owner={owner} />
        <AdminsSection s={s} owner={owner} base={base} />
        <MenuSection s={s} owner={owner} />
        <section>
          <h3>{t("drawer.details")}</h3>
          <fieldset disabled={!owner} className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            {getLocale() === "lo" ? [nameLa, nameEn] : [nameEn, nameLa]}
            <Field label={t("drawer.note")}><textarea className="textarea" style={{ minHeight: 70 }} value={f.plan_note} onChange={(e) => setF({ ...f, plan_note: e.target.value })} /></Field>
            <button className="btn btn-primary" type="button" onClick={() => (setMsg(null), save.mutate())} disabled={save.isPending}>{t("common.save")}</button>
          </fieldset>
        </section>
        <section>
          <h3 className="row" style={{ gap: 6 }}><Globe size={16} /> {t("domains.title")}</h3>
          {s.domains.length === 0 && <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>{t("domains.none", { host: `${s.slug}.${base}` })}</p>}
          {s.domains.map((d) => <div key={d} className="row" style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--line)" }}><span className="mono">{d}</span>{owner && <button className="icon-btn" aria-label={t("common.removeX", { name: d })} onClick={() => delDomain.mutate(d)}><Trash2 size={16} /></button>}</div>)}
          {owner && <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => (e.preventDefault(), setMsg(null), addDomain.mutate())}><input className="input mono" value={host} onChange={(e) => setHost(e.target.value)} placeholder="im.example.edu.la" aria-label={t("domains.label")} /><button className="btn btn-outline" disabled={!host}>{t("common.add")}</button></form>}
          <p className="muted" style={{ fontSize: 13 }}>{t("domains.dns")}</p>
        </section>
      </aside>
    </>
  );
}

/** Suspend / reactivate, with a confirm step. Suspending asks for the subdomain to be typed. */
function AccessSection({ s, owner }: { s: Tenant; owner: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const suspending = s.status === "active";
  const name = L(s, "name");
  const m = useMutation({
    mutationFn: () => api(`/tenants/${s.id}`, { method: "PUT", body: { name_la: s.name_la, name_en: s.name_en, plan_note: s.plan_note, status: suspending ? "suspended" : "active" } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tenants"] });
      void qc.invalidateQueries({ queryKey: ["overview"] });
      setMsg(t(suspending ? "access.suspended" : "access.reactivated", { name }));
      setOpen(false);
    },
  });
  const close = () => (setOpen(false), setTyped(""), m.reset());
  return (
    <section>
      <h3 className="row" style={{ gap: 6 }}><Power size={16} /> {t("access.title")}</h3>
      {msg && <div className="alert good" role="status" style={{ marginBottom: 12 }}>{msg}</div>}
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", gap: 16 }}>
        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
          {s.status === "active" ? <span className="status-pill present">{t("status.active")}</span> : <span className="status-pill absent">{t("status.suspended")}</span>}
          <span className="muted" style={{ fontSize: 14 }}>{t(s.status === "active" ? "access.activeText" : "access.suspendedText")}</span>
        </div>
        {owner && (
          <button className={`btn btn-sm ${suspending ? "btn-outline" : "btn-primary"}`} style={suspending ? { color: "var(--danger)", whiteSpace: "nowrap" } : { whiteSpace: "nowrap" }} onClick={() => (setMsg(null), setOpen(true))}>
            {suspending ? <PauseCircle size={16} /> : <PlayCircle size={16} />} {t(suspending ? "access.suspend" : "access.reactivate")}
          </button>
        )}
      </div>
      {open && (
        <Modal
          small
          title={t(suspending ? "access.suspendTitle" : "access.reactivateTitle", { name })}
          onClose={close}
          foot={<><button className="btn btn-ghost" onClick={close}>{t("common.cancel")}</button><button className={`btn ${suspending ? "btn-danger" : "btn-primary"}`} disabled={m.isPending || (suspending && typed.trim().toLowerCase() !== s.slug)} onClick={() => m.mutate()}>{t(suspending ? "access.suspend" : "access.reactivate")}</button></>}
        >
          <div className="stack">
            {m.isError && <div className="alert danger" role="alert">{errText(m.error)}</div>}
            <p style={{ margin: 0 }}>{t(suspending ? "access.suspendBody" : "access.reactivateBody")}</p>
            {suspending && <Field label={t("access.typeSlug", { slug: s.slug })}><input className="input mono" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" /></Field>}
          </div>
        </Modal>
      )}
    </section>
  );
}

/** Sign-in details to hand over, with a copy button. Shown once, right where the action was taken. */
function Credentials({ note, url, login, pin, onClose }: { note: string; url: string; login: string; pin: string; onClose: () => void }) {
  const text = t("created.text", { url, login, pin });
  return (
    <div className="alert good" role="status" style={{ marginBottom: 12 }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", alignItems: "start" }}>
        <span>{note}</span>
        <button className="icon-btn" onClick={onClose} aria-label={t("common.close")}><X size={16} /></button>
      </div>
      <pre className="mono panel" style={{ whiteSpace: "pre-wrap", margin: "10px 0", color: "var(--text)", fontWeight: 400 }}>{text}</pre>
      <button className="btn btn-outline btn-sm" onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={16} /> {t("common.copy")}</button>
    </div>
  );
}

/** The school's admin accounts: add another, give a new temporary PIN (also unlocks), delete. */
function AdminsSection({ s, owner, base }: { s: Tenant; owner: boolean; base: string }) {
  const qc = useQueryClient();
  const key = ["admins", s.id];
  const list = useQuery({ queryKey: key, queryFn: () => api<SchoolAdmin[]>(`/tenants/${s.id}/admins`) });
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ login: "", pin: newPin(), email: "", name: "" });
  const [creds, setCreds] = useState<{ note: string; login: string; pin: string } | null>(null);
  const [del, setDel] = useState<SchoolAdmin | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const done = () => (void qc.invalidateQueries({ queryKey: key }), void qc.invalidateQueries({ queryKey: ["tenants"] }), void qc.invalidateQueries({ queryKey: ["overview"] }));
  const add = useMutation({
    mutationFn: () => api<SchoolAdmin>(`/tenants/${s.id}/admins`, { body: { login: f.login, pin: f.pin, email: f.email || null, [getLocale() === "lo" ? "name_la" : "name_en"]: f.name } }),
    onSuccess: () => {
      done();
      setCreds({ note: t("admins.added", { login: f.login }), login: f.login, pin: f.pin });
      setAdding(false);
      setF({ login: "", pin: newPin(), email: "", name: "" });
    },
  });
  const reset = useMutation({
    mutationFn: (a: SchoolAdmin) => {
      const pin = newPin();
      return api(`/tenants/${s.id}/reset-admin`, { body: { login: a.login_id, pin } }).then(() => ({ login: a.login_id, pin }));
    },
    onSuccess: (r) => (done(), setCreds({ note: t("admins.resetDone", { login: r.login }), ...r })),
  });
  const remove = useMutation({
    mutationFn: (a: SchoolAdmin) => api(`/tenants/${s.id}/admins/${a.id}`, { method: "DELETE" }),
    onSuccess: (_r, a) => (done(), setDel(null), setMsg(t("admins.deleted", { login: a.login_id }))),
  });
  const rows = list.data ?? [];
  const activeCount = rows.filter((a) => a.status === "active").length;
  const err = add.error ?? reset.error;
  const clear = () => (setMsg(null), setCreds(null), add.reset(), reset.reset());
  return (
    <section>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
        <h3 className="row" style={{ gap: 6, margin: 0 }}><ShieldCheck size={16} /> {t("admins.title")}</h3>
        {owner && !adding && <button className="btn btn-outline btn-sm" onClick={() => (clear(), setAdding(true))}><UserPlus size={16} /> {t("admins.add")}</button>}
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{t("admins.intro")}</p>
      {creds && <Credentials note={creds.note} url={`https://${s.slug}.${base}/login`} login={creds.login} pin={creds.pin} onClose={() => setCreds(null)} />}
      {msg && <div className="alert good" role="status" style={{ marginBottom: 12 }}>{msg}</div>}
      {err && <div className="alert danger" role="alert" style={{ marginBottom: 12 }}>{errText(err)}</div>}
      {adding && (
        <form className="panel stack" style={{ marginBottom: 12 }} onSubmit={(e) => (e.preventDefault(), add.mutate())}>
          <div className="form-grid">
            <Field label={t("admins.id")}><input className="input mono" value={f.login} onChange={(e) => setF({ ...f, login: e.target.value.toLowerCase().replace(/\s/g, "") })} placeholder="admin2" required autoFocus /></Field>
            <Field label={t("admins.pin")}><div className="row" style={{ flexWrap: "nowrap" }}><input className="input mono" value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value })} minLength={6} required /><button type="button" className="btn btn-outline btn-sm" onClick={() => setF({ ...f, pin: newPin() })}>{t("common.new")}</button></div></Field>
            <Field label={t("admins.name")}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label={t("admins.email")}><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setAdding(false), add.reset())}>{t("common.cancel")}</button>
            <button className="btn btn-primary btn-sm" disabled={add.isPending || !f.login}>{t("admins.add")}</button>
          </div>
        </form>
      )}
      {list.isSuccess && rows.length === 0 && <div className="alert warn">{t("admins.none")}</div>}
      {rows.map((a) => {
        const locked = !!a.locked_until_ms && a.locked_until_ms > Date.now();
        const last = activeCount <= 1 && a.status === "active";
        return (
          <div key={a.id} className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", padding: "10px 0", borderTop: "1px solid var(--line)", gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}>
                <b className="mono">{a.login_id}</b>
                {locked && <span className="badge danger">{t("admins.locked")}</span>}
                {!a.last_login_at && <span className="badge muted">{t("admins.firstLogin")}</span>}
              </div>
              <div className="muted" style={{ fontSize: 13 }}>{[L(a, "name"), a.email, a.last_login_at ? t("admins.lastLogin", { date: fmtDate(a.last_login_at) }) : null].filter(Boolean).join(" · ")}</div>
            </div>
            {owner && (
              <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                <button className="btn btn-outline btn-sm" style={{ whiteSpace: "nowrap" }} disabled={reset.isPending} onClick={() => (clear(), reset.mutate(a))}><KeyRound size={15} /> {t("admins.resetPin")}</button>
                <button className="icon-btn" aria-label={t("admins.deleteX", { login: a.login_id })} title={last ? t("admins.lastOne") : t("admins.delete")} disabled={last} onClick={() => (clear(), setDel(a))}><Trash2 size={16} /></button>
              </div>
            )}
          </div>
        );
      })}
      {del && (
        <Modal
          small
          title={t("admins.deleteTitle", { login: del.login_id })}
          onClose={() => (setDel(null), remove.reset())}
          foot={<><button className="btn btn-ghost" onClick={() => (setDel(null), remove.reset())}>{t("common.cancel")}</button><button className="btn btn-danger" disabled={remove.isPending} onClick={() => remove.mutate(del)}>{t("admins.delete")}</button></>}
        >
          <div className="stack">
            {remove.isError && <div className="alert danger" role="alert">{errText(remove.error)}</div>}
            <p style={{ margin: 0 }}>{t("admins.deleteBody")}</p>
          </div>
        </Modal>
      )}
    </section>
  );
}

/** The school's plan: pick a tier and billing; the tier's limits and price are copied as they are today. Renew adds one term. */
function PlanSection({ tenant, owner }: { tenant: Tenant; owner: boolean }) {
  const tenantId = tenant.id;
  const qc = useQueryClient();
  const plan = useQuery({ queryKey: ["plan", tenantId], queryFn: () => api<SchoolPlan | null>(`/tenants/${tenantId}/plan`) });
  const pricing = useQuery({ queryKey: ["pricing"], queryFn: () => api<PricingData>("/pricing") });
  const [f, setF] = useState<{ tier_id: string; billing: "monthly" | "yearly"; starts_at: string; ends_at: string; price: number; limits: Units | null } | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (plan.isSuccess && !f) setF({ tier_id: plan.data?.tier_id ?? "", billing: plan.data?.billing ?? "monthly", starts_at: plan.data?.starts_at ?? "", ends_at: plan.data?.ends_at ?? "", price: plan.data?.snapshot.custom ? plan.data.snapshot.monthly : 0, limits: plan.data?.snapshot.custom ? plan.data.snapshot.limits : null });
  }, [plan.isSuccess, plan.data, f]);
  const changed = () => (void qc.invalidateQueries({ queryKey: ["plan", tenantId] }), void qc.invalidateQueries({ queryKey: ["tenants"] }), void qc.invalidateQueries({ queryKey: ["pricing"] }));
  const assign = useMutation({
    mutationFn: () => {
      const custom = tiers.find((x) => x.id === f?.tier_id)?.custom;
      const { price, limits, ...rest } = f!;
      return api<SchoolPlan>(`/tenants/${tenantId}/plan`, { method: "PUT", body: { ...rest, starts_at: f?.starts_at || null, ends_at: f?.ends_at || null, ...(custom ? { price, limits } : {}) } });
    },
    onSuccess: (r) => (changed(), setF((x) => (x ? { ...x, ends_at: r.ends_at ?? "" } : x)), setMsg(t("common.saved"))),
  });
  const renew = useMutation({
    mutationFn: () => api<{ ends_at: string }>(`/tenants/${tenantId}/plan/renew`, { body: {} }),
    onSuccess: (r) => (changed(), setF((x) => (x ? { ...x, ends_at: r.ends_at } : x)), setRenewing(false), setMsg(t("contract.renewed", { date: fmtDate(r.ends_at) }))),
  });
  const tiers = (pricing.data?.tiers ?? []).filter((x) => !x.archived_at);
  const cur = plan.data;
  const live = cur?.tier_id ? pricing.data?.tiers.find((x) => x.id === cur.tier_id) : undefined;
  const pick = tiers.find((x) => x.id === f?.tier_id);
  const months = pricing.data?.list.yearly_months ?? 10;
  const n = (x: number) => x.toLocaleString("en-US");
  const left = cur?.ends_at ? daysUntil(cur.ends_at) : null;
  const term = cur ? renewTerm(cur.ends_at, cur.billing) : null;
  const closeRenew = () => (setRenewing(false), renew.reset());
  return (
    <section>
      <h3 className="row" style={{ gap: 6 }}><CalendarClock size={16} /> {t("plan.title")}</h3>
      {msg && <div className="alert good" role="status" style={{ marginBottom: 12 }}>{msg}</div>}
      {cur ? (
        <>
          <div className="alert info" style={{ marginBottom: 12 }}>
            <b>{getLocale() === "lo" ? cur.snapshot.tier_name_la || cur.snapshot.tier_name_en : cur.snapshot.tier_name_en}</b>
            {cur.billing === "yearly" ? t("plan.billedYearly", { price: kip(cur.snapshot.yearly) }) : t("plan.billedMonthly", { price: kip(cur.snapshot.monthly) })}
            {" "}{cur.starts_at ? t("plan.setStarts", { date: fmtDate(cur.assigned_at ?? null), start: fmtDate(cur.starts_at) }) : t("plan.set", { date: fmtDate(cur.assigned_at ?? null) })}
            {live && !live.custom && live.price !== cur.snapshot.monthly && <div style={{ marginTop: 6 }}>{t("plan.priceChanged", { now: kip(live.price), old: kip(cur.snapshot.monthly) })}</div>}
          </div>
          <div className={`alert ${left === null ? "info" : left < 0 ? "danger" : left <= 7 ? "warn" : "good"}`} style={{ marginBottom: 12 }}>
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", gap: 12 }}>
              <span>
                {left === null ? t("contract.noEnd") : left < 0 ? t("contract.ended", { date: fmtDate(cur.ends_at) }) : left === 0 ? t("contract.endsToday", { date: fmtDate(cur.ends_at) }) : t("contract.runs", { date: fmtDate(cur.ends_at), n: left })}
              </span>
              {owner && <button className="btn btn-primary btn-sm" style={{ whiteSpace: "nowrap" }} onClick={() => (setMsg(null), setRenewing(true))}><RefreshCw size={15} /> {t("contract.renew")}</button>}
            </div>
          </div>
        </>
      ) : plan.isSuccess && <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>{t("plan.none")}</p>}
      {owner && f && (
        <div className="stack">
          <Field label={t("plan.tier")}>
            <select className="select" value={f.tier_id} onChange={(e) => { const nt = tiers.find((x) => x.id === e.target.value); setF({ ...f, tier_id: e.target.value, limits: nt?.custom ? (f.limits ?? { ...nt.limits }) : null }); }}>
              <option value="">{t("plan.choose")}</option>
              {tiers.map((x) => <option key={x.id} value={x.id}>{x.custom ? t("plan.customOption", { name: L(x, "name") }) : `${L(x, "name")}: ${t("per.month", { price: kip(x.price) })}`}</option>)}
            </select>
          </Field>
          <Field label={t("plan.billing")}><select className="select" value={f.billing} onChange={(e) => setF({ ...f, billing: e.target.value as "monthly" | "yearly" })}><option value="monthly">{t("plan.monthly")}</option><option value="yearly">{t("plan.yearly", { n: months })}</option></select></Field>
          <div className="form-grid">
            <Field label={t("plan.starts")}><input className="input" type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
            <Field label={t("plan.ends")}><input className="input" type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
          </div>
          <span className="hint muted" style={{ fontSize: 13, marginTop: -8 }}>{t("plan.endsHint")}</span>
          {pick?.custom && f.limits && (
            <div className="stack" style={{ gap: 8 }}>
              <span className="hint muted" style={{ fontSize: 13 }}>{t("plan.customHint")}</span>
              <Field label={t("plan.customPrice")}><input className="input" type="number" min={0} step="any" value={f.price} onChange={(e) => setF({ ...f, price: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /></Field>
              <div className="form-grid">
                {UNIT_KEYS.map((k) => <Field key={k} label={unitLabel(k).name}><input className="input" type="number" min={0} step="1" value={f.limits![k]} onChange={(e) => setF({ ...f, limits: { ...f.limits!, [k]: Math.max(0, Math.round(Number(e.target.value) || 0)) } })} /></Field>)}
              </div>
            </div>
          )}
          {pick && !pick.custom && <p className="muted" style={{ fontSize: 14, margin: 0 }}>{t("plan.limits", { users: n(pick.limits.users), teachers: n(pick.limits.teachers), gb: n(pick.limits.gb), uploads: n(pick.limits.uploads) })} {f.billing === "yearly" ? t("per.year", { price: kip(pick.price * months) }) : t("per.month", { price: kip(pick.price) })}.</p>}
          {assign.isError && <div className="alert danger">{errText(assign.error)}</div>}
          <button className="btn btn-outline" style={{ alignSelf: "start" }} disabled={!f.tier_id || assign.isPending} onClick={() => (setMsg(null), assign.mutate())}>{cur ? t("plan.update") : t("plan.assign")}</button>
        </div>
      )}
      {renewing && cur && term && (
        <Modal
          small
          title={t("contract.renewTitle", { name: L(tenant, "name") })}
          onClose={closeRenew}
          foot={<><button className="btn btn-ghost" onClick={closeRenew}>{t("common.cancel")}</button><button className="btn btn-primary" disabled={renew.isPending} onClick={() => renew.mutate()}>{t("contract.renew")}</button></>}
        >
          <div className="stack">
            {renew.isError && <div className="alert danger" role="alert">{errText(renew.error)}</div>}
            <p style={{ margin: 0 }}>{t("contract.renewBody", { term: t(cur.billing === "yearly" ? "contract.year" : "contract.month"), price: kip(cur.billing === "yearly" ? cur.snapshot.yearly : cur.snapshot.monthly), start: fmtDate(term.start), end: fmtDate(term.end) })}</p>
          </div>
        </Modal>
      )}
    </section>
  );
}

