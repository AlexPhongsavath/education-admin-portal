/**
 * Export → PDF: the same two slides as the PowerPoint, laid out as 16:9 pages for the browser's print dialog
 * ("Save as PDF"). Printing through the browser keeps Lao vowel and tone marks right, which PDF libraries don't.
 * Mounted only while printing; everything else on the page is hidden by `body.printing-slides` (portal.css).
 */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { FEATURES, slideText, specRows, type ExportData } from "./exporter";
import { num } from "./pricing";

export function PrintSlides({ data, onDone }: { data: ExportData; onDone: () => void }) {
  useEffect(() => {
    document.body.classList.add("printing-slides");
    const prevTitle = document.title;
    document.title = `pricing-${new Date().toISOString().slice(0, 10)}`; // the default PDF file name
    const done = () => onDone();
    window.addEventListener("afterprint", done);
    // Let the fonts and layout settle before the dialog opens.
    const id = window.setTimeout(() => void document.fonts.ready.then(() => window.print()), 150);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("printing-slides");
      document.title = prevTitle;
    };
  }, [onDone]);

  const X = slideText(data);
  const rows = specRows(data);
  return createPortal(
    <div className="print-slides" aria-hidden="true">
      <section className="ps-slide">
        <h1 className="ps-title">{X.featuresTitle[0]} <span>· {X.featuresTitle[1]}</span></h1>
        <p className="ps-sub">{X.featuresSub[0]}<br />{X.featuresSub[1]}</p>
        <div className="ps-features">
          {FEATURES.map((f) => (
            <div className="ps-card" key={f.en}>
              <div className="ps-card-head">
                <span className="ps-icon"><f.icon size={22} /></span>
                <div><b>{f.la}</b><small>{f.en}</small></div>
              </div>
              <ul>{f.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <p className="ps-summary">{f.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ps-slide">
        <h1 className="ps-title">{X.pricingTitle[0]} <span>· {X.pricingTitle[1]}</span></h1>
        <p className="ps-sub">{X.pricingSub[0]}<br />{X.pricingSub[1]}</p>
        <div className="ps-table" style={{ gridTemplateColumns: `2.45in repeat(${Math.max(1, data.tiers.length)}, 1fr)`, ["--rh" as string]: `${Math.min(0.42, 3.4 / rows.length)}in` }}>
          <div className="ps-labels">
            <div className="ps-head" />
            {rows.map((r) => <div className="ps-cell" key={r.en}>{r.la}<small>{r.en}</small></div>)}
          </div>
          {data.tiers.map((t) => (
            <div className={`ps-tier${t.recommended ? " rec" : ""}`} key={t.id}>
              {t.recommended && <span className="ps-badge">{X.recommended}</span>}
              <div className="ps-head">
                <b className="ps-name">{t.name_la}</b><small>{t.name_en}</small>
                {t.custom
                  ? <div className="ps-price custom">{X.custom[0]}<small>{X.custom[1]}</small></div>
                  : <div className="ps-price">{num(t.price)} ₭<small>{X.perMonth(t)}</small></div>}
              </div>
              {rows.map((r) => { const v = r.value(t); return <div className="ps-cell val" key={r.en}>{v.la}{v.en && <small>{v.en}</small>}</div>; })}
            </div>
          ))}
        </div>
        <div className="ps-fee">{X.fee[0]}<b>{X.fee[1]}</b><span>· {X.fee[2]}</span></div>
      </section>
    </div>,
    document.body,
  );
}
