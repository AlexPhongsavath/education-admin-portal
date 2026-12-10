/**
 * Templates: the starting menus offered in New school. Owners create, edit, duplicate, reorder and delete
 * them; a school gets a copy when it's created, so changing a template never changes a school.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Copy, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { api } from "./api";
import { L, L2, lang1, lang2, t } from "./i18n";
import { LookPicker, MenuItemsEditor, onPages, useMenuTemplates, type Look, type MenuItem, type MenuTemplate, type Templates } from "./MenuPages";
import { errText, Field, Modal } from "./ui";

interface Draft { name_la: string; name_en: string; look: Look; items: MenuItem[] }

export function TemplatesPage({ owner }: { owner: boolean }) {
  const qc = useQueryClient();
  const q = useMenuTemplates();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const done = (r: Templates, text?: string) => (qc.setQueryData(["menu-templates"], r), setMsg(text ?? null));
  const remove = useMutation({
    mutationFn: (x: MenuTemplate) => api<Templates>(`/menu-templates/${x.id}`, { method: "DELETE" }),
    onSuccess: (r, x) => done(r, t("tpl.deleted", { name: L(x, "name") })),
  });
  const order = useMutation({ mutationFn: (ids: string[]) => api<Templates>("/menu-templates/order", { method: "PUT", body: { ids } }), onSuccess: (r) => done(r) });
  const reset = useMutation({ mutationFn: () => api<Templates>("/menu-templates/reset-template", { method: "POST" }), onSuccess: (r) => done(r, t("tpl.resetDone")) });
  const err = remove.error ?? order.error ?? reset.error;

  if (q.isError) return <div className="alert danger">{errText(q.error)}</div>;
  if (!q.data) return <p className="muted">{t("common.loading")}</p>;
  const list = q.data.templates;
  const blank = (): Draft => ({ name_la: "", name_en: "", look: "general", items: q.data.builtins.map((b) => ({ id: b.id, type: "builtin", on: true, label_la: b.label_la, label_en: b.label_en })) });
  const move = (i: number, d: -1 | 1) => {
    const ids = list.map((x) => x.id);
    [ids[i], ids[i + d]] = [ids[i + d]!, ids[i]!];
    order.mutate(ids);
  };
  return (
    <div className="stack">
      <div className="page-title">
        <div>
          <h1 style={{ fontSize: 24 }}>{t("tpl.title")}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>{t("tpl.intro")}</p>
        </div>
        {owner && (
          <div className="row">
            <button className="btn btn-ghost" disabled={reset.isPending || !q.data.saved} onClick={() => window.confirm(t("tpl.resetConfirm")) && reset.mutate()}><RotateCcw size={18} /> {t("tpl.reset")}</button>
            <button className="btn btn-primary" onClick={() => (setMsg(null), setEditing({ id: null, draft: blank() }))}><Plus size={18} /> {t("tpl.new")}</button>
          </div>
        )}
      </div>
      {msg && <div className="alert good" role="status">{msg}</div>}
      {err && <div className="alert danger" role="alert">{errText(err)}</div>}
      <div className="tier-grid">
        {list.map((x, i) => (
          <article key={x.id} className="card tier">
            <div className="tier-body">
              <div className="row" style={{ justifyContent: "space-between", alignItems: "start", flexWrap: "nowrap" }}>
                <div><h3 lang={lang1()}>{L(x, "name")}</h3><div className="muted" lang={lang2()}>{L2(x, "name")}</div></div>
                <span className={`badge${x.look === "medical" ? " gold" : ""}`}>{t(`menu.look.${x.look}`)}</span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>{t("menu.count", { n: x.items.filter((y) => y.on).length, c: x.items.filter((y) => y.type === "custom").length })}</div>
              <p style={{ fontSize: 14, margin: 0 }}>{onPages(x.items)}</p>
              {x.items.some((y) => y.type === "custom") && (
                <ul className="tier-limits">
                  {x.items.filter((y) => y.type === "custom").map((y) => <li key={y.id}><span>{L(y, "label")}{!y.on && ` (${t("tpl.off")})`}</span><b>{t(`menu.layout.${y.layout ?? "cards"}`)}</b></li>)}
                </ul>
              )}
              <div className="muted" style={{ fontSize: 13, marginTop: "auto" }}>{x.schools === 1 ? t("tpl.schoolsOne") : t("tpl.schoolsN", { n: x.schools })}</div>
            </div>
            {owner && (
              <div className="tier-actions">
                <button className="btn btn-outline btn-sm" onClick={() => (setMsg(null), setEditing({ id: x.id, draft: { name_la: x.name_la, name_en: x.name_en, look: x.look, items: structuredClone(x.items) } }))}><Pencil size={16} /> {t("tpl.edit")}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => (setMsg(null), setEditing({ id: null, draft: { name_la: t("tpl.copyLa", { name: x.name_la }), name_en: t("tpl.copyEn", { name: x.name_en }), look: x.look, items: structuredClone(x.items) } }))}><Copy size={16} /> {t("tpl.duplicate")}</button>
                <button className="btn btn-ghost btn-sm" disabled={list.length === 1 || remove.isPending} title={list.length === 1 ? t("tpl.lastOne") : undefined}
                  onClick={() => window.confirm(t("tpl.deleteConfirm", { name: L(x, "name") })) && remove.mutate(x)}><Trash2 size={16} /> {t("common.remove")}</button>
                <span style={{ flex: 1 }} />
                <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label={t("menu.up")} title={t("menu.up")} disabled={i === 0 || order.isPending} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
                <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label={t("menu.down")} title={t("menu.down")} disabled={i === list.length - 1 || order.isPending} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
              </div>
            )}
          </article>
        ))}
      </div>
      {editing && <TemplateDialog id={editing.id} initial={editing.draft} onClose={() => setEditing(null)} onSaved={(r, name) => (done(r, t("tpl.saved", { name })), setEditing(null))} />}
    </div>
  );
}

function TemplateDialog({ id, initial, onClose, onSaved }: { id: string | null; initial: Draft; onClose: () => void; onSaved: (r: Templates, name: string) => void }) {
  const [d, setD] = useState<Draft>(initial);
  const [ok, setOk] = useState(true);
  const onValid = useCallback((v: boolean) => setOk(v), []);
  const save = useMutation({
    mutationFn: () => api<Templates>(id ? `/menu-templates/${id}` : "/menu-templates", { method: id ? "PUT" : "POST", body: d }),
    onSuccess: (r) => onSaved(r, L(d, "name")),
  });
  const named = !!d.name_la.trim() && !!d.name_en.trim();
  return (
    <Modal title={id ? t("tpl.editTitle", { name: L(initial, "name") }) : t("tpl.newTitle")} onClose={onClose}
      foot={<><button className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" disabled={save.isPending || !ok || !named} onClick={() => save.mutate()}>{save.isPending ? t("common.saving") : t("common.save")}</button></>}>
      {save.isError && <div className="alert danger" style={{ marginBottom: 12 }}>{errText(save.error)}</div>}
      <div className="form-grid" style={{ marginBottom: 16 }}>
        <Field label={t("common.nameLa")}><input className="input" lang="lo" value={d.name_la} onChange={(e) => setD({ ...d, name_la: e.target.value })} autoFocus={!id} /></Field>
        <Field label={t("common.nameEn")}><input className="input" lang="en" value={d.name_en} onChange={(e) => setD({ ...d, name_en: e.target.value })} /></Field>
        <LookPicker value={d.look} onChange={(look) => setD({ ...d, look })} />
      </div>
      <p className="muted" style={{ fontSize: 14 }}>{t("tpl.pagesIntro")}</p>
      <MenuItemsEditor items={d.items} onChange={(items) => setD((x) => ({ ...x, items }))} onValid={onValid} />
      {!named && <div className="alert warn" style={{ marginTop: 16 }}>{t("tpl.needName")}</div>}
      <p className="muted" style={{ fontSize: 13 }}>{t("tpl.copyNote")}</p>
    </Modal>
  );
}
