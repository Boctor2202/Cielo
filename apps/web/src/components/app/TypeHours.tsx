"use client";

import { useTranslations } from "next-intl";
import { sumTypeHours, type TypeHours as Hours } from "@cielo/core";

type Col = { key: keyof Hours; label: string; count?: boolean; always?: boolean };

/** Hours on each aircraft type, by function and condition. The columns nobody has hours in are left out, except the four asked for most. */
export function TypeHours({ rows, format }: { rows: Hours[]; format: (m: number) => string }) {
  const t = useTranslations("app.stats");
  if (!rows.length) return <p className="p-5 text-sm text-muted">—</p>;
  const total = sumTypeHours(rows);
  const max = Math.max(1, ...rows.map((r) => r.totalMin));
  const cols: Col[] = ([
    { key: "picMin", label: "PIC", always: true },
    { key: "sicMin", label: "SIC", always: true },
    { key: "dualMin", label: "Dual", always: true },
    { key: "xcMin", label: "XC", always: true },
    { key: "picusMin", label: "PICUS" },
    { key: "lifusMin", label: "LIFUS" },
    { key: "instructorMin", label: "FI" },
    { key: "nightMin", label: t("night") },
    { key: "ifrMin", label: "IFR" },
    { key: "landings", label: t("landings"), count: true },
    { key: "flights", label: t("flightsLabel"), count: true },
    { key: "simMin", label: t("sim") },
    { key: "carriedMin", label: t("carried") },
  ] as Col[]).filter((c) => c.always || total[c.key]);
  const show = (r: Hours, c: Col) => {
    const v = r[c.key] as number;
    return v ? (c.count ? v.toLocaleString() : format(v)) : <span className="text-muted/60">—</span>;
  };
  return (
    <>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("byType")}>
        <table className="w-full whitespace-nowrap text-sm">
          <thead>
            <tr className="border-b border-border text-right text-xs text-muted">
              <th className="sticky left-0 z-10 bg-surface px-4 py-2.5 text-left font-medium">{t("type")}</th>
              <th className="px-3 py-2.5 font-medium">{t("total")}</th>
              {cols.map((c) => <th key={c.key} className="px-3 py-2.5 font-medium">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.type || "-"} className="border-b border-border/60 text-right">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-2.5 text-left font-bold">{r.type || t("noType")}</th>
                <td className="px-3 py-2.5">
                  <span className="num font-bold">{format(r.totalMin)}</span>
                  <span className="ml-auto mt-1 block h-1 w-20 overflow-hidden rounded-full bg-[color:var(--text)]/[0.07]" aria-hidden>
                    <span className="block h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400" style={{ width: `${(r.totalMin / max) * 100}%` }} />
                  </span>
                </td>
                {cols.map((c) => <td key={c.key} className="num px-3 py-2.5">{show(r, c)}</td>)}
              </tr>
            ))}
          </tbody>
          {rows.length > 1 && (
            <tfoot>
              <tr className="text-right font-bold">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3 text-left">{t("allTypes")}</th>
                <td className="num px-3 py-3 text-accent">{format(total.totalMin)}</td>
                {cols.map((c) => <td key={c.key} className="num px-3 py-3">{show(total, c)}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="border-t border-border px-4 py-3 text-xs text-muted">{t("xcNote")}</p>
    </>
  );
}
