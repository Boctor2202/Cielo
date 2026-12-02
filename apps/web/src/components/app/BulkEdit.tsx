"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { APPROACH_TYPES, BULK_EDIT_KINDS, LOGGED_SHARES, PILOT_FUNCTIONS, shareLabel, type BulkEdit, type BulkEditKind, type BulkEditPlan, type PilotFunction } from "@cielo/core";
import { Modal } from "@/components/app/ui";
import { OperatorInput } from "@/components/app/OperatorInput";
import { useAirports } from "@/lib/airports";
import { bulkEditFlights, previewBulkEdit } from "@/lib/repo";

/**
 * Editing the flights selected in the logbook: one field, its new value, a preview of what changes (and of the
 * signatures it breaks, the locked flights it leaves), then the change on every flight.
 */
export function BulkEditModal({ open, ids, knownOperators, onClose, onDone }: { open: boolean; ids: string[]; knownOperators: string[]; onClose: () => void; onDone: (changed: number) => void }) {
  const t = useTranslations("app.bulk");
  const tfn = useTranslations("app.functions");
  const airports = useAirports();
  const [kind, setKind] = useState<BulkEditKind>("function");
  const [fn, setFn] = useState<PilotFunction>("PIC");
  const [text, setText] = useState("");
  const [text2, setText2] = useState("");
  const [flag, setFlag] = useState(true);
  const [multi, setMulti] = useState(true);
  const [share, setShare] = useState(1);
  const [remMode, setRemMode] = useState<"append" | "replace" | "clear">("append");
  const [apType, setApType] = useState(APPROACH_TYPES[0]!);
  const [apCount, setApCount] = useState(1);
  const [plan, setPlan] = useState<BulkEditPlan | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPlan(null);
    setText("");
    setText2("");
  }, [open, kind]);

  const edit: BulkEdit | null = useMemo(() => {
    switch (kind) {
      case "function": return { kind, value: fn };
      case "picName": return { kind, value: text };
      case "pilotFlying": return { kind, value: flag };
      case "operation": return { kind, value: multi ? "multi_pilot" : "single_pilot" };
      case "aircraft": return text || text2 ? { kind, ...(text ? { registration: text } : {}), ...(text2 ? { aircraftTypeIcao: text2 } : {}) } : null;
      case "operator": return { kind, value: text };
      case "ifr": case "actualImc": case "xc": return { kind, value: flag };
      case "night": return { kind };
      case "loggedShare": return { kind, value: share === 1 ? undefined : share };
      case "flightNumber": return { kind, value: text };
      case "remarks": return remMode !== "clear" && !text.trim() ? null : { kind, mode: remMode, value: text };
      case "crew": return text.trim() ? { kind, member: { name: text, role: text2.trim() || "—" } } : null;
      case "approach": return { kind, approach: { type: apType, count: apCount, ...(text.trim() ? { airport: text.trim().toUpperCase() } : {}) } };
      case "fstd": return { kind, ...(text.trim() ? { fstdType: text.trim() } : {}) };
    }
  }, [kind, fn, text, text2, flag, multi, share, remMode, apType, apCount]);

  // what the edit would do, worked out again as the value changes
  useEffect(() => {
    if (!open || !edit || !airports) return setPlan(null);
    let alive = true;
    const h = setTimeout(() => void previewBulkEdit(ids, edit, airports).then((p) => alive && setPlan(p)), 150);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [open, edit, ids, airports]);

  const apply = async () => {
    if (!edit || !airports) return;
    setBusy(true);
    try {
      const p = await bulkEditFlights(ids, edit, airports);
      onDone(p.changed.length);
    } finally {
      setBusy(false);
    }
  };

  const chip = (on: boolean, label: string, onClick: () => void, key?: string) => (
    <button key={key ?? label} type="button" onClick={onClick} aria-pressed={on} className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-accent bg-accent font-semibold text-[var(--accent-contrast)]" : "border-border hover:border-accent/60"}`}>
      {label}
    </button>
  );
  const hint = (["function", "pilotFlying", "operation", "aircraft", "night", "loggedShare", "fstd"] as BulkEditKind[]).includes(kind) ? t(`h.${kind}` as "h.function") : null;

  return (
    <Modal open={open} onClose={onClose} title={t("title", { count: ids.length })}>
      <p className="-mt-1 text-sm text-muted">{t("intro")}</p>
      <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-muted">{t("field")}</label>
      <select className="input mt-1.5" value={kind} onChange={(e) => setKind(e.target.value as BulkEditKind)}>
        {BULK_EDIT_KINDS.map((k) => <option key={k} value={k}>{t(`f.${k}` as "f.function")}</option>)}
      </select>

      {kind !== "night" && kind !== "fstd" && <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-muted">{t("value")}</label>}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {kind === "function" && PILOT_FUNCTIONS.map((f) => chip(fn === f, tfn(f), () => setFn(f), f))}
        {kind === "pilotFlying" && [chip(flag, t("pf"), () => setFlag(true)), chip(!flag, t("pm"), () => setFlag(false))]}
        {kind === "operation" && [chip(!multi, t("single"), () => setMulti(false)), chip(multi, t("multi"), () => setMulti(true))]}
        {(kind === "ifr" || kind === "actualImc" || kind === "xc") && [chip(flag, t("all"), () => setFlag(true)), chip(!flag, t("none"), () => setFlag(false))]}
        {kind === "loggedShare" && LOGGED_SHARES.map((s) => chip(share === s, s === 1 ? t("shareAll") : shareLabel(s), () => setShare(s), String(s)))}
        {kind === "remarks" && [chip(remMode === "append", t("remAppend"), () => setRemMode("append")), chip(remMode === "replace", t("remReplace"), () => setRemMode("replace")), chip(remMode === "clear", t("remClear"), () => setRemMode("clear"))]}
      </div>
      {(kind === "picName" || kind === "flightNumber" || (kind === "remarks" && remMode !== "clear")) && (
        <input className="input mt-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === "remarks" ? t("text") : t(`f.${kind}` as "f.picName")} />
      )}
      {kind === "fstd" && <input className="input mt-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("fstdType")} />}
      {kind === "operator" && <div className="mt-2"><OperatorInput value={text} onChange={setText} known={knownOperators} placeholder={t("f.operator")} /></div>}
      {kind === "aircraft" && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input className="input num uppercase" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("registration")} />
          <input className="input num uppercase" value={text2} onChange={(e) => setText2(e.target.value)} placeholder={t("type")} />
        </div>
      )}
      {kind === "crew" && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("crewName")} />
          <input className="input" value={text2} onChange={(e) => setText2(e.target.value)} placeholder={t("crewRole")} />
        </div>
      )}
      {kind === "approach" && (
        <div className="mt-2 grid grid-cols-[1fr_90px_1fr] gap-2">
          <select className="input" value={apType} onChange={(e) => setApType(e.target.value)} aria-label={t("apType")}>
            {APPROACH_TYPES.map((a) => <option key={a}>{a}</option>)}
          </select>
          <input className="input num" type="number" min={1} max={20} value={apCount} onChange={(e) => setApCount(Math.max(1, Number(e.target.value) || 1))} aria-label={t("apCount")} />
          <input className="input num uppercase" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("apAirport")} />
        </div>
      )}
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}

      {plan && (
        <div className="mt-4 space-y-1 text-sm">
          <p className="font-semibold">{t("preview", { count: plan.changed.length })}</p>
          {plan.signed > 0 && <p className="rounded-lg bg-caution/15 px-3 py-2 text-caution">{t("signed", { count: plan.signed })}</p>}
          {plan.locked > 0 && <p className="text-muted">{t("locked", { count: plan.locked })}</p>}
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>{t("cancel")}</button>
        <button type="button" className="btn btn-primary" disabled={!plan || !plan.changed.length || busy} onClick={() => void apply()}>
          {t("apply", { count: plan?.changed.length ?? 0 })}
        </button>
      </div>
    </Modal>
  );
}
