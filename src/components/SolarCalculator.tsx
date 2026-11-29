"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useI18n } from "./I18nProvider";

type Row = { name: string; watts: number; qty: number; hours: number; night: number };
const PRESETS: [string, string, string, number, number, number][] = [
  ["براد", "Fridge", "Kühlschrank", 150, 24, 12],
  ["إنارة LED", "LED lights", "LED-Licht", 10, 6, 5],
  ["مروحة", "Fan", "Ventilator", 60, 8, 4],
  ["تلفاز", "TV", "Fernseher", 100, 5, 3],
  ["غسالة", "Washing machine", "Waschmaschine", 500, 1, 0],
  ["مكيف 1 طن", "AC 1 ton", "Klimaanlage 1 t", 1100, 6, 2],
  ["مضخة ماء", "Water pump", "Wasserpumpe", 750, 1, 0],
  ["راوتر إنترنت", "Router", "Router", 15, 24, 12],
];
const INVERTERS = [1000, 1500, 2000, 3000, 3600, 5000, 6000, 8000, 10000, 12000, 15000, 20000];
const CONTROLLERS = [20, 30, 40, 50, 60, 80, 100];

export function estimate(rows: Row[], o: { sun: number; voltage: number; battery: "lithium" | "lead"; panelW: number; autonomy: number }) {
  const daily = rows.reduce((a, r) => a + r.watts * r.qty * r.hours, 0);
  const nightWh = rows.reduce((a, r) => a + r.watts * r.qty * Math.min(r.night, r.hours), 0);
  const peak = rows.reduce((a, r) => a + r.watts * r.qty, 0);
  const inverter = INVERTERS.find((x) => x >= peak * 1.25) ?? Math.ceil((peak * 1.25) / 1000) * 1000;
  const array = daily / (Math.max(o.sun, 1) * 0.75); // ~25% losses (heat, dust, wiring, inverter)
  const panels = Math.max(1, Math.ceil(array / o.panelW));
  const dod = o.battery === "lithium" ? 0.9 : 0.5;
  const batteryWh = (nightWh * Math.max(o.autonomy, 1)) / (dod * 0.9);
  const batteryAh = batteryWh / o.voltage;
  const ctrlA = (panels * o.panelW * 1.25) / o.voltage;
  const controller = CONTROLLERS.find((x) => x >= ctrlA) ?? Math.ceil(ctrlA / 10) * 10;
  return { daily, peak, inverter, array: panels * o.panelW, panels, batteryWh, batteryAh, controller };
}

export function SolarCalculator() {
  const { t, locale } = useI18n();
  const idx = locale === "ar" ? 0 : locale === "en" ? 1 : 2;
  const [rows, setRows] = useState<Row[]>([
    { name: PRESETS[0][idx] as string, watts: 150, qty: 1, hours: 24, night: 12 },
    { name: PRESETS[1][idx] as string, watts: 10, qty: 6, hours: 6, night: 5 },
  ]);
  const [o, setO] = useState({ sun: 5.5, voltage: 24, battery: "lithium" as "lithium" | "lead", panelW: 550, autonomy: 1 });
  const r = useMemo(() => estimate(rows, o), [rows, o]);
  const upd = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, [k]: k === "name" ? v : Math.max(0, Number(v) || 0) } : x)));
  const n = (v: number, d = 0) => v.toLocaleString(locale === "ar" ? "ar-SY-u-nu-latn" : locale, { maximumFractionDigits: d });
  return (
    <div className="mt-4 grid gap-5 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="card p-4">
          <div className="mb-2 flex flex-wrap gap-1.5">
            <span className="text-sm font-bold">{t("calc.presets")}:</span>
            {PRESETS.map((p) => (
              <button key={p[1]} type="button" className="badge cursor-pointer bg-soft hover:bg-accent/20" onClick={() => setRows((rs) => [...rs, { name: p[idx] as string, watts: p[3], qty: 1, hours: p[4], night: p[5] }])}>+ {p[idx]}</button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="table min-w-[560px]">
              <thead><tr><th>{t("calc.appliance")}</th><th>{t("calc.watts")}</th><th>{t("calc.qty")}</th><th>{t("calc.hours")}</th><th>{t("calc.nightHours")}</th><th /></tr></thead>
              <tbody>
                {rows.map((x, i) => (
                  <tr key={i}>
                    <td><input className="input !py-1.5" value={x.name} onChange={(e) => upd(i, "name", e.target.value)} /></td>
                    <td><input className="input w-24 !py-1.5" type="number" min={0} value={x.watts} onChange={(e) => upd(i, "watts", e.target.value)} /></td>
                    <td><input className="input w-16 !py-1.5" type="number" min={1} value={x.qty} onChange={(e) => upd(i, "qty", e.target.value)} /></td>
                    <td><input className="input w-20 !py-1.5" type="number" min={0} max={24} step={0.5} value={x.hours} onChange={(e) => upd(i, "hours", e.target.value)} /></td>
                    <td><input className="input w-20 !py-1.5" type="number" min={0} max={24} step={0.5} value={x.night} onChange={(e) => upd(i, "night", e.target.value)} /></td>
                    <td><button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>{t("calc.remove")}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn-ghost mt-2" onClick={() => setRows((rs) => [...rs, { name: "", watts: 100, qty: 1, hours: 4, night: 0 }])}>+ {t("calc.addAppliance")}</button>
        </div>
        <div className="card grid gap-3 p-4 sm:grid-cols-3">
          <label><span className="label">{t("calc.sunHours")}</span><input className="input" type="number" step={0.5} min={1} max={10} value={o.sun} onChange={(e) => setO({ ...o, sun: Number(e.target.value) || 5 })} /></label>
          <label><span className="label">{t("calc.voltage")}</span><select className="input" value={o.voltage} onChange={(e) => setO({ ...o, voltage: Number(e.target.value) })}>{[12, 24, 48].map((v) => <option key={v} value={v}>{v} V</option>)}</select></label>
          <label><span className="label">{t("calc.batteryType")}</span><select className="input" value={o.battery} onChange={(e) => setO({ ...o, battery: e.target.value as "lithium" | "lead" })}><option value="lithium">Lithium / LiFePO4</option><option value="lead">Gel / AGM</option></select></label>
          <label><span className="label">{t("calc.panelW")}</span><input className="input" type="number" step={10} min={100} value={o.panelW} onChange={(e) => setO({ ...o, panelW: Number(e.target.value) || 550 })} /></label>
          <label><span className="label">{t("calc.autonomy")}</span><input className="input" type="number" min={1} max={5} value={o.autonomy} onChange={(e) => setO({ ...o, autonomy: Number(e.target.value) || 1 })} /></label>
        </div>
      </div>
      <aside className="card h-fit space-y-2 p-4 lg:sticky lg:top-40" aria-live="polite">
        <h2 className="font-black">{t("calc.result")}</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>{t("calc.dailyEnergy")}</dt><dd className="font-bold" dir="ltr">{n(r.daily / 1000, 2)} kWh</dd></div>
          <div className="flex justify-between"><dt>{t("calc.peakLoad")}</dt><dd className="font-bold" dir="ltr">{n(r.peak)} W</dd></div>
          <div className="flex justify-between"><dt>{t("calc.inverter")}</dt><dd className="font-black text-accent" dir="ltr">{n(r.inverter / 1000, 1)} kW</dd></div>
          <div className="flex justify-between"><dt>{t("calc.panels")}</dt><dd className="font-black text-accent" dir="ltr">{r.panels} × {o.panelW} W</dd></div>
          <div className="flex justify-between"><dt>{t("calc.array")}</dt><dd className="font-bold" dir="ltr">{n(r.array / 1000, 2)} kWp</dd></div>
          <div className="flex justify-between"><dt>{t("calc.battery")}</dt><dd className="font-black text-accent" dir="ltr">{n(r.batteryWh / 1000, 1)} kWh ≈ {n(r.batteryAh)} Ah @ {o.voltage}V</dd></div>
          <div className="flex justify-between"><dt>{t("calc.controller")}</dt><dd className="font-bold" dir="ltr">{r.controller} A</dd></div>
        </dl>
        <p className="rounded-xl bg-gold/15 p-2 text-xs font-bold">⚠️ {t("calc.disclaimer")}</p>
        <h3 className="pt-1 text-sm font-black">{t("calc.suggested")}</h3>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <Link className="badge bg-soft" href="/c/solar-panels">{t("calc.panels")}</Link>
          <Link className="badge bg-soft" href="/c/inverters">{t("calc.inverter")}</Link>
          <Link className="badge bg-soft" href="/c/batteries">{t("calc.battery")}</Link>
          <Link className="badge bg-soft" href="/c/charge-controllers">{t("calc.controller")}</Link>
        </div>
        <Link href="/services?type=consulting#form" className="btn-primary w-full">{t("calc.askExpert")}</Link>
      </aside>
    </div>
  );
}
