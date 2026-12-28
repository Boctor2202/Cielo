"use client";

import { Pencil, Plane, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AIRCRAFT_CATEGORIES, aircraftTypeLabel, aircraftTypeLabels, aircraftTypeOf, ENGINE_TYPES, type Aircraft, type AircraftCategory, type AircraftType, type BulkEditPlan, type EngineType, type OperationMode } from "@cielo/core";
import { AircraftPhoto } from "@/components/app/AircraftPhoto";
import { Card, Empty, Field, Modal, PageTitle, Segmented, Toggle } from "@/components/app/ui";
import { useDuration, useFlights, useTable, useTypes } from "@/lib/hooks";
import { useAirports } from "@/lib/airports";
import { editAircraft, findType, previewAircraftEdit, saveAircraft, saveCustomType, softDelete } from "@/lib/repo";

const EMPTY = { registration: "", typeIcao: "", variant: "", operator: "", defaultOperation: "single_pilot" as OperationMode, complex: false, highPerformance: false, tailwheel: false };
const EMPTY_TYPE = { icao: "", manufacturer: "", model: "", category: "airplane" as AircraftCategory, engineType: "piston" as EngineType, engineCount: 1, multiPilot: false, classOrTypeRating: "" };

export default function AircraftPage() {
  const t = useTranslations("app.aircraft");
  const tc = useTranslations("common");
  const tf = useTranslations("app.form");
  const aircraft = useTable("aircraft");
  const types = useTypes();
  const flights = useFlights();
  const d = useDuration();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [ct, setCt] = useState(EMPTY_TYPE);
  const airports = useAirports();
  /** the aircraft being corrected; none: a new one */
  const [editing, setEditing] = useState<Aircraft | null>(null);
  /** its flights would change too: asked before saving */
  const [ask, setAsk] = useState<{ type: AircraftType; plan: BulkEditPlan } | null>(null);
  const [busy, setBusy] = useState(false);

  function start(a: Aircraft | null) {
    const type = a ? aircraftTypeOf(a, types ?? []) : undefined;
    const noted = a && !type ? (aircraftTypeLabel(a, types ?? [], flights ?? [])?.icao ?? "") : "";
    setEditing(a);
    setAsk(null);
    setCustom(false);
    setCt({ ...EMPTY_TYPE, icao: noted });
    setForm(a ? { registration: a.registration, typeIcao: type?.icao ?? noted, variant: a.variant ?? "", operator: a.operator ?? "", defaultOperation: a.defaultOperation, complex: !!a.complex, highPerformance: !!a.highPerformance, tailwheel: !!a.tailwheel } : EMPTY);
    setOpen(true);
  }

  const stats = useMemo(() => {
    const m = new Map<string, { n: number; min: number }>();
    for (const f of flights ?? []) {
      if (!f.registration) continue;
      const e = m.get(f.registration) ?? { n: 0, min: 0 };
      e.n++;
      e.min += f.totalMin;
      m.set(f.registration, e);
    }
    return m;
  }, [flights]);

  const labels = useMemo(() => aircraftTypeLabels(aircraft ?? [], types ?? [], flights ?? []), [aircraft, types, flights]);
  const fields = (type: AircraftType) => ({ registration: form.registration, aircraftTypeId: type.id, variant: form.variant || undefined, operator: form.operator || undefined, defaultOperation: form.defaultOperation, complex: form.complex, highPerformance: form.highPerformance, tailwheel: form.tailwheel });

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      let type = findType(types ?? [], form.typeIcao);
      if (custom) {
        type = await saveCustomType({ ...ct, classOrTypeRating: ct.classOrTypeRating || undefined });
        // created once, even if the pilot then goes back to the form
        setCustom(false);
        setForm((f) => ({ ...f, typeIcao: type!.icao }));
      }
      if (!type || !form.registration.trim()) return;
      if (editing && airports) {
        const plan = await previewAircraftEdit(editing.id, { registration: form.registration, type }, airports);
        if (plan.changed.length) return setAsk({ type, plan });
        await editAircraft(editing.id, fields(type), []);
      } else await saveAircraft(fields(type));
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }
  async function confirmEdit(flightsToo: boolean) {
    if (!editing || !ask || busy) return;
    setBusy(true);
    try {
      await editAircraft(editing.id, fields(ask.type), flightsToo ? ask.plan.changed : []);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title={t("title")} subtitle={t("subtitle")} actions={<button type="button" className="btn btn-primary btn-sm" onClick={() => start(null)}><Plus size={15} /> {t("add")}</button>} />
      {aircraft && aircraft.length === 0 ? (
        <Card><Empty icon={<Plane size={36} />} text={t("empty")} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...(aircraft ?? [])].sort((a, b) => Number(labels.has(a.id)) - Number(labels.has(b.id)) || (stats.get(b.registration)?.min ?? 0) - (stats.get(a.registration)?.min ?? 0)).map((a) => {
            const ty = aircraftTypeOf(a, types ?? []);
            const label = labels.get(a.id);
            const s = stats.get(a.registration);
            return (
              <div key={a.id} className="card p-5">
                <AircraftPhoto registration={a.registration} className="mb-4" />
                <div className="flex items-start justify-between">
                  <div>
                    <p className="num text-xl font-semibold">{a.registration}{label && <span className="ml-2 text-base text-accent">{label.icao}</span>}</p>
                    <p className={label ? "text-sm text-muted" : "text-sm text-warning"}>{label ? [label.name, a.variant].filter(Boolean).join(" · ") : t("noType")}</p>
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" className="btn btn-ghost btn-sm !px-2" data-coach="aircraft.edit" aria-label={`${t("edit")} ${a.registration}`} title={t("edit")} onClick={() => start(a)}><Pencil size={15} /></button>
                    <button type="button" className="btn btn-ghost btn-sm !px-2" aria-label={`${tc("delete")} ${a.registration}`} title={tc("delete")} onClick={() => confirm(tc("confirmDelete")) && softDelete("aircraft", a.id)}><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                  {ty?.classOrTypeRating && <span className="rounded bg-surface-2 px-2 py-0.5">{ty.classOrTypeRating}</span>}
                  <span className="rounded bg-surface-2 px-2 py-0.5">{a.defaultOperation === "multi_pilot" ? tf("multiPilot") : tf("singlePilot")}</span>
                  {a.operator && <span className="rounded bg-surface-2 px-2 py-0.5">{a.operator}</span>}
                </div>
                <p className="num mt-4 text-sm"><span className="font-semibold">{d(s?.min ?? 0)}</span> <span className="text-muted">· {t("flights", { count: s?.n ?? 0 })}</span></p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={ask ? t("flightsTitle") : editing ? `${t("edit")} ${editing.registration}` : t("add")}>
        {ask ? (
          <div className="space-y-4">
            <p>{t("flightsBody", { n: ask.plan.changed.length })}</p>
            {ask.plan.signed > 0 && <p className="text-warning">{t("flightsSigned", { n: ask.plan.signed })}</p>}
            {ask.plan.locked > 0 && <p className="text-sm text-muted">{t("flightsLocked", { n: ask.plan.locked })}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setAsk(null)}>{tc("cancel")}</button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => confirmEdit(false)}>{t("flightsNo")}</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => confirmEdit(true)}>{t("flightsYes")}</button>
            </div>
          </div>
        ) : (
        <div className="space-y-4">
          <AircraftPhoto registration={form.registration} hex={editing?.icaoHex} className="mx-auto max-w-xs" />
          {editing && !custom && form.typeIcao && !findType(types ?? [], form.typeIcao) && <p className="text-sm text-warning">{t("typeNoted", { type: form.typeIcao })}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("registration")}><input className="input num uppercase" value={form.registration} onChange={(e) => setForm({ ...form, registration: e.target.value.toUpperCase() })} /></Field>
            {!custom && (
              <Field label={t("type")} hint={findType(types ?? [], form.typeIcao)?.model}>
                <input className="input num uppercase" list="types-dl" placeholder={t("searchType")} value={form.typeIcao} onChange={(e) => setForm({ ...form, typeIcao: e.target.value.toUpperCase() })} />
                <datalist id="types-dl">{types?.map((ty) => <option key={ty.id} value={ty.icao}>{ty.manufacturer} {ty.model}</option>)}</datalist>
              </Field>
            )}
            <Field label={t("variant")}><input className="input" value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} /></Field>
            <Field label={t("operator")}><input className="input" value={form.operator} onChange={(e) => setForm({ ...form, operator: e.target.value })} /></Field>
          </div>
          <Field label={t("defaultOperation")}>
            <Segmented value={form.defaultOperation} onChange={(v) => setForm({ ...form, defaultOperation: v })} options={[{ value: "single_pilot", label: tf("singlePilot") }, { value: "multi_pilot", label: tf("multiPilot") }]} />
          </Field>
          <div className="flex flex-wrap gap-5">
            <Toggle checked={form.complex} onChange={(v) => setForm({ ...form, complex: v })} label={t("complex")} />
            <Toggle checked={form.highPerformance} onChange={(v) => setForm({ ...form, highPerformance: v })} label={t("highPerf")} />
            <Toggle checked={form.tailwheel} onChange={(v) => setForm({ ...form, tailwheel: v })} label={t("tailwheel")} />
          </div>
          <Toggle checked={custom} onChange={setCustom} label={t("customType")} />
          {custom && (
            <div className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
              <Field label={t("icao")}><input className="input num uppercase" value={ct.icao} onChange={(e) => setCt({ ...ct, icao: e.target.value.toUpperCase() })} /></Field>
              <Field label={t("manufacturer")}><input className="input" value={ct.manufacturer} onChange={(e) => setCt({ ...ct, manufacturer: e.target.value })} /></Field>
              <Field label={t("model")}><input className="input" value={ct.model} onChange={(e) => setCt({ ...ct, model: e.target.value })} /></Field>
              <Field label={t("rating")}><input className="input" value={ct.classOrTypeRating} onChange={(e) => setCt({ ...ct, classOrTypeRating: e.target.value })} /></Field>
              <Field label={t("category")}>
                <select className="input" value={ct.category} onChange={(e) => setCt({ ...ct, category: e.target.value as AircraftCategory })}>
                  {AIRCRAFT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label={t("engineType")}>
                <select className="input" value={ct.engineType} onChange={(e) => setCt({ ...ct, engineType: e.target.value as EngineType })}>
                  {ENGINE_TYPES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label={t("engines")}><input type="number" min={0} max={8} className="input num" value={ct.engineCount} onChange={(e) => setCt({ ...ct, engineCount: +e.target.value || 0 })} /></Field>
              <div className="flex items-end pb-2"><Toggle checked={ct.multiPilot} onChange={(v) => setCt({ ...ct, multiPilot: v })} label={t("multiPilotCert")} /></div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{tc("cancel")}</button>
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !form.registration || (custom ? !ct.icao || !ct.model : !findType(types ?? [], form.typeIcao))}>{tc("save")}</button>
          </div>
        </div>
        )}
      </Modal>
    </>
  );
}
