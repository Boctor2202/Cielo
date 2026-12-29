"use client";

import { AlertTriangle, Check, Pencil, Undo2, X } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { formatDuration, localAirportSuggestion, missingAirport, rowMinutes, sameAircraftMissing, type CheckField, type ImportChange, type ImportCheck, type TotalsAfterImport, type ImportChoices, type ImportedRow, type ImportRowEdit, type PageTotalsCheck } from "@cielo/core";
import { Card, ClockInput, DurationInput, Field, Segmented } from "./ui";
import { GearButton, type GearPhase } from "./GearButton";

type Row = ImportedRow & { excluded?: boolean; keepDuplicate?: boolean };

/** Totals shown above the flights, in this order (a line only when it has something). */
const TOTALS: CheckField[] = ["total", "pic", "dual", "copilot", "picus", "instructor", "multiPilot", "xc", "vfr", "ifr", "night", "landings", "fstd"];

const fmt = (f: CheckField, n: number | undefined) => (n === undefined ? "—" : f === "landings" ? String(n) : formatDuration(n));
const isoToDmy = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d ?? "");

/**
 * The single check before an import: the totals Geardown will record (live), the choices for every flight
 * (rules, function, cross-country), then the flights one by one — those worth a look first — each editable
 * in place or left out. Nothing is saved before "Import".
 */
export function ImportReview({
  rows,
  check,
  firstRow,
  choices,
  onChoices,
  edits,
  onEdit,
  onConfirm,
  onCancel,
  busy,
  fills = 0,
  after = null,
  openings = 0,
  pageCheck = null,
  gear,
  changes = null,
  children,
}: {
  rows: Row[];
  check: ImportCheck | null;
  firstRow: number;
  choices: ImportChoices;
  onChoices: (c: ImportChoices) => void;
  edits: Record<number, ImportRowEdit>;
  onEdit: (rowIndex: number, e: ImportRowEdit) => void;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
  /** flights already logged that get their takeoffs and landings from this document */
  fills?: number;
  /** the logbook's totals once the import is saved */
  after?: TotalsAfterImport | null;
  /** carried totals of a previous logbook the import adds */
  openings?: number;
  /** a paper logbook: the flights read against the totals printed at the foot of its pages */
  pageCheck?: PageTotalsCheck | null;
  /** the import's validation button state */
  gear?: { phase: GearPhase; message?: string };
  /** what the import writes, on the new flights and on those already logged */
  changes?: { added: ImportChange[]; filled: ImportChange[] } | null;
  /** what the page has to say about the file (columns, flights to remove…), shown under the import button */
  children?: React.ReactNode;
}) {
  const t = useTranslations("app.import.review");
  const tg = useTranslations("gear");
  const [open, setOpen] = useState<number | null>(null);
  // an airfield just given to a local flight, offered to the other flights without one on the same aircraft
  const [bulk, setBulk] = useState<{ code: string; reg: string; rows: Row[] } | null>(null);
  const noAirport = rows.filter(missingAirport);
  const giveAirfield = (r: Row, code: string) => {
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,4}$/.test(c)) return;
    onEdit(r.rowIndex, { ...(edits[r.rowIndex] ?? {}), dep: c, arr: c });
    const others = sameAircraftMissing(rows, r.rowIndex);
    setBulk(others.length ? { code: c, reg: r.input?.registration ?? "", rows: others } : null);
  };
  const dupOf = check?.duplicateOf ?? {};
  const reasons = (r: Row): string[] => {
    if (r.excluded) return [];
    if (r.errors.length) return r.errors.map((e) => t(`err.${e === "date" || e === "route" || e === "times" ? e : "other"}`));
    const d = dupOf[r.rowIndex];
    if (d) {
      const f = d.flight;
      const when = (f.outUtc ?? f.offUtc)?.slice(11, 16);
      return [t(d.kind === "exact" ? "dup.exact" : "dup.probable", { flight: `${isoToDmy(f.date)} ${f.depIcao}→${f.arrIcao}${when ? ` ${when}` : ""} · ${fmt("total", f.totalMin)}` })];
    }
    return (check?.flags[r.rowIndex] ?? []).map((f) => (f === "times" ? t("why.times", { total: fmt("total", r.explicit.total) }) : f === "airport" ? t("why.airport") : t("why.diff", { field: t(`f.${f}`) })));
  };
  const toCheck = rows.filter((r) => reasons(r).length > 0);
  // the flights to check first, as soon as the check knows them; "all" once the pilot asks for it
  const [chosen, setFilter] = useState<"check" | "all" | null>(null);
  const filter = chosen ?? (toCheck.length ? "check" : "all");
  const shown = filter === "check" && toCheck.length ? toCheck : rows;
  const flights = rows.filter((r) => !r.excluded && !r.errors.length && r.input && !r.input.isFstd).length;
  const sessions = rows.filter((r) => !r.excluded && !r.errors.length && r.input?.isFstd).length;
  // the usual columns always shown (a zero is an answer too); the others when they hold something
  const ALWAYS: CheckField[] = ["total", "pic", "dual", "copilot", "picus", "xc", "vfr", "ifr", "night", "landings"];
  const lines = TOTALS.map((f) => check?.lines.find((l) => l.field === f)).filter((l): l is NonNullable<typeof l> => !!l && (ALWAYS.includes(l.field) || l.geardown > 0 || (l.file ?? 0) > 0));

  // the import button comes first, above every warning: with thousands of flights nobody has to scroll to the end
  const actions = (first: boolean) => (
    <>
      {check && check.kept === 0 && !fills && !openings && <p className="mt-3 rounded-lg bg-surface-2/60 px-3 py-2 text-sm">{t("nothingNew")}</p>}
      <div className={`flex flex-wrap items-center justify-end gap-2 ${first ? "mt-3" : "mt-5"}`}>
        {first && toCheck.length > 0 && <span className="mr-auto text-sm text-[var(--caution)]">{t("filterCheck", { count: toCheck.length })}</span>}
        <button type="button" className="btn btn-ghost" onClick={onCancel}>{t("cancel")}</button>
        <div data-coach={first ? "import.confirm" : undefined}>
          <GearButton
            phase={gear?.phase ?? (busy ? "busy" : "idle")}
            message={gear?.message}
            label={!check ? t("comparing") : check.kept === 0 && fills ? t("confirmFills", { count: fills }) : check.kept === 0 && openings ? t("confirmOpening") : fills ? t("confirmBoth", { count: check.kept, fills }) : t("confirm", { count: check.kept })}
            doneLabel={tg("imported")}
            disabled={busy || !check || (check.kept === 0 && !fills && !openings)}
            onClick={onConfirm}
          />
        </div>
      </div>
    </>
  );

  return (
    <Card title={t("title")} action={<span className="text-sm text-muted">{t("counts", { flights, sessions })}</span>}>
      {check && !fills && Object.keys(dupOf).length > 0 && (
        <p className="mb-2 text-sm font-semibold">{t("dupLine", { dups: Object.keys(dupOf).length, kept: check.kept })}</p>
      )}
      {after && (
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          {[
            { label: t("afterAll"), now: after.flightNow + after.fstdNow, then: after.flight + after.fstd },
            { label: t("afterFlight"), now: after.flightNow, then: after.flight },
          ].map((x) => (
            <div key={x.label} className="rounded-xl border border-accent/40 bg-accent/5 px-3 py-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-muted">{x.label}</p>
              <p className="num text-xl font-semibold text-accent">{fmt("total", x.then)}</p>
              <p className="text-[11.5px] text-muted">{t("afterNow", { v: fmt("total", x.now), d: `${x.then >= x.now ? "+" : "−"}${fmt("total", Math.abs(x.then - x.now))}` })}</p>
            </div>
          ))}
        </div>
      )}
      {actions(true)}
      {check && check.kept > 0 && changes && changes.added.length > 0 && <Changes title={t("newNote", { count: check.kept })} list={changes.added} />}
      {check && fills > 0 && <Changes title={t("fillsNote", { count: fills })} list={changes?.filled ?? []} />}
      {children && <div className="mt-5">{children}</div>}
      {check && check.noType.flights > 0 && (
        <p className="mt-4 text-sm text-[var(--warning)]">{t("noType", { count: check.noType.flights, regs: check.noType.registrations.slice(0, 6).join(", ") + (check.noType.registrations.length > 6 ? "…" : "") })}</p>
      )}
      <p className="mt-4 text-sm text-muted">{t("intro")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {lines.map((l) => {
          const off = l.file !== undefined && l.rows.length > 0;
          return (
            <div key={l.field} className={`rounded-xl px-3 py-2 ${off ? "bg-[var(--caution)]/12" : "bg-surface-2/60"}`}>
              <p className={`num text-lg font-semibold ${off ? "text-[var(--caution)]" : l.file !== undefined ? "text-accent" : ""}`}>{fmt(l.field, l.geardown)}</p>
              <p className="text-[11.5px] text-muted">
                {t(`f.${l.field}`)}
                {l.file !== undefined && ` · ${t("read", { v: fmt(l.field, l.file) })}`}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-xl border border-border p-3">
        <p className="text-sm text-muted">{t("choicesHelp")}</p>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
          <div>
            <p className="label-caps mb-1">{t("rules")}</p>
            <Segmented value={choices.rules} onChange={(rules) => onChoices({ ...choices, rules })} options={(["doc", "VFR", "IFR"] as const).map((v) => ({ value: v, label: v === "doc" ? t("asRead") : v }))} />
          </div>
          <div>
            <p className="label-caps mb-1">{t("function")}</p>
            <Segmented value={choices.function} onChange={(fn) => onChoices({ ...choices, function: fn })} options={(["doc", "PIC", "SIC", "PICUS", "DUAL"] as const).map((v) => ({ value: v, label: v === "doc" ? t("asRead") : t(`fn.${v}`) }))} />
          </div>
          <div>
            <p className="label-caps mb-1">{t("xc")}</p>
            <Segmented value={choices.xc ?? "doc"} onChange={(xc) => onChoices({ ...choices, xc })} options={(["doc", "other", "none"] as const).map((v) => ({ value: v, label: v === "doc" ? t("asRead") : t(`xc_${v}`) }))} />
          </div>
        </div>
      </div>

      {pageCheck && (
        <div className={`mt-4 rounded-xl px-3 py-2 text-sm ${pageCheck.off.length ? "bg-[var(--caution)]/12 text-[var(--caution)]" : "bg-surface-2/60 text-muted"}`}>
          {pageCheck.off.length ? (
            <>
              <p className="flex items-start gap-1.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t("pages.off", { read: formatDuration(pageCheck.readMin), expected: formatDuration(pageCheck.expectedMin) })}</p>
              <ul className="num mt-1 list-disc pl-6">
                {pageCheck.off.slice(0, 12).map((o, k) => (
                  <li key={k}>{o.from ? t("pages.page", { from: isoToDmy(o.from), to: isoToDmy(o.to), read: formatDuration(o.readMin), expected: formatDuration(o.expectedMin) }) : t("pages.pageNoDate", { read: formatDuration(o.readMin), expected: formatDuration(o.expectedMin) })}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="flex items-center gap-1.5"><Check size={14} /> {t("pages.ok", { expected: formatDuration(pageCheck.expectedMin) })}</p>
          )}
        </div>
      )}

      {noAirport.length > 0 && (
        <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-[var(--caution)]/12 px-3 py-2 text-sm text-[var(--caution)]">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t("airfield.missing", { count: noAirport.length })}
        </p>
      )}
      {bulk && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-accent/8 px-3 py-2 text-sm">
          <span className="flex-1">
            {t("airfield.bulk", { code: bulk.code, count: bulk.rows.length, reg: bulk.reg, from: isoToDmy(bulk.rows[0]?.input?.date), to: isoToDmy(bulk.rows[bulk.rows.length - 1]?.input?.date) })}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              for (const o of bulk.rows) onEdit(o.rowIndex, { ...(edits[o.rowIndex] ?? {}), dep: bulk.code, arr: bulk.code });
              setBulk(null);
            }}
          >
            {t("airfield.apply")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBulk(null)}>{t("airfield.no")}</button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <Segmented value={filter} onChange={setFilter} options={[{ value: "check", label: t("filterCheck", { count: toCheck.length }) }, { value: "all", label: t("filterAll", { count: rows.length }) }]} />
      </div>
      <ul className="mt-3 space-y-2">
        {shown.slice(0, 300).map((r) => {
          const why = reasons(r);
          const i = r.input;
          const min = rowMinutes(r);
          return (
            <li key={r.rowIndex} className={`rounded-xl border p-3 ${r.excluded ? "border-border opacity-55" : why.length ? "border-[var(--caution)]/70 bg-[var(--caution)]/8" : "border-border"}`}>
              <button type="button" className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-left" onClick={() => setOpen(open === r.rowIndex ? null : r.rowIndex)}>
                <span className="num font-semibold">
                  {r.rowIndex + firstRow} · {isoToDmy(i?.date)} {i?.isFstd ? `· ${i.fstdType ?? t("sim")}` : `· ${i?.depIcao ?? "?"} → ${i?.arrIcao ?? "?"}`}
                </span>
                <span className="num flex flex-wrap items-center gap-x-3 text-sm text-muted">
                  {!i?.isFstd && (i?.out || i?.in) && <span>{[i?.out, i?.in].filter(Boolean).join("–")}</span>}
                  <span>{fmt("total", i?.isFstd ? i.fstdMin : min)}</span>
                  {!i?.isFstd && <span>{[i?.registration, i?.aircraftTypeIcao].filter(Boolean).join(" · ")}</span>}
                  <span>{i?.function === "DUAL" ? "Dual" : i?.function}{!i?.isFstd && ` · ${i?.ifr ? "IFR" : "VFR"}`}{i?.xcMin ? ` · XC ${formatDuration(i.xcMin)}` : ""}</span>
                  {r.excluded ? <span className="text-[var(--warning)]">{t("excluded")}</span> : <Pencil size={13} aria-label={t("edit")} />}
                </span>
              </button>
              {why.length > 0 && (
                <p className="mt-1 flex items-start gap-1.5 text-sm text-[var(--caution)]">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {why.join(" · ")}
                </p>
              )}
              {missingAirport(r) && r.input?.remarks && <p className="mt-1 text-sm text-muted">{r.input.remarks}</p>}
              {missingAirport(r) && open !== r.rowIndex && <AirfieldFill suggestion={localAirportSuggestion(rows, r.rowIndex)} onSet={(code) => giveAirfield(r, code)} />}
              {dupOf[r.rowIndex] && !r.excluded && (
                <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => onEdit(r.rowIndex, { ...(edits[r.rowIndex] ?? {}), keepDuplicate: true })}>{t("dup.keep")}</button>
              )}
              {r.keepDuplicate && !dupOf[r.rowIndex] && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  {t("dup.kept")}
                  <button type="button" className="underline" onClick={() => onEdit(r.rowIndex, { ...(edits[r.rowIndex] ?? {}), keepDuplicate: false })}>{t("dup.undo")}</button>
                </p>
              )}
              {open === r.rowIndex && i && <RowEditor row={r} edit={edits[r.rowIndex] ?? {}} onEdit={(e) => onEdit(r.rowIndex, e)} onClose={() => setOpen(null)} />}
            </li>
          );
        })}
      </ul>

      {/* the same button again for the pilot who went through the flights down to the last one */}
      {shown.length > 5 && actions(false)}
    </Card>
  );
}

/** What the import writes: « PF · 1,304 flights », « LIFUS · 614 flights · +939:50 »… */
function Changes({ title, list }: { title: string; list: ImportChange[] }) {
  const t = useTranslations("app.import.review");
  return (
    <div className="mt-3 rounded-xl border border-accent/40 bg-accent/5 px-3 py-2.5">
      <p className="text-sm font-semibold">{title}</p>
      {list.length > 0 && (
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.key} className="flex items-baseline justify-between gap-3">
              <span>{c.label}</span>
              <span className="num text-right text-muted">
                {c.amount && <b className="mr-2 font-semibold text-accent">{c.amount}</b>}
                {t("onFlights", { count: c.flights })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The airfield of a flight read without one: typed, or the one the flights around it suggest (never filled in alone). */
function AirfieldFill({ suggestion, onSet }: { suggestion?: string; onSet: (code: string) => void }) {
  const t = useTranslations("app.import.review");
  const [code, setCode] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSet(code);
      }}
    >
      <input className="input num" style={{ width: "7.5rem" }} value={code} maxLength={4} placeholder={t("airfield.ph")} aria-label={t("airfield.label")} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      <button type="submit" className="btn btn-secondary btn-sm" disabled={!/^[A-Z0-9]{3,4}$/.test(code)}>{t("airfield.set")}</button>
      {suggestion && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSet(suggestion)}>{t("airfield.suggest", { code: suggestion })}</button>
      )}
    </form>
  );
}

/** One flight (or simulator session) edited in place; every change is kept as the pilot's correction. */
function RowEditor({ row, edit, onEdit, onClose }: { row: Row; edit: ImportRowEdit; onEdit: (e: ImportRowEdit) => void; onClose: () => void }) {
  const t = useTranslations("app.import.review");
  const i = row.input!;
  const set = (patch: ImportRowEdit) => onEdit({ ...edit, ...patch });
  const text = (key: "date" | "dep" | "arr" | "registration" | "type" | "fstdType", value: string | undefined, upper = true) => (
    <Field label={t(`fld.${key}`)}>
      <input
        className="input num"
        defaultValue={value ?? ""}
        type={key === "date" ? "date" : "text"}
        onBlur={(e) => {
          const v = upper ? e.target.value.toUpperCase() : e.target.value;
          if (v !== (value ?? "")) set({ [key]: v });
        }}
      />
    </Field>
  );
  return (
    <div className="mt-3 border-t border-border pt-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {text("date", i.date, false)}
        {i.isFstd ? (
          <>
            {text("fstdType", i.fstdType)}
            <Field label={t("fld.fstdMin")}><DurationInput value={i.fstdMin} onChange={(m) => set({ fstdMin: m ?? 0 })} /></Field>
          </>
        ) : (
          <>
            {text("dep", i.depIcao)}
            {text("arr", i.arrIcao)}
            <Field label={t("fld.out")}><ClockInput value={i.out} onChange={(v) => set({ out: v ?? "" })} /></Field>
            <Field label={t("fld.in")}><ClockInput value={i.in} onChange={(v) => set({ in: v ?? "" })} /></Field>
            <Field label={t("fld.total")}><DurationInput value={row.explicit.total} onChange={(m) => set({ total: m })} /></Field>
            {text("registration", i.registration)}
            {text("type", i.aircraftTypeIcao)}
            <Field label={t("fld.landings")}>
              <input className="input num" inputMode="numeric" defaultValue={String((i.landingsDay ?? 0) + (i.landingsNight ?? 0))} onBlur={(e) => set({ landings: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
            <Field label={t("fld.night")}><DurationInput value={i.nightOverrideMin} onChange={(m) => set({ night: m ?? 0 })} /></Field>
            <Field label={t("fld.xc")}><DurationInput value={i.xcMin} onChange={(m) => set({ xc: m ?? 0 })} /></Field>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
        {!i.isFstd && (
          <div>
            <p className="label-caps mb-1">{t("rules")}</p>
            <Segmented value={i.ifr ? "IFR" : "VFR"} onChange={(v) => set({ rules: v })} options={[{ value: "VFR", label: "VFR" }, { value: "IFR", label: "IFR" }]} />
          </div>
        )}
        <div>
          <p className="label-caps mb-1">{t("function")}</p>
          <Segmented
            value={(["PIC", "SIC", "PICUS", "DUAL"].includes(i.function) ? i.function : "PIC") as "PIC" | "SIC" | "PICUS" | "DUAL"}
            onChange={(v) => set({ function: v })}
            options={(["PIC", "SIC", "PICUS", "DUAL"] as const).map((v) => ({ value: v, label: t(`fn.${v}`) }))}
          />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-2">
        {row.excluded ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ excluded: false })}><Undo2 size={14} /> {t("include")}</button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm text-[var(--warning)]" onClick={() => { set({ excluded: true }); onClose(); }}><X size={14} /> {t("exclude")}</button>
        )}
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}><Check size={14} /> {t("ok")}</button>
      </div>
    </div>
  );
}
