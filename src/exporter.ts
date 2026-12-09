/**
 * Pricing page → Export: the saved price list and the tiers on sale as Excel, CSV and a two-slide PowerPoint
 * (what the platform includes, plans and pricing). The print view (PrintSlides.tsx) makes the PDF.
 * Everything is built in the browser; exceljs and pptxgenjs load only when an export is clicked.
 * Files are bilingual (Lao + English) whatever the portal language is.
 */
import { createElement, type ComponentType } from "react";
import type PptxGenJS from "pptxgenjs";
import { BookOpen, Globe, HardDrive, QrCode, ShieldCheck, Users, type LucideProps } from "lucide-react";
import { en } from "./i18n/en";
import { lo } from "./i18n/lo";
import { num, todayLa, UNIT_KEYS, type PriceList, type Tier, type UnitKey } from "./pricing";

export interface ExportData { list: PriceList; tiers: Tier[] }

/** Unit names in both languages, from the portal's own labels. */
export const unitNames = (k: UnitKey) => ({ la: lo[`unit.${k}`], en: en[`unit.${k}`] });

/** What comes with the platform fee (slide 1). Fixed text: it describes the product, not the prices. */
export const FEATURES: { icon: ComponentType<LucideProps>; la: string; en: string; points: string[]; summary: string }[] = [
  { icon: Globe, la: "ເວັບໄຊຂອງໂຮງຮຽນ", en: "School website", points: ["ໂດເມນຍ່ອຍ ຫຼື ໂດເມນຂອງໂຮງຮຽນເອງ", "ຂ່າວ, ບຸກຄະລາກອນ, ປະຕິທິນ, ງານວິໄຈ", "ລາວ/ອັງກິດ, ສີ ແລະ ໂລໂກ້ຂອງໂຮງຮຽນ"], summary: "Own subdomain or domain · news, staff, calendar, research, downloads · Lao/English" },
  { icon: BookOpen, la: "ຫ້ອງຮຽນອອນລາຍ", en: "Online classroom", points: ["ຫ້ອງຮຽນ ພ້ອມລະຫັດເຂົ້າຮ່ວມ ແລະ ປະກາດ", "ບົດຮຽນ: ໄຟລ໌, ວິດີໂອ, ລິ້ງ YouTube / Drive", "ຄຳເຫັນ ແລະ ຕິດຕາມຄວາມຄືບໜ້າ"], summary: "Classes with join codes · files, video, YouTube/Drive · comments · progress" },
  { icon: QrCode, la: "ເຊັກຊື່ດ້ວຍ QR", en: "QR attendance", points: ["QR ປ່ຽນທຸກ 10 ວິນາທີ, ກວດ GPS ໄດ້", "ມາ / ມາຊ້າ / ຂາດ / ລາ ບັນທຶກອັດຕະໂນມັດ", "ລາຍງານ ແລະ ສົ່ງອອກເປັນ Excel"], summary: "QR changes every 10 s · GPS check · present, late, absent · Excel reports" },
  { icon: Users, la: "ຜູ້ໃຊ້ ແລະ ສິດ", en: "Users and roles", points: ["ເຂົ້າລະບົບດ້ວຍ PIN, ອີເມວ ຫຼື Google", "ນຳເຂົ້າຜູ້ໃຊ້ຈາກ Excel", "ກຳນົດບົດບາດ ແລະ ສິດເອງໄດ້"], summary: "Student ID + PIN · email or Google sign-in · Excel import · custom roles" },
  { icon: HardDrive, la: "ບ່ອນເກັບຂໍ້ມູນ", en: "Storage dashboard", points: ["ອັບໂຫຼດວິດີໂອໄຟລ໌ໃຫຍ່ໄດ້", "ເບິ່ງການໃຊ້ງານ ຕາມຫ້ອງຮຽນ ແລະ ອາຈານ", "ຄາດຄະເນຄ່າໃຊ້ຈ່າຍ ແລະ ແຈ້ງເຕືອນ"], summary: "Large video uploads · usage by class and teacher · cost forecast, alerts" },
  { icon: ShieldCheck, la: "ການຄຸ້ມຄອງ", en: "Admin and safety", points: ["ໜ້າຫຼັກຂອງສະມາຊິກ ແລະ ການແຈ້ງເຕືອນ", "ບັນທຶກທຸກການກະທຳ (log)", "ໃຊ້ໄດ້ທັງໂທລະສັບ ແລະ ຄອມພິວເຕີ"], summary: "Member dashboard, notifications · activity log · phone and computer" },
];

/** The words both slide decks (PowerPoint and print) share, built from the saved data. */
export function slideText(d: ExportData) {
  const m = d.list.yearly_months;
  const free = 12 - m;
  return {
    featuresTitle: ["ລວມມາກັບແພລດຟອມ", "Included with the platform"] as const,
    featuresSub: ["ທຸກຢ່າງນີ້ລວມຢູ່ໃນຄ່າແພລດຟອມ ຈ່າຍຄັ້ງດຽວ. ບໍ່ມີຟີເຈີເສຍເງິນເພີ່ມ.", "Everything here comes with the one-time platform fee. No paid add-ons."] as const,
    pricingTitle: ["ແພັກເກັດ ແລະ ລາຄາ", "Plans and pricing"] as const,
    pricingSub: [
      `ລາຄາເປັນກີບຕໍ່ເດືອນ. ຈ່າຍລາຍປີ ຈ່າຍພຽງ ${m} ເດືອນ${free > 0 ? ` (ຟຣີ ${free} ເດືອນ)` : ""}.`,
      `Lao kip per month. Pay for a year up front and pay only ${m} months${free > 0 ? ` (${free} months free)` : ""}.`,
    ] as const,
    fee: [`+ ຄ່າແພລດຟອມ ຈ່າຍຄັ້ງດຽວ `, `${num(d.list.base)} ₭`, `One-time platform fee, the same for every plan, with every feature included`] as const,
    perMonth: (t: Tier) => `ຕໍ່ເດືອນ · ${num(t.price * m)} ₭ ຕໍ່ປີ`,
    custom: ["ຕາມການຄຳນວນ", "Price on request"] as const,
    recommended: "ແນະນຳ · Recommended",
  };
}

/** One row per spec, the same on every tier: the units, then each service level. */
export function specRows(d: ExportData) {
  return [
    ...UNIT_KEYS.map((k) => ({ la: unitNames(k).la, en: unitNames(k).en, value: (t: Tier) => ({ la: num(t.limits[k] ?? 0), en: "" }) })),
    ...d.list.options.map((o) => ({
      la: o.name_la, en: o.name_en,
      value: (t: Tier) => { const c = o.choices[t.options[o.key] ?? 0] ?? o.choices[0]; const la = c?.name_la ?? "", enName = c?.name_en ?? ""; return { la: la || enName, en: enName === la ? "" : enName }; },
    })),
  ];
}

const stamp = () => todayLa();
const fileBase = () => `pricing-${stamp()}`;

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

// ---------- spreadsheet ----------

function planTable(d: ExportData) {
  const rows = specRows(d);
  const head = ["Tier", "Tier (Lao)", "Suits", ...rows.map((r) => r.en), "Monthly price (₭)", `Yearly price (₭, pay ${d.list.yearly_months} months)`, "One-time platform fee (₭)", "Recommended"];
  const body = d.tiers.map((t) => [
    t.name_en, t.name_la, t.suits_en ?? "",
    ...UNIT_KEYS.map((k) => t.limits[k] ?? 0),
    ...rows.slice(UNIT_KEYS.length).map((r) => r.value(t).en || r.value(t).la),
    t.custom ? "On request" : t.price,
    t.custom ? "On request" : t.price * d.list.yearly_months,
    d.list.base,
    t.recommended ? "Yes" : "",
  ] as (string | number)[]);
  return { head, body };
}

export function exportCsv(d: ExportData) {
  const { head, body } = planTable(d);
  const q = (v: string | number) => { const s = String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  // The BOM makes Excel read the Lao text as UTF-8.
  const text = "﻿" + [head, ...body].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
  download(new Blob([text], { type: "text/csv;charset=utf-8" }), `${fileBase()}.csv`);
}

export async function exportXlsx(d: ExportData) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();
  const money = '#,##0 "₭"';
  const styleHead = (ws: import("exceljs").Worksheet) => {
    const r = ws.getRow(1);
    r.font = { bold: true, color: { argb: "FFFFFFFF" } };
    r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
    r.alignment = { wrapText: true, vertical: "middle" };
    r.height = 32;
    ws.views = [{ state: "frozen", ySplit: 1 }];
  };

  const { head, body } = planTable(d);
  const plans = wb.addWorksheet("Plans");
  const pl = wb.addWorksheet("Price list");

  // Price list first, so the Plans formulas can point at fixed cells: C2 = platform fee, C3 = months for a year.
  pl.columns = [{ header: "Item", width: 34 }, { header: "Included with platform fee", width: 26 }, { header: "Price (₭)", width: 18 }, { header: "Note", width: 44 }];
  pl.addRow(["Platform fee (one-time)", "", d.list.base, "Paid once, same for every tier"]);
  pl.addRow(["Months paid for a yearly plan", "", d.list.yearly_months, "Yearly price = monthly × this"]).getCell(3).numFmt = "0";
  pl.addRow(["Day rate for custom work", "", d.list.day_rate, ""]);
  pl.addRow(["Care fee", "", d.list.care_pct / 100, "Of a custom feature's build fee, each month"]).getCell(3).numFmt = "0.0%";
  pl.addRow([]);
  pl.addRow(["Extra units, per month"]).font = { bold: true };
  for (const k of UNIT_KEYS) pl.addRow([unitNames(k).en, d.list.included[k], d.list.unit_prices[k], "Per unit over the included amount"]);
  pl.addRow([]);
  pl.addRow(["Service levels, per month"]).font = { bold: true };
  for (const o of d.list.options) o.choices.forEach((c, i) => pl.addRow([i ? "" : o.name_en, c.name_en, c.price, ""]));
  pl.getColumn(3).eachCell((c, i) => { if (i > 1 && !c.numFmt) c.numFmt = money; });
  styleHead(pl);

  plans.columns = head.map((h, i) => ({ header: h, width: i === 2 ? 46 : i < 2 ? 13 : Math.min(24, Math.max(11, h.length * 0.9)) }));
  const priceCol = head.length - 3; // 1-based index of "Monthly price"
  const colLetter = (n: number) => { let s = ""; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  body.forEach((r, i) => {
    const row = plans.addRow(r);
    const n = i + 2;
    if (typeof r[priceCol - 1] === "number") row.getCell(priceCol + 1).value = { formula: `${colLetter(priceCol)}${n}*'Price list'!C3`, result: r[priceCol] as number };
    row.getCell(priceCol + 2).value = { formula: "'Price list'!C2", result: d.list.base };
    [priceCol, priceCol + 1, priceCol + 2].forEach((c) => (row.getCell(c).numFmt = money));
    row.getCell(3).alignment = { wrapText: true, vertical: "top" };
    if (r.at(-1) === "Yes") row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFDA" } };
  });
  styleHead(plans);

  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase()}.xlsx`);
}

// ---------- PowerPoint ----------

/** Deck colours: the portal's warm dark with a gold accent. */
export const DECK = { bg: "1C1714", card: "2B2420", line: "3A312B", text: "F5EFE6", muted: "B3A797", gold: "D9A441" };

async function iconPng(Icon: ComponentType<LucideProps>, color: string): Promise<string> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const svg = renderToStaticMarkup(createElement(Icon, { color: `#${color}`, size: 256, strokeWidth: 2 }));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d")!.drawImage(img, 0, 0, 256, 256);
  return c.toDataURL("image/png").replace(/^data:/, "");
}

export async function exportPptx(d: ExportData) {
  const Pptx = (await import("pptxgenjs")).default;
  const pres = new Pptx();
  pres.layout = "LAYOUT_WIDE"; // 13.333 × 7.5 in
  const FONT = "Leelawadee UI"; // ships with Windows and Office, has Lao and Latin
  pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
  pres.title = "Plans and pricing";
  const W = 13.333;
  const X = slideText(d);
  const title = (s: PptxGenJS.Slide, [la, enText]: readonly [string, string]) =>
    s.addText([{ text: la }, { text: `  ·  ${enText}`, options: { color: DECK.muted, bold: false, fontSize: 22 } }],
      { x: 0.5, y: 0.35, w: 12.33, h: 0.65, fontSize: 30, bold: true, color: DECK.text, margin: 0, valign: "middle", isTextBox: true });
  const sub = (s: PptxGenJS.Slide, [la, enText]: readonly [string, string]) =>
    s.addText([{ text: la, options: { breakLine: true } }, { text: enText }], { x: 0.5, y: 1.0, w: 12.33, h: 0.5, fontSize: 13, color: DECK.muted, margin: 0, valign: "top", isTextBox: true });

  // Slide 1: features
  let s = pres.addSlide();
  s.background = { color: DECK.bg };
  title(s, X.featuresTitle);
  sub(s, X.featuresSub);
  const gx = 0.3, gy = 0.3, cw = (W - 1 - 2 * gx) / 3, ch = 2.5, y0 = 1.75;
  for (const [i, f] of FEATURES.entries()) {
    const x = 0.5 + (i % 3) * (cw + gx), y = y0 + Math.floor(i / 3) * (ch + gy);
    s.addShape(pres.ShapeType.roundRect, { x, y, w: cw, h: ch, rectRadius: 0.12, fill: { color: DECK.card }, line: { color: DECK.line, width: 0.75 } });
    s.addShape(pres.ShapeType.ellipse, { x: x + 0.25, y: y + 0.22, w: 0.56, h: 0.56, fill: { color: DECK.line }, line: { type: "none" } });
    s.addImage({ data: await iconPng(f.icon, DECK.gold), x: x + 0.37, y: y + 0.34, w: 0.32, h: 0.32, altText: f.en });
    s.addText([{ text: f.la, options: { bold: true, fontSize: 16, color: DECK.text, breakLine: true } }, { text: f.en, options: { fontSize: 11, color: DECK.muted } }],
      { x: x + 0.95, y: y + 0.17, w: cw - 1.15, h: 0.68, margin: 0, valign: "middle", isTextBox: true });
    s.addText(f.points.map((p, j) => ({ text: p, options: { bullet: { indent: 14 }, breakLine: j < f.points.length - 1 } })),
      { x: x + 0.25, y: y + 0.95, w: cw - 0.45, h: 1.0, margin: 0, fontSize: 12.5, color: DECK.text, paraSpaceAfter: 1, valign: "top", isTextBox: true });
    s.addText(f.summary, { x: x + 0.25, y: y + 1.98, w: cw - 0.45, h: 0.4, margin: 0, fontSize: 10, italic: true, color: DECK.muted, valign: "top", isTextBox: true });
  }

  // Slide 2: pricing, one column per tier on sale
  s = pres.addSlide();
  s.background = { color: DECK.bg };
  title(s, X.pricingTitle);
  sub(s, X.pricingSub);
  const rows = specRows(d);
  const n = Math.max(1, d.tiers.length);
  const lx = 0.5, lw = 2.55, tg = 0.2, top = 1.72, head = 1.42;
  const tw = (W - 0.5 - lx - lw - (n - 1) * tg - 0.1) / n;
  const rh = Math.min(0.42, (6.7 - top - head - 0.12) / rows.length); // table ends by 6.7 in, the fee band under it
  const tableH = head + rows.length * rh + 0.12;
  const priceSize = tw < 2 ? 16 : 22;
  d.tiers.forEach((t, i) => {
    const x = lx + lw + 0.1 + i * (tw + tg);
    s.addShape(pres.ShapeType.roundRect, { x, y: top, w: tw, h: tableH, rectRadius: 0.12, fill: { color: DECK.card }, line: { color: t.recommended ? DECK.gold : DECK.line, width: t.recommended ? 2 : 0.75 } });
    s.addText([{ text: t.name_la, options: { bold: true, fontSize: 17, color: DECK.text, breakLine: true } }, { text: t.name_en, options: { fontSize: 11, color: DECK.muted } }],
      { x: x + 0.2, y: top + 0.1, w: tw - 0.4, h: 0.6, margin: 0, valign: "top", isTextBox: true });
    if (t.recommended) s.addText(X.recommended, { shape: pres.ShapeType.roundRect, rectRadius: 0.1, x: x + Math.max(0.1, tw - 2.0), y: top - 0.16, w: Math.min(1.85, tw - 0.2), h: 0.3, fontSize: 9.5, bold: true, color: DECK.bg, fill: { color: DECK.gold }, align: "center", valign: "middle", margin: 0 });
    const price = t.custom
      ? [{ text: X.custom[0], options: { bold: true, fontSize: 16, color: DECK.gold, breakLine: true } }, { text: X.custom[1], options: { fontSize: 10, color: DECK.muted } }]
      : [{ text: `${num(t.price)} ₭`, options: { bold: true, fontSize: priceSize, color: DECK.gold, breakLine: true } }, { text: X.perMonth(t), options: { fontSize: 10, color: DECK.muted } }];
    s.addText(price, { x: x + 0.2, y: top + 0.72, w: tw - 0.4, h: 0.62, margin: 0, valign: "top", isTextBox: true });
    rows.forEach((r, j) => {
      const y = top + head + j * rh;
      s.addShape(pres.ShapeType.line, { x: x + 0.15, y, w: tw - 0.3, h: 0, line: { color: DECK.line, width: 0.75 } });
      const v = r.value(t);
      const runs = v.en
        ? [{ text: v.la, options: { bold: true, fontSize: 11, color: DECK.text, breakLine: true } }, { text: v.en, options: { fontSize: 9, color: DECK.muted } }]
        : [{ text: v.la, options: { bold: true, fontSize: 12.5, color: DECK.text } }];
      s.addText(runs, { x: x + 0.2, y, w: tw - 0.4, h: rh, margin: 0, valign: "middle", isTextBox: true });
    });
  });
  rows.forEach((r, j) => {
    s.addText([{ text: r.la, options: { fontSize: 11.5, color: DECK.text, breakLine: true } }, { text: r.en, options: { fontSize: 9, color: DECK.muted } }],
      { x: lx, y: top + head + j * rh, w: lw, h: rh, margin: 0, valign: "middle", isTextBox: true });
  });
  const by = top + tableH + 0.15;
  s.addShape(pres.ShapeType.roundRect, { x: lx, y: by, w: W - 1, h: 0.5, rectRadius: 0.1, fill: { color: DECK.line }, line: { type: "none" } });
  s.addText([{ text: X.fee[0], options: { color: DECK.text } }, { text: X.fee[1], options: { bold: true, color: DECK.gold } }, { text: `   ·   ${X.fee[2]}`, options: { color: DECK.muted, fontSize: 11.5 } }],
    { x: lx + 0.25, y: by, w: W - 1.5, h: 0.5, margin: 0, fontSize: 13.5, valign: "middle", isTextBox: true });
  s.addNotes(`Prices as saved on ${stamp()}. Monthly prices in Lao kip; yearly billing pays ${d.list.yearly_months} months. The one-time platform fee is the same for every plan and includes every feature.`);

  await pres.writeFile({ fileName: `${fileBase()}.pptx` });
}
