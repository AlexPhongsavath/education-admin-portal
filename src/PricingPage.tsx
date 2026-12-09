import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ChevronDown, Copy, Download, FileSpreadsheet, FileText, Pencil, Plus, Presentation, RotateCcw, Star, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { kip, listPrice, num, saving, UNIT_KEYS, unitLabel, type Option, type PriceList, type PricingData, type Tier, type TierInput } from "./pricing";
import { errText, Field } from "./ui";
import { exportCsv, exportPptx, exportXlsx, type ExportData } from "./exporter";
import { PrintSlides } from "./PrintSlides";
import { fmtDate, L, L2, lang1, lang2, t as tr } from "./i18n";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const keyFrom = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(\d)/, "k$1").slice(0, 30) || "item";

/** Whole-kip number field. Empty counts as 0. */
function Num({ value, onChange, step = 1000, label, suffix, width = 150 }: { value: number; onChange: (n: number) => void; step?: number; label: string; suffix?: string; width?: number }) {
  return (
    <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
      <input className="input num-in" type="number" inputMode="decimal" min={0} step="any" data-step={step} value={value} aria-label={label} style={{ width }} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
      {suffix && <span className="muted" style={{ fontSize: 14 }}>{suffix}</span>}
    </span>
  );
}

export function PricingPage({ owner }: { owner: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pricing"], queryFn: () => api<PricingData>("/pricing") });
  const [draft, setDraft] = useState<PriceList | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; tier: TierInput } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);
  useEffect(() => {
    if (q.data && !draft) setDraft(clone(q.data.list));
  }, [q.data, draft]);
  const dirty = !!q.data && !!draft && JSON.stringify(draft) !== JSON.stringify(q.data.list);
  const saveList = useMutation({
    mutationFn: (l: PriceList) => api<{ list: PriceList }>("/pricing", { method: "PUT", body: l }),
    onSuccess: (r) => (setDraft(clone(r.list)), setMsg(tr("pricing.listSaved")), void qc.invalidateQueries({ queryKey: ["pricing"] })),
  });
  const archive = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api(`/tiers/${id}/archive`, { body: { archived } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pricing"] }),
  });
  const reset = useMutation({
    mutationFn: () => api("/tiers/reset-template", { body: {} }),
    onSuccess: () => (setMsg(tr("pricing.resetDone")), void qc.invalidateQueries({ queryKey: ["pricing"] })),
  });

  if (q.isError) return <div className="alert danger">{errText(q.error)}</div>;
  if (!q.data || !draft) return <p className="muted">{tr("pricing.loading")}</p>;
  const active = q.data.tiers.filter((t) => !t.archived_at);
  const archived = q.data.tiers.filter((t) => t.archived_at);
  const savedKeys = { options: new Set(q.data.list.options.map((o) => o.key)) };
  const blank = (): TierInput => ({ name_en: "", name_la: "", suits_en: null, suits_la: null, limits: { ...draft.included }, options: Object.fromEntries(draft.options.map((o) => [o.key, 0])), price: 0, recommended: false, custom: false });
  const asInput = (t: Tier): TierInput => ({ name_en: t.name_en, name_la: t.name_la, suits_en: t.suits_en, suits_la: t.suits_la, limits: { ...t.limits }, options: { ...t.options }, price: t.price, recommended: t.recommended, custom: t.custom });

  return (
    <div className="stack" style={{ paddingBottom: dirty ? 96 : 0 }}>
      <div className="page-title">
        <div>
          <h1 style={{ fontSize: 24 }}>{tr("pricing.title")}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>{tr("pricing.intro", { n: draft.yearly_months })}</p>
        </div>
        <div className="row">
          <ExportMenu data={{ list: q.data.list, tiers: active }} dirty={dirty} onError={(m) => { setMsg(null); setExportErr(m); }} />
          {owner && (
            <>
              <button className="btn btn-ghost" disabled={reset.isPending} onClick={() => window.confirm(tr("pricing.resetConfirm", { n: active.length })) && (setMsg(null), reset.mutate())}><RotateCcw size={18} /> {tr("pricing.reset")}</button>
              <button className="btn btn-primary" onClick={() => setEditing({ id: null, tier: blank() })}><Plus size={18} /> {tr("pricing.newTier")}</button>
            </>
          )}
        </div>
      </div>
      {exportErr && <div className="alert danger" role="alert">{exportErr}</div>}
      {msg && <div className="alert good" role="status">{msg}</div>}
      {(saveList.error || archive.error || reset.error) && <div className="alert danger" role="alert">{errText(saveList.error ?? archive.error ?? reset.error)}</div>}

      <section aria-labelledby="tiers-h">
        <h2 id="tiers-h" className="sec-h">{tr("pricing.tiers")} <span className="muted">{tr("pricing.onSale", { n: active.length })}</span></h2>
        {dirty && <p className="hint" style={{ marginTop: 0 }}>{tr("pricing.draftNote")}</p>}
        <div className="tier-grid">
          {active.map((t) => (
            <TierCard key={t.id} t={t} list={draft} owner={owner}
              onEdit={() => setEditing({ id: t.id, tier: asInput(t) })}
              onCopy={() => setEditing({ id: null, tier: { ...asInput(t), name_en: tr("pricing.copyName", { name: t.name_en }), name_la: t.name_la, recommended: false } })}
              onArchive={() => archive.mutate({ id: t.id, archived: true })} />
          ))}
        </div>
        {archived.length > 0 && (
          <details className="archived">
            <summary>{tr("pricing.archived", { n: archived.length })}</summary>
            <table className="t" style={{ marginTop: 8 }}>
              <thead><tr><th>{tr("pricing.colTier")}</th><th className="num">{tr("pricing.colMonthly")}</th><th className="num">{tr("pricing.colSchools")}</th><th /></tr></thead>
              <tbody>{archived.map((t) => <tr key={t.id}><td><span lang={lang1()}>{L(t, "name")}</span> <span className="muted" lang={lang2()}>{L2(t, "name")}</span></td><td className="num">{t.custom ? tr("tier.custom") : kip(t.price)}</td><td className="num">{t.schools}</td><td style={{ textAlign: "right" }}>{owner && <button className="btn btn-outline btn-sm" onClick={() => archive.mutate({ id: t.id, archived: false })}><ArchiveRestore size={16} /> {tr("pricing.unarchive")}</button>}</td></tr>)}</tbody>
            </table>
          </details>
        )}
      </section>

      <section aria-labelledby="list-h">
        <h2 id="list-h" className="sec-h">{tr("pricing.list")} <span className="muted">{q.data.updated_at ? tr("pricing.listSavedAt", { date: fmtDate(q.data.updated_at, true) }) : tr("pricing.listDefault")}</span></h2>
        <fieldset disabled={!owner} className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <ListEditor list={draft} tiers={active} savedKeys={savedKeys} onChange={(l) => (setMsg(null), setDraft(l))} />
        </fieldset>
      </section>

      {dirty && owner && (
        <div className="savebar" role="region" aria-label={tr("pricing.unsavedRegion")}>
          <span>{tr("pricing.unsaved")}</span>
          <div className="row">
            <button className="btn btn-ghost" onClick={() => setDraft(clone(q.data.list))}>{tr("pricing.discard")}</button>
            <button className="btn btn-primary" onClick={() => saveList.mutate(draft)} disabled={saveList.isPending}>{saveList.isPending ? tr("common.saving") : tr("pricing.saveList")}</button>
          </div>
        </div>
      )}

      {editing && <TierEditor id={editing.id} initial={editing.tier} list={draft} onClose={() => setEditing(null)} onSaved={(name) => (setEditing(null), setMsg(tr("pricing.tierSaved", { name })))} />}
    </div>
  );
}

function TierCard({ t, list, owner, onEdit, onCopy, onArchive }: { t: Tier; list: PriceList; owner: boolean; onEdit: () => void; onCopy: () => void; onArchive: () => void }) {
  const lp = listPrice(list, t);
  const pct = saving(lp.sum, t.price);
  return (
    <article className={`card tier${t.recommended ? " rec" : ""}`}>
      <div className="tier-body">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "start" }}>
          <div><h3 lang={lang1()}>{L(t, "name")}</h3><div className="muted" lang={lang2()}>{L2(t, "name")}</div></div>
          {t.recommended && <span className="badge gold"><Star size={12} /> {tr("tier.recommended")}</span>}
        </div>
        {t.custom ? (
          <>
            <div className="tier-price custom">{tr("tier.custom")}</div>
            <div className="muted" style={{ fontSize: 14 }}>{tr("tier.customNote")}</div>
            <div className="tier-once">{tr("tier.oneTime", { price: kip(list.base) })}</div>
            <div className="tier-save good">{tr("tier.customFrom")}</div>
          </>
        ) : (
          <>
            <div className="tier-price">{num(t.price)}<span>{tr("tier.perMonth")}</span></div>
            <div className="muted" style={{ fontSize: 14 }}>{tr("per.year", { price: kip(t.price * list.yearly_months) })}</div>
            <div className="tier-once">{tr("tier.oneTime", { price: kip(list.base) })}</div>
            <div className={`tier-save ${pct !== null ? "good" : "warn"}`}>
              {tr("tier.listPrice", { price: kip(lp.sum) })} · {pct !== null ? tr("tier.saves", { pct }) : t.price === lp.sum ? tr("tier.sameAsList") : tr("tier.overList", { amt: kip(t.price - lp.sum) })}
            </div>
          </>
        )}
        <ul className="tier-limits">
          {UNIT_KEYS.map((k) => <li key={k}><span>{unitLabel(k).name}</span><b>{num(t.limits[k])}</b></li>)}
          {list.options.map((o) => <li key={o.key}><span>{L(o, "name")}</span><b>{L(o.choices[t.options[o.key] ?? 0], "name") || "–"}</b></li>)}
        </ul>
        {L(t, "suits") && <p className="muted" style={{ fontSize: 14, margin: 0 }}>{tr("tier.suits", { text: L(t, "suits") })}</p>}
        <div className="muted" style={{ fontSize: 13 }}>{t.schools === 1 ? tr("tier.schoolsOne") : tr("tier.schoolsN", { n: t.schools })}</div>
      </div>
      {owner && (
        <div className="tier-actions">
          <button className="btn btn-outline btn-sm" onClick={onEdit}><Pencil size={16} /> {tr("tier.edit")}</button>
          <button className="btn btn-ghost btn-sm" onClick={onCopy}><Copy size={16} /> {tr("tier.duplicate")}</button>
          <button className="btn btn-ghost btn-sm" onClick={onArchive} title={tr("tier.archiveHint")}><Archive size={16} /> {tr("tier.archive")}</button>
        </div>
      )}
    </article>
  );
}

function TierEditor({ id, initial, list, onClose, onSaved }: { id: string | null; initial: TierInput; list: PriceList; onClose: () => void; onSaved: (name: string) => void }) {
  const qc = useQueryClient();
  const [t, setT] = useState<TierInput>(initial);
  const [off, setOff] = useState(10);
  const lp = useMemo(() => listPrice(list, t), [list, t]);
  const pct = saving(lp.sum, t.price);
  const save = useMutation({
    mutationFn: () => (id ? api(`/tiers/${id}`, { method: "PUT", body: t }) : api("/tiers", { body: t })),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["pricing"] }), onSaved(t.name_en)),
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const extra = (k: (typeof UNIT_KEYS)[number]) => Math.max(0, t.limits[k] - list.included[k]) * list.unit_prices[k];
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer-r wide" role="dialog" aria-modal="true" aria-label={id ? tr("editor.editTitle", { name: L(initial, "name") }) : tr("editor.newTitle")}>
        <header>
          <h2 style={{ fontSize: 20, flex: 1 }}>{id ? tr("editor.editTitle", { name: L(initial, "name") }) : tr("editor.newTitle")}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        <form id="tier-f" className="tier-editor" noValidate onSubmit={(e) => (e.preventDefault(), save.mutate())}>
          <div className="stack">
            <section>
              <div className="form-grid">
                <Field label={tr("common.nameEn")}><input className="input" lang="en" value={t.name_en} onChange={(e) => setT({ ...t, name_en: e.target.value })} required autoFocus /></Field>
                <Field label={tr("common.nameLa")}><input className="input" lang="lo" value={t.name_la} onChange={(e) => setT({ ...t, name_la: e.target.value })} required /></Field>
                <Field label={tr("editor.suitsEn")}><input className="input" value={t.suits_en ?? ""} onChange={(e) => setT({ ...t, suits_en: e.target.value || null })} placeholder="A department with residents and interns" /></Field>
                <Field label={tr("editor.suitsLa")}><input className="input" lang="lo" value={t.suits_la ?? ""} onChange={(e) => setT({ ...t, suits_la: e.target.value || null })} /></Field>
              </div>
            </section>
            <section>
              <h3>{tr("editor.included")}</h3>
              <table className="t lines">
                <thead><tr><th>{tr("editor.colItem")}</th><th>{tr("editor.colAmount")}</th><th className="num">{tr("editor.colAdds")}</th></tr></thead>
                <tbody>
                  {UNIT_KEYS.map((k) => (
                    <tr key={k}>
                      <td>{unitLabel(k).name}<div className="hint">{tr("editor.unitHint", { n: num(list.included[k]), price: kip(list.unit_prices[k]) })}</div></td>
                      <td><Num value={t.limits[k]} step={k === "users" ? 50 : 1} width={110} label={unitLabel(k).name} onChange={(n) => setT({ ...t, limits: { ...t.limits, [k]: n } })} /></td>
                      <td className={`num${extra(k) ? "" : " muted"}`}>{num(extra(k))}</td>
                    </tr>
                  ))}
                  {list.options.map((o) => (
                    <tr key={o.key}>
                      <td>{L(o, "name")}</td>
                      <td><select className="select" aria-label={L(o, "name")} value={t.options[o.key] ?? 0} onChange={(e) => setT({ ...t, options: { ...t.options, [o.key]: Number(e.target.value) } })}>{o.choices.map((c, i) => <option key={i} value={i}>{L(c, "name")}</option>)}</select></td>
                      <td className="num">{num(o.choices[t.options[o.key] ?? 0]?.price ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <aside className="quote" aria-live="polite">
            <div className="quote-sec">
              <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{tr("editor.oneTime")}</div>
              <table className="qlines"><tbody>
                <tr className="tot"><td>{tr("editor.platformFee")}</td><td>{num(lp.base)}</td></tr>
              </tbody></table>
              <div className="hint">{tr("editor.oneTimeHint")}</div>
            </div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{tr("editor.listPrice")}</div>
            <table className="qlines"><tbody>
              <tr><td>{tr("editor.extras")}</td><td>{num(lp.extras)}</td></tr>
              <tr><td>{tr("editor.serviceLevel")}</td><td>{num(lp.options)}</td></tr>
              <tr className="tot"><td>{tr("editor.onList")}</td><td>{num(lp.sum)}</td></tr>
            </tbody></table>
            <label className="row" style={{ gap: 10, cursor: "pointer", fontWeight: 600, flexWrap: "nowrap" }}><input type="checkbox" className="cb" checked={t.custom} onChange={(e) => setT({ ...t, custom: e.target.checked })} /> {tr("editor.custom")}</label>
            {t.custom ? <div className="hint">{tr("editor.customHint")}</div> : <>
            <Field label={tr("editor.tierPrice")}><Num value={t.price} step={50000} width={170} label={tr("editor.tierPriceLabel")} onChange={(n) => setT({ ...t, price: n })} /></Field>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setT({ ...t, price: Math.round((lp.sum * (1 - off / 100)) / 10000) * 10000 })}>{tr("editor.setToList")}</button>
              <Num value={off} step={1} width={70} label={tr("editor.discount")} suffix="%" onChange={(n) => setOff(Math.min(90, n))} />
            </div>
            <div className={`tier-save ${pct !== null ? "good" : "warn"}`}>{pct !== null ? tr("editor.saves", { pct, amt: kip(lp.sum - t.price) }) : t.price === lp.sum ? tr("editor.same") : tr("editor.more", { amt: kip(t.price - lp.sum) })}</div>
            <div className="qyear">{kip(t.price * list.yearly_months)} <span>{tr("editor.aYear", { n: list.yearly_months })}</span></div>
            <div className="hint" style={{ marginTop: -8 }}>{tr("editor.firstBill", { total: kip(lp.base + t.price), fee: kip(lp.base), month: kip(t.price) })}</div>
            </>}
            <label className="row" style={{ gap: 10, cursor: "pointer", fontWeight: 600 }}><input type="checkbox" className="cb" checked={t.recommended} onChange={(e) => setT({ ...t, recommended: e.target.checked })} /> {tr("editor.recommended")}</label>
            {save.isError && <div className="alert danger" role="alert">{errText(save.error)}</div>}
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>{tr("common.cancel")}</button>
              <button className="btn btn-primary" form="tier-f" disabled={save.isPending || !t.name_en || !t.name_la}>{save.isPending ? tr("common.saving") : id ? tr("editor.save") : tr("editor.create")}</button>
            </div>
          </aside>
        </form>
      </aside>
    </>
  );
}

/** Export the saved prices and the tiers on sale. Unsaved edits block it: a file must match what is saved. */
function ExportMenu({ data, dirty, onError }: { data: ExportData; dirty: boolean; onError: (m: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => (document.removeEventListener("mousedown", away), document.removeEventListener("keydown", esc));
  }, [open]);
  const endPrint = useCallback(() => setPrinting(false), []);

  const run = async (kind: "xlsx" | "csv" | "pptx" | "pdf") => {
    setOpen(false);
    if (dirty) return onError(tr("export.saveFirst"));
    if (!data.tiers.length) return onError(tr("export.noTiers"));
    onError(null);
    if (kind === "pdf") return setPrinting(true);
    setBusy(true);
    try {
      if (kind === "xlsx") await exportXlsx(data);
      else if (kind === "csv") exportCsv(data);
      else await exportPptx(data);
    } catch (e) {
      onError(tr("export.failed", { err: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="menu" ref={ref}>
      <button className="btn btn-ghost" aria-haspopup="menu" aria-expanded={open} disabled={busy} onClick={() => setOpen((o) => !o)}>
        <Download size={18} /> {busy ? tr("export.working") : tr("export.button")} <ChevronDown size={16} />
      </button>
      {open && (
        <div className="menu-pop export-pop" role="menu">
          <div className="mh">{tr("export.heading")}</div>
          <button className="mi" role="menuitem" onClick={() => void run("xlsx")}><FileSpreadsheet size={18} /> {tr("export.xlsx")}</button>
          <button className="mi" role="menuitem" onClick={() => void run("csv")}><FileText size={18} /> {tr("export.csv")}</button>
          <hr />
          <button className="mi" role="menuitem" onClick={() => void run("pptx")}><Presentation size={18} /> {tr("export.pptx")}</button>
          <button className="mi" role="menuitem" onClick={() => void run("pdf")}><FileText size={18} /> {tr("export.pdf")}</button>
        </div>
      )}
      {printing && <PrintSlides data={data} onDone={endPrint} />}
    </div>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <div className="panel"><h3 style={{ marginBottom: sub ? 2 : 12 }}>{title}</h3>{sub && <p className="muted" style={{ fontSize: 14, margin: "0 0 12px" }}>{sub}</p>}{children}</div>;
}

function ListEditor({ list, tiers, savedKeys, onChange }: { list: PriceList; tiers: Tier[]; savedKeys: { options: Set<string> }; onChange: (l: PriceList) => void }) {
  const set = (patch: Partial<PriceList>) => onChange({ ...list, ...patch });
  const setOpt = (i: number, o: Option) => set({ options: list.options.map((x, j) => (j === i ? o : x)) });
  const usedBy = (pred: (t: Tier) => boolean) => tiers.filter(pred).map((t) => L(t, "name"));
  const uniqueKey = (base: string, taken: string[]) => { let k = base, n = 2; while (taken.includes(k)) k = `${base}_${n++}`; return k; };
  return (
    <div className="list-grid">
      <Panel title={tr("list.feeTitle")} sub={tr("list.feeSub")}>
        <Field label={tr("list.feeField")}><Num value={list.base} step={1000000} label={tr("list.feeTitle")} onChange={(n) => set({ base: n })} /></Field>
      </Panel>

      <Panel title={tr("list.unitsTitle")} sub={tr("list.unitsSub")}>
        <table className="t lines">
          <thead><tr><th>{tr("editor.colItem")}</th><th>{tr("list.colIncluded")}</th><th>{tr("list.colExtra")}</th></tr></thead>
          <tbody>{UNIT_KEYS.map((k) => (
            <tr key={k}>
              <td>{unitLabel(k).name}{unitLabel(k).hint && <div className="hint">{unitLabel(k).hint}</div>}</td>
              <td><Num value={list.included[k]} step={1} width={100} label={tr("list.includedLabel", { name: unitLabel(k).name })} onChange={(n) => set({ included: { ...list.included, [k]: n } })} /></td>
              <td><Num value={list.unit_prices[k]} step={100} width={120} label={tr("list.extraLabel", { name: unitLabel(k).name })} onChange={(n) => set({ unit_prices: { ...list.unit_prices, [k]: n } })} /></td>
            </tr>
          ))}</tbody>
        </table>
      </Panel>

      <Panel title={tr("list.optTitle")} sub={tr("list.optSub")}>
        <div className="stack">
          {list.options.map((o, i) => {
            const users = usedBy((t) => (t.options[o.key] ?? 0) > 0);
            return (
              <div key={i} className="opt-block">
                <div className="row wrap" style={{ alignItems: "end" }}>
                  <Field label={tr("common.nameEn")}><input className="input" lang="en" value={o.name_en} onChange={(e) => setOpt(i, { ...o, name_en: e.target.value, key: savedKeys.options.has(o.key) ? o.key : uniqueKey(keyFrom(e.target.value), list.options.filter((_, j) => j !== i).map((x) => x.key)) })} /></Field>
                  <Field label={tr("common.nameLa")}><input className="input" lang="lo" value={o.name_la} onChange={(e) => setOpt(i, { ...o, name_la: e.target.value })} /></Field>
                  <button type="button" className="icon-btn" aria-label={tr("common.removeX", { name: L(o, "name") })} title={users.length ? tr("list.usedBy", { names: users.join(", ") }) : tr("common.remove")} onClick={() => (!users.length || confirmRemove(L(o, "name"), users)) && set({ options: list.options.filter((_, j) => j !== i) })}><Trash2 size={18} /></button>
                </div>
                <table className="t lines" style={{ marginTop: 8 }}>
                  <thead><tr><th>{tr("list.colChoiceEn")}</th><th>{tr("list.colChoiceLa")}</th><th>{tr("list.colPerMonth")}</th><th /></tr></thead>
                  <tbody>{o.choices.map((c, ci) => (
                    <tr key={ci}>
                      <td><input className="input" lang="en" aria-label={tr("list.choiceEnLabel")} value={c.name_en} onChange={(e) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, name_en: e.target.value } : x)) })} /></td>
                      <td><input className="input" lang="lo" aria-label={tr("list.choiceLaLabel")} value={c.name_la} onChange={(e) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, name_la: e.target.value } : x)) })} /></td>
                      <td><Num value={c.price} step={10000} width={120} label={tr("list.choicePrice", { name: L(c, "name") })} onChange={(n) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, price: n } : x)) })} /></td>
                      <td>{o.choices.length > 1 && <button type="button" className="icon-btn" aria-label={tr("common.removeX", { name: L(c, "name") })} onClick={() => setOpt(i, { ...o, choices: o.choices.filter((_, j) => j !== ci) })}><Trash2 size={16} /></button>}</td>
                    </tr>
                  ))}</tbody>
                </table>
                {o.choices.length < 8 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpt(i, { ...o, choices: [...o.choices, { name_en: "New choice", name_la: "ທາງເລືອກໃໝ່", price: 0 }] })}><Plus size={16} /> {tr("list.addChoice")}</button>}
              </div>
            );
          })}
          <button type="button" className="btn btn-outline btn-sm" style={{ alignSelf: "start" }} onClick={() => set({ options: [...list.options, { key: uniqueKey("service", list.options.map((x) => x.key)), name_en: "New service level", name_la: "ລະດັບບໍລິການໃໝ່", choices: [{ name_en: "Basic", name_la: "ພື້ນຖານ", price: 0 }] }] })}><Plus size={16} /> {tr("list.addOption")}</button>
        </div>
      </Panel>

      <Panel title={tr("list.feesTitle")}>
        <div className="form-grid">
          <Field label={tr("list.dayRate")}><Num value={list.day_rate} step={50000} label={tr("list.dayRateLabel")} onChange={(n) => set({ day_rate: n })} /></Field>
          <Field label={tr("list.care")} hint={tr("list.careHint")}><Num value={list.care_pct} step={0.5} width={90} label={tr("list.careLabel")} suffix={tr("list.careSuffix")} onChange={(n) => set({ care_pct: Math.min(100, n) })} /></Field>
          <Field label={tr("list.yearly")} hint={tr("list.yearlyHint")}><Num value={list.yearly_months} step={1} width={90} label={tr("list.yearlyLabel")} suffix={tr("list.months")} onChange={(n) => set({ yearly_months: Math.min(12, Math.max(1, Math.round(n))) })} /></Field>
        </div>
      </Panel>
    </div>
  );
}

function confirmRemove(name: string, tiers: string[]) {
  return window.confirm(tr("list.confirmRemove", { name, tiers: tiers.join(", ") }));
}
