import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Copy, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { kip, listPrice, num, saving, UNIT_KEYS, UNIT_LABEL, type Feature, type Option, type PriceList, type PricingData, type Tier, type TierInput } from "./pricing";
import { errText, Field } from "./ui";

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
  useEffect(() => {
    if (q.data && !draft) setDraft(clone(q.data.list));
  }, [q.data, draft]);
  const dirty = !!q.data && !!draft && JSON.stringify(draft) !== JSON.stringify(q.data.list);
  const saveList = useMutation({
    mutationFn: (l: PriceList) => api<{ list: PriceList }>("/pricing", { method: "PUT", body: l }),
    onSuccess: (r) => (setDraft(clone(r.list)), setMsg("Price list saved."), void qc.invalidateQueries({ queryKey: ["pricing"] })),
  });
  const archive = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api(`/tiers/${id}/archive`, { body: { archived } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pricing"] }),
  });

  if (q.isError) return <div className="alert danger">{errText(q.error)}</div>;
  if (!q.data || !draft) return <p className="muted">Loading prices…</p>;
  const active = q.data.tiers.filter((t) => !t.archived_at);
  const archived = q.data.tiers.filter((t) => t.archived_at);
  const savedKeys = { options: new Set(q.data.list.options.map((o) => o.key)), features: new Set(q.data.list.features.map((f) => f.key)) };
  const blank = (): TierInput => ({ name_en: "", name_la: "", suits_en: null, suits_la: null, limits: { ...draft.included }, options: Object.fromEntries(draft.options.map((o) => [o.key, 0])), features: [], price: draft.base, recommended: false });
  const asInput = (t: Tier): TierInput => ({ name_en: t.name_en, name_la: t.name_la, suits_en: t.suits_en, suits_la: t.suits_la, limits: { ...t.limits }, options: { ...t.options }, features: [...t.features], price: t.price, recommended: t.recommended });

  return (
    <div className="stack" style={{ paddingBottom: dirty ? 96 : 0 }}>
      <div className="page-title">
        <div>
          <h1 style={{ fontSize: 24 }}>Plans and prices</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>All prices are Lao kip per month. Yearly = monthly × {draft.yearly_months}. Schools never see this page.</p>
        </div>
        {owner && <button className="btn btn-primary" onClick={() => setEditing({ id: null, tier: blank() })}><Plus size={18} /> New tier</button>}
      </div>
      {msg && <div className="alert good" role="status">{msg}</div>}
      {(saveList.error || archive.error) && <div className="alert danger" role="alert">{errText(saveList.error ?? archive.error)}</div>}

      <section aria-labelledby="tiers-h">
        <h2 id="tiers-h" className="sec-h">Tiers <span className="muted">{active.length} on sale</span></h2>
        {dirty && <p className="hint" style={{ marginTop: 0 }}>List prices on the cards use your unsaved price list changes.</p>}
        <div className="tier-grid">
          {active.map((t) => (
            <TierCard key={t.id} t={t} list={draft} owner={owner}
              onEdit={() => setEditing({ id: t.id, tier: asInput(t) })}
              onCopy={() => setEditing({ id: null, tier: { ...asInput(t), name_en: `${t.name_en} copy`, name_la: t.name_la, recommended: false } })}
              onArchive={() => archive.mutate({ id: t.id, archived: true })} />
          ))}
        </div>
        {archived.length > 0 && (
          <details className="archived">
            <summary>Archived tiers ({archived.length})</summary>
            <table className="t" style={{ marginTop: 8 }}>
              <thead><tr><th>Tier</th><th className="num">Monthly</th><th className="num">Schools on it</th><th /></tr></thead>
              <tbody>{archived.map((t) => <tr key={t.id}><td>{t.name_en} <span className="muted" lang="lo">{t.name_la}</span></td><td className="num">{kip(t.price)}</td><td className="num">{t.schools}</td><td style={{ textAlign: "right" }}>{owner && <button className="btn btn-outline btn-sm" onClick={() => archive.mutate({ id: t.id, archived: false })}><ArchiveRestore size={16} /> Put back on sale</button>}</td></tr>)}</tbody>
            </table>
          </details>
        )}
      </section>

      <section aria-labelledby="list-h">
        <h2 id="list-h" className="sec-h">Price list <span className="muted">{q.data.updated_at ? `saved ${new Date(q.data.updated_at).toLocaleString("en-GB")}` : "the agreed starting prices, not saved yet"}</span></h2>
        <fieldset disabled={!owner} className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <ListEditor list={draft} tiers={active} savedKeys={savedKeys} onChange={(l) => (setMsg(null), setDraft(l))} />
        </fieldset>
      </section>

      {dirty && owner && (
        <div className="savebar" role="region" aria-label="Unsaved price list">
          <span>You have unsaved changes to the price list.</span>
          <div className="row">
            <button className="btn btn-ghost" onClick={() => setDraft(clone(q.data.list))}>Discard</button>
            <button className="btn btn-primary" onClick={() => saveList.mutate(draft)} disabled={saveList.isPending}>{saveList.isPending ? "Saving…" : "Save price list"}</button>
          </div>
        </div>
      )}

      {editing && <TierEditor id={editing.id} initial={editing.tier} list={draft} onClose={() => setEditing(null)} onSaved={(name) => (setEditing(null), setMsg(`${name} saved.`))} />}
    </div>
  );
}

function TierCard({ t, list, owner, onEdit, onCopy, onArchive }: { t: Tier; list: PriceList; owner: boolean; onEdit: () => void; onCopy: () => void; onArchive: () => void }) {
  const L = listPrice(list, t);
  const pct = saving(L.sum, t.price);
  const feats = list.features.filter((f) => t.features.includes(f.key));
  return (
    <article className={`card tier${t.recommended ? " rec" : ""}`}>
      <div className="tier-body">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "start" }}>
          <div><h3>{t.name_en}</h3><div className="muted" lang="lo">{t.name_la}</div></div>
          {t.recommended && <span className="badge gold"><Star size={12} /> Recommended</span>}
        </div>
        <div className="tier-price">{num(t.price)}<span> ₭ / month</span></div>
        <div className="muted" style={{ fontSize: 14 }}>{kip(t.price * list.yearly_months)} a year</div>
        <div className={`tier-save ${pct !== null ? "good" : "warn"}`}>
          List price {kip(L.sum)} · {pct !== null ? `saves ${pct}%` : t.price === L.sum ? "same as the list" : `${kip(t.price - L.sum)} over the list`}
        </div>
        <ul className="tier-limits">
          {UNIT_KEYS.map((k) => <li key={k}><span>{UNIT_LABEL[k].name}</span><b>{num(t.limits[k])}</b></li>)}
          {list.options.map((o) => <li key={o.key}><span>{o.name_en}</span><b>{o.choices[t.options[o.key] ?? 0]?.name_en ?? "–"}</b></li>)}
        </ul>
        <div className="row wrap" style={{ gap: 6 }}>{feats.length ? feats.map((f) => <span key={f.key} className="badge">{f.name_en}</span>) : <span className="muted" style={{ fontSize: 14 }}>No extra features</span>}</div>
        {t.suits_en && <p className="muted" style={{ fontSize: 14, margin: 0 }}>Suits: {t.suits_en}</p>}
        <div className="muted" style={{ fontSize: 13 }}>{t.schools === 1 ? "1 school on this tier" : `${t.schools} schools on this tier`}</div>
      </div>
      {owner && (
        <div className="tier-actions">
          <button className="btn btn-outline btn-sm" onClick={onEdit}><Pencil size={16} /> Edit</button>
          <button className="btn btn-ghost btn-sm" onClick={onCopy}><Copy size={16} /> Duplicate</button>
          <button className="btn btn-ghost btn-sm" onClick={onArchive} title="Stop selling this tier. Schools on it keep their plan."><Archive size={16} /> Archive</button>
        </div>
      )}
    </article>
  );
}

function TierEditor({ id, initial, list, onClose, onSaved }: { id: string | null; initial: TierInput; list: PriceList; onClose: () => void; onSaved: (name: string) => void }) {
  const qc = useQueryClient();
  const [t, setT] = useState<TierInput>(initial);
  const [off, setOff] = useState(10);
  const L = useMemo(() => listPrice(list, t), [list, t]);
  const pct = saving(L.sum, t.price);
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
      <aside className="drawer-r wide" role="dialog" aria-modal="true" aria-label={id ? `Edit ${initial.name_en}` : "New tier"}>
        <header>
          <h2 style={{ fontSize: 20, flex: 1 }}>{id ? `Edit ${initial.name_en}` : "New tier"}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        <form id="tier-f" className="tier-editor" noValidate onSubmit={(e) => (e.preventDefault(), save.mutate())}>
          <div className="stack">
            <section>
              <div className="form-grid">
                <Field label="Name (English)"><input className="input" value={t.name_en} onChange={(e) => setT({ ...t, name_en: e.target.value })} required autoFocus /></Field>
                <Field label="Name (Lao)"><input className="input" lang="lo" value={t.name_la} onChange={(e) => setT({ ...t, name_la: e.target.value })} required /></Field>
                <Field label="Suits (English, optional)"><input className="input" value={t.suits_en ?? ""} onChange={(e) => setT({ ...t, suits_en: e.target.value || null })} placeholder="A department with residents and interns" /></Field>
                <Field label="Suits (Lao, optional)"><input className="input" lang="lo" value={t.suits_la ?? ""} onChange={(e) => setT({ ...t, suits_la: e.target.value || null })} /></Field>
              </div>
            </section>
            <section>
              <h3>What's included</h3>
              <table className="t lines">
                <thead><tr><th>Item</th><th>Amount</th><th className="num">Adds a month</th></tr></thead>
                <tbody>
                  {UNIT_KEYS.map((k) => (
                    <tr key={k}>
                      <td>{UNIT_LABEL[k].name}<div className="hint">{num(list.included[k])} in the platform fee, then {kip(list.unit_prices[k])} each</div></td>
                      <td><Num value={t.limits[k]} step={k === "users" ? 50 : 1} width={110} label={UNIT_LABEL[k].name} onChange={(n) => setT({ ...t, limits: { ...t.limits, [k]: n } })} /></td>
                      <td className={`num${extra(k) ? "" : " muted"}`}>{num(extra(k))}</td>
                    </tr>
                  ))}
                  {list.options.map((o) => (
                    <tr key={o.key}>
                      <td>{o.name_en}</td>
                      <td><select className="select" aria-label={o.name_en} value={t.options[o.key] ?? 0} onChange={(e) => setT({ ...t, options: { ...t.options, [o.key]: Number(e.target.value) } })}>{o.choices.map((c, i) => <option key={i} value={i}>{c.name_en}</option>)}</select></td>
                      <td className="num">{num(o.choices[t.options[o.key] ?? 0]?.price ?? 0)}</td>
                    </tr>
                  ))}
                  {list.features.map((f) => (
                    <tr key={f.key}>
                      <td colSpan={2}><label className="row" style={{ gap: 10, cursor: "pointer" }}><input type="checkbox" className="cb" checked={t.features.includes(f.key)} onChange={(e) => setT({ ...t, features: e.target.checked ? [...t.features, f.key] : t.features.filter((x) => x !== f.key) })} />{f.name_en}</label></td>
                      <td className={`num${t.features.includes(f.key) ? "" : " muted"}`}>{num(t.features.includes(f.key) ? f.price : 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <aside className="quote" aria-live="polite">
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>LIST PRICE</div>
            <table className="qlines"><tbody>
              <tr><td>Platform fee</td><td>{num(L.base)}</td></tr>
              <tr><td>Extra amounts</td><td>{num(L.extras)}</td></tr>
              <tr><td>Service level</td><td>{num(L.options)}</td></tr>
              <tr><td>Features</td><td>{num(L.features)}</td></tr>
              <tr className="tot"><td>On the list</td><td>{num(L.sum)}</td></tr>
            </tbody></table>
            <Field label="Tier price, per month (₭)"><Num value={t.price} step={50000} width={170} label="Tier price per month" onChange={(n) => setT({ ...t, price: n })} /></Field>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setT({ ...t, price: Math.round((L.sum * (1 - off / 100)) / 10000) * 10000 })}>Set to list −</button>
              <Num value={off} step={1} width={70} label="Discount percent" suffix="%" onChange={(n) => setOff(Math.min(90, n))} />
            </div>
            <div className={`tier-save ${pct !== null ? "good" : "warn"}`}>{pct !== null ? `Saves ${pct}% (${kip(L.sum - t.price)}) against the list` : t.price === L.sum ? "Same as the list price" : `${kip(t.price - L.sum)} more than the list`}</div>
            <div className="qyear">{kip(t.price * list.yearly_months)} <span>a year (× {list.yearly_months})</span></div>
            <label className="row" style={{ gap: 10, cursor: "pointer", fontWeight: 600 }}><input type="checkbox" className="cb" checked={t.recommended} onChange={(e) => setT({ ...t, recommended: e.target.checked })} /> Mark as recommended</label>
            {save.isError && <div className="alert danger" role="alert">{errText(save.error)}</div>}
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" form="tier-f" disabled={save.isPending || !t.name_en || !t.name_la}>{save.isPending ? "Saving…" : id ? "Save tier" : "Create tier"}</button>
            </div>
          </aside>
        </form>
      </aside>
    </>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <div className="panel"><h3 style={{ marginBottom: sub ? 2 : 12 }}>{title}</h3>{sub && <p className="muted" style={{ fontSize: 14, margin: "0 0 12px" }}>{sub}</p>}{children}</div>;
}

function ListEditor({ list, tiers, savedKeys, onChange }: { list: PriceList; tiers: Tier[]; savedKeys: { options: Set<string>; features: Set<string> }; onChange: (l: PriceList) => void }) {
  const set = (patch: Partial<PriceList>) => onChange({ ...list, ...patch });
  const setOpt = (i: number, o: Option) => set({ options: list.options.map((x, j) => (j === i ? o : x)) });
  const setFeat = (i: number, f: Feature) => set({ features: list.features.map((x, j) => (j === i ? f : x)) });
  const usedBy = (pred: (t: Tier) => boolean) => tiers.filter(pred).map((t) => t.name_en);
  const uniqueKey = (base: string, taken: string[]) => { let k = base, n = 2; while (taken.includes(k)) k = `${base}_${n++}`; return k; };
  return (
    <div className="list-grid">
      <Panel title="Platform fee" sub="Every school pays this. It covers the public site, classroom, QR attendance and the amounts below.">
        <div className="form-grid">
          <Field label="Platform fee per month (₭)"><Num value={list.base} step={50000} label="Platform fee" onChange={(n) => set({ base: n })} /></Field>
          <Field label="Minimum monthly price (₭)" hint="0 = no minimum."><Num value={list.min} step={50000} label="Minimum monthly price" onChange={(n) => set({ min: n })} /></Field>
        </div>
      </Panel>

      <Panel title="Amounts and extra prices" sub="Included in the platform fee, then the price for each extra one, per month.">
        <table className="t lines">
          <thead><tr><th>Item</th><th>Included</th><th>Each extra (₭)</th></tr></thead>
          <tbody>{UNIT_KEYS.map((k) => (
            <tr key={k}>
              <td>{UNIT_LABEL[k].name}{UNIT_LABEL[k].hint && <div className="hint">{UNIT_LABEL[k].hint}</div>}</td>
              <td><Num value={list.included[k]} step={1} width={100} label={`${UNIT_LABEL[k].name} included`} onChange={(n) => set({ included: { ...list.included, [k]: n } })} /></td>
              <td><Num value={list.unit_prices[k]} step={100} width={120} label={`Price per extra ${UNIT_LABEL[k].name}`} onChange={(n) => set({ unit_prices: { ...list.unit_prices, [k]: n } })} /></td>
            </tr>
          ))}</tbody>
        </table>
      </Panel>

      <Panel title="Service levels" sub="Each tier picks one choice per service level. The first choice is the basic one.">
        <div className="stack">
          {list.options.map((o, i) => {
            const users = usedBy((t) => (t.options[o.key] ?? 0) > 0);
            return (
              <div key={i} className="opt-block">
                <div className="row wrap" style={{ alignItems: "end" }}>
                  <Field label="Name (English)"><input className="input" value={o.name_en} onChange={(e) => setOpt(i, { ...o, name_en: e.target.value, key: savedKeys.options.has(o.key) ? o.key : uniqueKey(keyFrom(e.target.value), list.options.filter((_, j) => j !== i).map((x) => x.key)) })} /></Field>
                  <Field label="Name (Lao)"><input className="input" lang="lo" value={o.name_la} onChange={(e) => setOpt(i, { ...o, name_la: e.target.value })} /></Field>
                  <button type="button" className="icon-btn" aria-label={`Remove ${o.name_en}`} title={users.length ? `Used by ${users.join(", ")}` : "Remove"} onClick={() => (!users.length || confirmRemove(o.name_en, users)) && set({ options: list.options.filter((_, j) => j !== i) })}><Trash2 size={18} /></button>
                </div>
                <table className="t lines" style={{ marginTop: 8 }}>
                  <thead><tr><th>Choice (English)</th><th>Choice (Lao)</th><th>Per month (₭)</th><th /></tr></thead>
                  <tbody>{o.choices.map((c, ci) => (
                    <tr key={ci}>
                      <td><input className="input" aria-label="Choice name (English)" value={c.name_en} onChange={(e) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, name_en: e.target.value } : x)) })} /></td>
                      <td><input className="input" lang="lo" aria-label="Choice name (Lao)" value={c.name_la} onChange={(e) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, name_la: e.target.value } : x)) })} /></td>
                      <td><Num value={c.price} step={10000} width={120} label={`${c.name_en} price`} onChange={(n) => setOpt(i, { ...o, choices: o.choices.map((x, j) => (j === ci ? { ...x, price: n } : x)) })} /></td>
                      <td>{o.choices.length > 1 && <button type="button" className="icon-btn" aria-label={`Remove ${c.name_en}`} onClick={() => setOpt(i, { ...o, choices: o.choices.filter((_, j) => j !== ci) })}><Trash2 size={16} /></button>}</td>
                    </tr>
                  ))}</tbody>
                </table>
                {o.choices.length < 8 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpt(i, { ...o, choices: [...o.choices, { name_en: "New choice", name_la: "ທາງເລືອກໃໝ່", price: 0 }] })}><Plus size={16} /> Add choice</button>}
              </div>
            );
          })}
          <button type="button" className="btn btn-outline btn-sm" style={{ alignSelf: "start" }} onClick={() => set({ options: [...list.options, { key: uniqueKey("service", list.options.map((x) => x.key)), name_en: "New service level", name_la: "ລະດັບບໍລິການໃໝ່", choices: [{ name_en: "Basic", name_la: "ພື້ນຖານ", price: 0 }] }] })}><Plus size={16} /> Add service level</button>
        </div>
      </Panel>

      <Panel title="Features" sub="Extras a tier can include, each with a monthly price.">
        <table className="t lines">
          <thead><tr><th>Feature (English)</th><th>Feature (Lao)</th><th>Per month (₭)</th><th /></tr></thead>
          <tbody>{list.features.map((f, i) => {
            const users = usedBy((t) => t.features.includes(f.key));
            return (
              <tr key={i}>
                <td><input className="input" aria-label="Feature name (English)" value={f.name_en} onChange={(e) => setFeat(i, { ...f, name_en: e.target.value, key: savedKeys.features.has(f.key) ? f.key : uniqueKey(keyFrom(e.target.value), list.features.filter((_, j) => j !== i).map((x) => x.key)) })} /></td>
                <td><input className="input" lang="lo" aria-label="Feature name (Lao)" value={f.name_la} onChange={(e) => setFeat(i, { ...f, name_la: e.target.value })} /></td>
                <td><Num value={f.price} step={10000} width={120} label={`${f.name_en} price`} onChange={(n) => setFeat(i, { ...f, price: n })} /></td>
                <td><button type="button" className="icon-btn" aria-label={`Remove ${f.name_en}`} title={users.length ? `Used by ${users.join(", ")}` : "Remove"} onClick={() => (!users.length || confirmRemove(f.name_en, users)) && set({ features: list.features.filter((_, j) => j !== i) })}><Trash2 size={16} /></button></td>
              </tr>
            );
          })}</tbody>
        </table>
        <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => set({ features: [...list.features, { key: uniqueKey("feature", list.features.map((x) => x.key)), name_en: "New feature", name_la: "ຄຸນສົມບັດໃໝ່", desc_en: "", desc_la: "", price: 0 }] })}><Plus size={16} /> Add feature</button>
      </Panel>

      <Panel title="One-time fees and rules">
        <div className="form-grid">
          <Field label="Implementation fee, one-time (₭)"><Num value={list.implementation} step={1000000} label="Implementation fee" onChange={(n) => set({ implementation: n })} /></Field>
          <Field label="Day rate for custom work (₭)"><Num value={list.day_rate} step={50000} label="Day rate" onChange={(n) => set({ day_rate: n })} /></Field>
          <Field label="Care fee" hint="Share of a custom feature's build fee, each month."><Num value={list.care_pct} step={0.5} width={90} label="Care fee percent" suffix="% a month" onChange={(n) => set({ care_pct: Math.min(100, n) })} /></Field>
          <Field label="Yearly price" hint="Pay a year up front, pay this many months."><Num value={list.yearly_months} step={1} width={90} label="Months paid for a year" suffix="months" onChange={(n) => set({ yearly_months: Math.min(12, Math.max(1, Math.round(n))) })} /></Field>
        </div>
      </Panel>
    </div>
  );
}

function confirmRemove(name: string, tiers: string[]) {
  return window.confirm(`${name} is part of ${tiers.join(", ")}. Remove it from the price list? Those tiers stop counting it once you save.`);
}
