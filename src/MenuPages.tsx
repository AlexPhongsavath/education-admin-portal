/**
 * A school's public menu and its own pages: pick a template when creating a school, and edit the menu
 * later from the school drawer. The school's admin edits the same setting in its own
 * Settings → Menu & pages; whoever saves last wins. The templates themselves are edited on the
 * Templates page (TemplatesPage.tsx), with the same editor.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, LayoutList, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type Tenant } from "./api";
import { L, t, type Key } from "./i18n";
import { errText, Field, Modal } from "./ui";

export type PageLayout = "cards" | "people" | "posts" | "text";
export type Look = "medical" | "general";
export interface PageGroup { id: string; name_la: string; name_en: string }
export interface MenuItem { id: string; type: "builtin" | "custom"; on: boolean; label_la: string; label_en: string; layout?: PageLayout; groups?: PageGroup[] }
export interface MenuSettings { sector: string; look?: Look; items: MenuItem[] }
export interface MenuTemplate { id: string; name_la: string; name_en: string; look: Look; items: MenuItem[]; schools: number }
export interface Templates {
  builtins: { id: string; label_la: string; label_en: string }[];
  templates: MenuTemplate[];
  saved: boolean; // false: the four built-in templates, never edited
}

const LAYOUTS: PageLayout[] = ["cards", "people", "posts", "text"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const toSlug = (s: string) => s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, 40);

export const useMenuTemplates = () => useQuery({ queryKey: ["menu-templates"], queryFn: () => api<Templates>("/menu-templates") });
/** Menus saved before looks existed: medical for the medical sector, general otherwise. */
export const lookOf = (m: Pick<MenuSettings, "sector" | "look">): Look => m.look ?? (m.sector === "medical" ? "medical" : "general");
export const onPages = (items: MenuItem[]) => items.filter((x) => x.on).map((x) => L(x, "label")).join(" · ");

export function menuProblem(items: MenuItem[]): string | null {
  const ids = new Set<string>();
  for (const x of items) {
    if (!x.label_la.trim() || !x.label_en.trim() || !SLUG.test(x.id) || ids.has(x.id)) return t("menu.invalid");
    ids.add(x.id);
    const g = x.groups ?? [];
    if (g.some((y) => !SLUG.test(y.id) || !y.name_la.trim() || !y.name_en.trim()) || new Set(g.map((y) => y.id)).size !== g.length) return t("menu.invalid");
  }
  return null;
}

/** New school: which template its menu starts from, with the pages each one shows. */
export function SectorPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const q = useMenuTemplates();
  const list = q.data?.templates;
  const sel = list?.find((x) => x.id === value);
  useEffect(() => {
    if (list?.length && !sel) onChange(list[0]!.id); // the chosen template was deleted, or none chosen yet
  }, [list, sel, onChange]);
  return (
    <div className="full field">
      <span className="label">{t("menu.sector")}</span>
      <div className="row" role="radiogroup" aria-label={t("menu.sector")} style={{ flexWrap: "wrap", gap: 8 }}>
        {list?.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={value === x.id} className={`btn btn-sm ${value === x.id ? "btn-primary" : "btn-outline"}`} onClick={() => onChange(x.id)}>{L(x, "name")}</button>
        ))}
      </div>
      {sel && <span className="hint">{t("menu.sectorPages")}: {onPages(sel.items)}</span>}
    </div>
  );
}

/** Medical or general art and icons on the school's website. */
export function LookPicker({ value, onChange }: { value: Look; onChange: (l: Look) => void }) {
  return (
    <div className="field">
      <span className="label">{t("menu.look")}</span>
      <div className="row" role="radiogroup" aria-label={t("menu.look")} style={{ gap: 8 }}>
        {(["medical", "general"] as const).map((l) => (
          <button key={l} type="button" role="radio" aria-checked={value === l} className={`btn btn-sm ${value === l ? "btn-primary" : "btn-outline"}`} onClick={() => onChange(l)}>{t(`menu.look.${l}`)}</button>
        ))}
      </div>
      <span className="hint">{t("menu.lookHint")}</span>
    </div>
  );
}

/** The drawer's section: a short summary of the menu and the button that opens the editor. */
export function MenuSection({ s, owner }: { s: Tenant; owner: boolean }) {
  const q = useQuery({ queryKey: ["tenant-menu", s.id], queryFn: () => api<MenuSettings>(`/tenants/${s.id}/menu`) });
  const tpl = useMenuTemplates();
  const [open, setOpen] = useState(false);
  const sector = tpl.data?.templates.find((x) => x.id === q.data?.sector);
  return (
    <section>
      <h3 className="row" style={{ gap: 6 }}><LayoutList size={16} /> {t("menu.title")}</h3>
      {q.isError && <div className="alert danger">{errText(q.error)}</div>}
      {q.data && (
        <>
          <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>
            {sector ? L(sector, "name") : t("menu.sectorCustom")} · {t(`menu.look.${lookOf(q.data)}`)} · {t("menu.count", { n: q.data.items.filter((x) => x.on).length, c: q.data.items.filter((x) => x.type === "custom").length })}
          </p>
          <p style={{ fontSize: 14 }}>{onPages(q.data.items)}</p>
          {owner && <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>{t("menu.edit")}</button>}
        </>
      )}
      {open && q.data && <MenuDialog s={s} value={q.data} onClose={() => setOpen(false)} />}
    </section>
  );
}

function MenuDialog({ s, value, onClose }: { s: Tenant; value: MenuSettings; onClose: () => void }) {
  const qc = useQueryClient();
  const tpl = useMenuTemplates();
  const [m, setM] = useState<MenuSettings>({ ...value, look: lookOf(value) });
  const [saved] = useState(() => new Set(value.items.filter((x) => x.type === "custom").map((x) => x.id)));
  const [ok, setOk] = useState(true);
  const save = useMutation({
    mutationFn: () => api<MenuSettings>(`/tenants/${s.id}/menu`, { method: "PUT", body: m }),
    onSuccess: () => (void qc.invalidateQueries({ queryKey: ["tenant-menu", s.id] }), void qc.invalidateQueries({ queryKey: ["menu-templates"] }), onClose()),
  });
  /** Start again from a template. Own pages not in it are kept, switched off, so their items aren't lost from view. */
  const applyTemplate = (id: string) => {
    const x = tpl.data?.templates.find((y) => y.id === id);
    if (!x || !window.confirm(t("menu.applyConfirm", { name: L(x, "name") }))) return;
    const keep = m.items.filter((c) => c.type === "custom" && !x.items.some((y) => y.id === c.id)).map((c) => ({ ...c, on: false }));
    setM({ sector: x.id, look: x.look, items: [...structuredClone(x.items), ...keep] });
  };
  return (
    <Modal title={`${t("menu.title")} · ${L(s, "name")}`} onClose={onClose}
      foot={<><button className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" disabled={save.isPending || !ok} onClick={() => save.mutate()}>{t("common.save")}</button></>}>
      {save.isError && <div className="alert danger" style={{ marginBottom: 12 }}>{errText(save.error)}</div>}
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", marginBottom: 12 }}>
        <p className="muted" style={{ margin: 0, fontSize: 14, flex: "1 1 300px" }}>{t("menu.intro")}</p>
        <select className="select" style={{ width: "auto" }} value="" onChange={(e) => applyTemplate(e.target.value)} aria-label={t("menu.apply")}>
          <option value="">{t("menu.apply")}…</option>
          {tpl.data?.templates.map((x) => <option key={x.id} value={x.id}>{L(x, "name")}</option>)}
        </select>
      </div>
      <div style={{ marginBottom: 16 }}><LookPicker value={m.look ?? "general"} onChange={(look) => setM({ ...m, look })} /></div>
      <MenuItemsEditor items={m.items} onChange={(items) => setM((x) => ({ ...x, items }))} saved={saved} onValid={setOk} />
      <p className="muted" style={{ fontSize: 13 }}>{t("menu.itemsWhere")}</p>
    </Modal>
  );
}

/**
 * The page list: order, on/off, Lao and English names, and own pages with their layout and groups.
 * Used for a school's menu and for a template. `saved`: own pages that already exist (not marked New).
 */
export function MenuItemsEditor({ items, onChange, saved, onValid }: { items: MenuItem[]; onChange: (items: MenuItem[]) => void; saved?: Set<string>; onValid: (ok: boolean) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<MenuItem | null>(null);
  const upd = (i: number, patch: Partial<MenuItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const problem = menuProblem(adding ? [...items, adding] : items);
  useEffect(() => onValid(!problem && !adding), [problem, adding, onValid]);
  const btn = { width: 34, height: 34 };
  return (
    <>
      <div className="panel" style={{ padding: 0 }}>
        {items.map((x, i) => (
          <div key={`${x.type}:${x.id}:${i}`} style={{ borderBottom: "1px solid var(--line)", padding: "10px 12px", opacity: x.on ? 1 : 0.6 }}>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="icon-btn" style={btn} aria-label={t("menu.up")} title={t("menu.up")} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="icon-btn" style={btn} aria-label={t("menu.down")} title={t("menu.down")} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
              <label className="toggle"><input type="checkbox" checked={x.on} onChange={(e) => upd(i, { on: e.target.checked })} aria-label={t("menu.show")} /></label>
              <input className="input" style={{ flex: "1 1 160px" }} lang="lo" value={x.label_la} onChange={(e) => upd(i, { label_la: e.target.value })} aria-label={`${t("menu.name")} ລາວ`} placeholder="ລາວ" />
              <input className="input" style={{ flex: "1 1 160px" }} lang="en" value={x.label_en} onChange={(e) => upd(i, { label_en: e.target.value })} aria-label={`${t("menu.name")} EN`} placeholder="English" />
              {x.type === "builtin" ? <span className="badge muted">{t("menu.builtin")}</span> : (
                <select className="select" style={{ width: "auto", minHeight: 34, padding: "4px 30px 4px 10px" }} value={x.layout ?? "cards"} onChange={(e) => upd(i, { layout: e.target.value as PageLayout })} aria-label={t("menu.layout")} title={t(`menu.layoutHint.${x.layout ?? "cards"}` as Key)}>
                  {LAYOUTS.map((l) => <option key={l} value={l}>{t(`menu.layout.${l}` as Key)}</option>)}
                </select>
              )}
              {x.type === "custom" && <button type="button" className="icon-btn" style={btn} aria-label={t("menu.removePage")} title={t("menu.removePage")} onClick={() => window.confirm(t("menu.confirmRemove")) && onChange(items.filter((_, j) => j !== i))}><Trash2 size={16} /></button>}
            </div>
            {x.type === "custom" && (
              <div style={{ marginLeft: 76, marginTop: 4 }}>
                <span className="muted mono" style={{ fontSize: 13 }}>/p/{x.id}</span>
                {saved && !saved.has(x.id) && <span className="badge good" style={{ marginLeft: 8 }}>{t("menu.new")}</span>}
                {x.layout !== "text" && (
                  <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} onClick={() => setOpen(open === x.id ? null : x.id)} aria-expanded={open === x.id}>
                    {open === x.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {t("menu.groups")} ({x.groups?.length ?? 0})
                  </button>
                )}
                {open === x.id && <Groups item={x} onChange={(groups) => upd(i, { groups })} />}
              </div>
            )}
          </div>
        ))}
      </div>
      {adding ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 16, marginTop: 0 }}>{t("menu.newPage")}</h3>
          <div className="form-grid">
            <Field label={`${t("menu.name")} (ລາວ)`}><input className="input" lang="lo" value={adding.label_la} onChange={(e) => setAdding({ ...adding, label_la: e.target.value })} autoFocus /></Field>
            <Field label={`${t("menu.name")} (EN)`}><input className="input" lang="en" value={adding.label_en} onChange={(e) => setAdding({ ...adding, label_en: e.target.value, id: adding.id && adding.id !== toSlug(adding.label_en) ? adding.id : toSlug(e.target.value) })} /></Field>
            <Field label={t("menu.address")} hint={t("menu.addressHint")}><div className="row" style={{ gap: 4 }}><span className="muted mono">/p/</span><input className="input mono" value={adding.id} onChange={(e) => setAdding({ ...adding, id: toSlug(e.target.value) })} /></div></Field>
            <Field label={t("menu.layout")} hint={t(`menu.layoutHint.${adding.layout ?? "cards"}` as Key)}>
              <select className="select" value={adding.layout} onChange={(e) => setAdding({ ...adding, layout: e.target.value as PageLayout })}>
                {LAYOUTS.map((l) => <option key={l} value={l}>{t(`menu.layout.${l}` as Key)}</option>)}
              </select>
            </Field>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(null)}>{t("common.cancel")}</button>
            <button type="button" className="btn btn-outline" disabled={!!problem} onClick={() => (onChange([...items, adding]), setAdding(null))}><Plus size={16} /> {t("common.add")}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-outline" style={{ marginTop: 16 }} onClick={() => setAdding({ id: "", type: "custom", on: true, label_la: "", label_en: "", layout: "cards", groups: [] })}><Plus size={16} /> {t("menu.addPage")}</button>
      )}
      {problem && <div className="alert warn" style={{ marginTop: 16 }}>{problem}</div>}
    </>
  );
}

function Groups({ item, onChange }: { item: MenuItem; onChange: (g: PageGroup[]) => void }) {
  const g = item.groups ?? [];
  const set = (i: number, k: keyof PageGroup, v: string) => onChange(g.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
      <span className="hint">{t("menu.groupsHint")}</span>
      {g.map((x, i) => (
        <div key={i} className="row" style={{ gap: 8 }}>
          <input className="input mono" style={{ maxWidth: 120 }} value={x.id} onChange={(e) => set(i, "id", toSlug(e.target.value))} aria-label="ID" placeholder="ID" />
          <input className="input" lang="lo" value={x.name_la} onChange={(e) => set(i, "name_la", e.target.value)} aria-label="ລາວ" placeholder="ຊື່ (ລາວ)" />
          <input className="input" lang="en" value={x.name_en} onChange={(e) => set(i, "name_en", e.target.value)} aria-label="English" placeholder="Name (English)" />
          <button type="button" className="icon-btn" aria-label={t("common.removeX", { name: x.name_en || x.id })} onClick={() => onChange(g.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => onChange([...g, { id: `group-${g.length + 1}`, name_la: "", name_en: "" }])}><Plus size={14} /> {t("menu.addGroup")}</button>
    </div>
  );
}
