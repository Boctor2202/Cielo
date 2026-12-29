"use client";
import type { Locale } from "@/lib/seo";

import { FileDown, Lock } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { formatDuration, type DateOrder, type RejectReason } from "@cielo/core";
import type { AirportIndex } from "@cielo/reference-data";
import { DropZone } from "@/components/app/DropZone";
import { Link } from "@/i18n/navigation";
import { CONVERTER_UI } from "@/content/converter";
import { downloadBlob } from "@/lib/download";
import type { ConvertError, DefaultFunction, Source } from "@/lib/converter";

type Lib = typeof import("@/lib/converter");
const FIELDS = ["total", "pic", "picus", "copilot", "dual", "instructor", "multiPilot", "night", "ifr", "landings", "fstd"] as const;
const DATE_LOCALE = { fr: "fr-FR", en: "en-GB", es: "es-ES", de: "de-DE" };
/** lets the browser paint before a heavy calculation */
const paint = () => new Promise<void>((r) => setTimeout(r, 40));

export function LogbookConverter({ locale }: { locale: Locale }) {
  const t = CONVERTER_UI[locale];
  const [loaded, setLoaded] = useState<{ lib: Lib; airports: AirportIndex; source: Source; name: string } | null>(null);
  const [error, setError] = useState<ConvertError | "error" | null>(null);
  const [busy, setBusy] = useState<"read" | "pdf" | "xlsx" | null>(null);
  // null: as the file says when it writes function times, else PIC
  const [picked, setFn] = useState<DefaultFunction | null>(null);
  const [order, setOrder] = useState<DateOrder | undefined>();
  const [pilot, setPilot] = useState("");
  const [licence, setLicence] = useState("");
  const [done, setDone] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  async function open(read: (lib: Lib) => Promise<Source> | Source, name: string) {
    setBusy("read");
    setError(null);
    setLoaded(null);
    setDone(false);
    setOrder(undefined);
    setFn(null);
    try {
      const [lib, { loadAirports }] = await Promise.all([import("@/lib/converter"), import("@/lib/airports")]);
      const [airports, source] = await Promise.all([loadAirports(), read(lib)]);
      setLoaded({ lib, airports, source, name });
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } catch (e) {
      setError(e instanceof Error && e.message in t.errors ? (e.message as ConvertError) : "error");
    } finally {
      setBusy(null);
    }
  }

  const result = useMemo(() => {
    if (!loaded) return null;
    try {
      const run = (f: DefaultFunction) => loaded.lib.convert(loaded.source, loaded.airports, { function: f, dateOrder: order });
      if (picked) return run(picked);
      const r = run("FILE");
      return r.hasFunctions || !r.noFunction ? r : run("PIC");
    } catch {
      return null;
    }
  }, [loaded, picked, order]);
  const fn: DefaultFunction = picked ?? (result?.hasFunctions ? "FILE" : "PIC");

  async function download(kind: "pdf" | "xlsx") {
    if (!result) return;
    setBusy(kind);
    setError(null);
    await paint();
    try {
      const x = await import("@cielo/export");
      if (kind === "pdf") {
        const bytes = await x.buildLogbookPdf(result.flights, { layout: "EASA", pilotName: pilot.trim() || "-", licenceNumber: licence.trim() || undefined, periodLabel: `${result.first} to ${result.last}`, opening: result.opening });
        downloadBlob(bytes as BlobPart, "logbook-easa.pdf", "application/pdf");
      } else {
        const bytes = x.buildXlsx([{ name: "Logbook", header: true, rows: [[...x.TABULAR_HEADERS], ...x.flightsToRows(result.flights)] }]);
        downloadBlob(bytes as BlobPart, "logbook.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      }
      setDone(true);
    } catch {
      setError("error");
    } finally {
      setBusy(null);
    }
  }

  const fd = (d?: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) : "");
  const table = loaded?.source.kind === "table" ? loaded.source.table : null;
  const lines = result?.lines.filter((l) => (FIELDS as readonly string[]).includes(l.field) && (l.converted || l.file)) ?? [];
  const value = (field: string, v?: number) => (v === undefined ? t.absent : field === "landings" ? String(v) : formatDuration(v));
  const differs = lines.some((l) => l.differs);
  const empty = !!loaded && !result?.flights.length;
  const app = loaded?.source.kind === "table" ? loaded.source.app : loaded?.source.app;

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <DropZone accept=".csv,.tsv,.txt,.xlsx,.pdf,text/csv,text/plain,application/pdf" onFile={(f) => void open((lib) => lib.readSource(f), f.name)} label={busy === "read" ? t.reading : t.drop} />
        <p className="mt-4 flex items-start gap-2 text-sm"><Lock size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden /> {t.privacy}</p>
        <button type="button" className="btn btn-secondary btn-sm mt-4" disabled={busy !== null} onClick={() => void open(async (lib) => lib.sourceFromTable((await import("@cielo/core")).parseCsv(lib.SAMPLE_CSV)), t.sampleName)}>
          {t.sample}
        </button>
        <div role="alert">
          {error || empty ? (
            <p className="mt-4 rounded-xl border border-[var(--warning)] px-4 py-3 text-sm">
              {error ? t.errors[error] : t.errors.columns}{" "}
              {error !== "xls" && error !== "too_big" ? t.help : null}
            </p>
          ) : null}
        </div>
      </div>

      {loaded && result && result.flights.length ? (
        <div ref={resultRef} className="grid scroll-mt-24 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="card min-w-0 p-5">
            <h2 className="text-xl font-bold tracking-tight">{t.check}</h2>
            <p className="mt-1 break-words text-sm text-muted">{loaded.name}{app ? ` · ${app}` : ""}</p>
            <p className="mt-3 text-sm">{t.summary(result.flights.length, fd(result.first), fd(result.last))}</p>
            {table ? (
              <label className="mt-4 block max-w-xs">
                <span className="text-xs font-semibold text-muted">{t.dateOrder}</span>
                <select className="input mt-1" value={order ?? table.dateOrder} onChange={(e) => setOrder(e.target.value as DateOrder)}>
                  {(["dmy", "mdy", "ymd"] as const).map((o) => <option key={o} value={o}>{t.orders[o]}</option>)}
                </select>
              </label>
            ) : null}
            {result.noFunction ? (
              <label className="mt-4 block rounded-xl border border-[var(--warning)] p-4">
                <span className="text-sm font-semibold">{t.noFunction(result.noFunction)}</span>
                <select className="input mt-2" value={fn} onChange={(e) => setFn(e.target.value as DefaultFunction)}>
                  {(["FILE", "PIC", "SIC", "DUAL"] as const).filter((f) => f !== "FILE" || result.hasFunctions).map((f) => <option key={f} value={f}>{t.functions[f]}</option>)}
                </select>
              </label>
            ) : null}
            <table className="mt-5 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2 font-semibold" scope="col"><span className="sr-only">{t.check}</span></th>
                  <th className="py-2 text-right font-semibold" scope="col">{t.inFile}</th>
                  <th className="py-2 text-right font-semibold" scope="col">{t.converted}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.map((l) => (
                  <tr key={l.field}>
                    <th scope="row" className="py-2 text-left font-medium">{t.fields[l.field as (typeof FIELDS)[number]]}</th>
                    <td className="num py-2 text-right text-muted">{value(l.field, l.file)}</td>
                    <td className={`num py-2 text-right font-semibold ${l.differs ? "text-[var(--warning)]" : ""}`}>{value(l.field, l.converted)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {result.opening.totalMin ? <p className="mt-3 text-sm">{t.carried(formatDuration(result.opening.totalMin))}</p> : null}
            {result.simInTotal ? <p className="mt-3 text-sm">{t.simInTotal(formatDuration(result.simInTotal))}</p> : null}
            {result.noTime ? <p className="mt-3 text-sm">{t.noTime(result.noTime)}</p> : null}
            <p className="mt-3 text-xs text-muted">{differs ? `${t.differs} ` : ""}{t.computed}</p>
            {result.check.rejected.length ? (
              <details className="mt-4 rounded-xl border border-border p-4 text-sm">
                <summary className="cursor-pointer font-semibold">{t.rejected(result.check.rejected.length)}</summary>
                <ul className="mt-2 space-y-1 text-muted">
                  {result.check.rejected.slice(0, 50).map((r) => <li key={r.row}>{t.row(r.row)} {r.reasons.map((x) => t.reasons[x as RejectReason]).join(", ")}</li>)}
                  {result.check.rejected.length > 50 ? <li>…</li> : null}
                </ul>
              </details>
            ) : null}
          </div>

          <div className="card self-start p-5">
            <h2 className="text-xl font-bold tracking-tight">{t.get}</h2>
            <label className="mt-4 block">
              <span className="text-xs font-semibold text-muted">{t.pilot}</span>
              <input className="input mt-1" value={pilot} maxLength={80} autoComplete="name" onChange={(e) => setPilot(e.target.value)} />
            </label>
            <label className="mt-3 block">
              <span className="text-xs font-semibold text-muted">{t.licence}</span>
              <input className="input mt-1" value={licence} maxLength={40} autoComplete="off" onChange={(e) => setLicence(e.target.value)} />
            </label>
            <button type="button" className="btn btn-primary mt-5 w-full" disabled={busy !== null} onClick={() => void download("pdf")}>
              <FileDown size={17} aria-hidden /> {busy === "pdf" ? t.making : t.pdf}
            </button>
            <button type="button" className="btn btn-secondary mt-3 w-full" disabled={busy !== null} onClick={() => void download("xlsx")}>
              <FileDown size={17} aria-hidden /> {busy === "xlsx" ? t.making : t.xlsx}
            </button>
            <p className="mt-4 text-xs text-muted" aria-live="polite">{done ? t.done : t.responsible}</p>
            <div className="mt-6 border-t border-border pt-4">
              <p className="text-sm">{t.cta}</p>
              <Link href="/inscription" className="btn btn-secondary btn-sm mt-3">{t.try} →</Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
