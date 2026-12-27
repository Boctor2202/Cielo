"use client";

import { Roll } from "@/components/ui/Roll";
import { AlertOctagon, Info } from "lucide-react";
import { AirportInput } from "@/components/app/AirportInput";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  analyseFtl, buildDutyPeriods, DEFAULT_FTL_SETTINGS, dutyPeriodsFromRoster, formatDuration, ftlMargins, type FtlMargin, type FtlRegime, type FtlSettings,
} from "@cielo/core";
import { Card, Field, Meter, PageTitle, Toggle } from "@/components/app/ui";
import { useAirports } from "@/lib/airports";
import { useFlights, useFormatDate, usePilot, useTable } from "@/lib/hooks";
import { localStore } from "@/lib/db";
import { updatePilot } from "@/lib/repo";

export default function FtlPage() {
  const t = useTranslations("app.ftl");
  const flights = useFlights();
  const roster = useTable("roster_events");
  const pilot = usePilot();
  const airports = useAirports();
  const fd = useFormatDate();
  const [settings, setSettings] = useState<FtlSettings>(DEFAULT_FTL_SETTINGS);
  const [includeRoster, setIncludeRoster] = useState(true);

  // report/release times and the chosen zone live on the pilot (synced with the phone); what this browser
  // saved before that is only a fallback
  useEffect(() => {
    localStore.getMeta("ftlSettings").then((s) => {
      const local: Partial<FtlSettings> = s ? JSON.parse(s) : {};
      setSettings((cur) => ({
        ...DEFAULT_FTL_SETTINGS,
        ...cur,
        ...local,
        ...(pilot?.ftlReportMin != null ? { reportBeforeMin: pilot.ftlReportMin } : {}),
        ...(pilot?.ftlReleaseMin != null ? { releaseAfterMin: pilot.ftlReleaseMin } : {}),
        ...(pilot?.ftlTimezone ? { homeTimezone: pilot.ftlTimezone } : {}),
      }));
    });
  }, [pilot?.ftlReportMin, pilot?.ftlReleaseMin, pilot?.ftlTimezone]);
  useEffect(() => {
    if (pilot?.homeBaseIcao && !settings.homeBaseIcao) {
      const tz = airports?.get(pilot.homeBaseIcao)?.timezone;
      setSettings((s) => ({ ...s, homeBaseIcao: pilot.homeBaseIcao, homeTimezone: tz ?? s.homeTimezone }));
    }
  }, [pilot, airports, settings.homeBaseIcao]);
  const update = (s: FtlSettings, tzChosen = false) => {
    setSettings(s);
    localStore.setMeta("ftlSettings", JSON.stringify(s));
    void updatePilot({
      ftlReportMin: s.reportBeforeMin,
      ftlReleaseMin: s.releaseAfterMin,
      // a zone typed by the pilot is kept; one that follows the home base stays automatic
      ...(tzChosen ? { ftlTimezone: s.homeTimezone || undefined } : {}),
    });
  };

  const toggleSplit = (id: string) => {
    const list = settings.confirmedSplits ?? [];
    update({ ...settings, confirmedSplits: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
  };

  // the scheme is a pilot setting (synced with the phone); the rest of the settings stay on this device
  const regime: FtlRegime = pilot?.ftlRegime ?? "oro";
  const eff = useMemo(() => ({ ...settings, regime }), [settings, regime]);
  const report = useMemo(() => {
    if (!flights) return null;
    const now = new Date().toISOString();
    const past = buildDutyPeriods(flights, eff);
    const future = includeRoster ? dutyPeriodsFromRoster((roster ?? []).filter((e) => e.startUtc > now && !e.flightId), eff) : [];
    return analyseFtl([...past, ...future], now, eff);
  }, [flights, roster, eff, includeRoster]);

  if (!report) return <p className="text-muted">…</p>;
  const f = (m: number) => formatDuration(m);
  const now = new Date().toISOString();
  const { rows: margins, nearest } = ftlMargins(report.cumulative, regime, now);
  const lvlOf = (m: FtlMargin) => (m.level === "ok" ? "ok" : m.level === "warning" ? "caution" : "warning");
  const tone = (m: FtlMargin) => (m.level === "ok" ? "" : m.level === "warning" ? "text-caution" : "text-warning");
  const marginText = (m: FtlMargin) => t(m.left < 0 ? "over" : "left", { m: f(Math.abs(m.left)) });
  const recent = report.duties.slice(-25).reverse();
  return (
    <>
      <PageTitle title={t("title")} subtitle={t("subtitle")} />
      <p className="mb-5 flex gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted"><Info size={16} className="mt-0.5 shrink-0 text-accent" /> {t("disclaimer")}</p>

      <p className="mb-3 text-sm">
        <span className="font-semibold">{t("applied", { regime: t(`regimes.${regime}`) })}</span>
        {settings.homeBaseIcao ? <span className="text-muted"> · {t("base", { base: settings.homeBaseIcao })} · {settings.homeTimezone}</span> : null}
      </p>
      {report.missingBase && regime !== "none" ? (
        <p className="mb-5 flex gap-2 rounded-lg border border-caution/40 bg-caution/10 px-4 py-3 text-sm"><AlertOctagon size={16} className="mt-0.5 shrink-0 text-caution" /> {t("noBase")}</p>
      ) : null}

      <div data-coach="ftl.margin" className="mb-3">
        {nearest ? (
          <div className="card flex flex-wrap items-end justify-between gap-x-6 gap-y-1 p-5">
            <div>
              <p className="label-caps">{t("nearest")} · {t(nearest.key)}</p>
              <p className={`num mt-1.5 text-3xl font-semibold ${nearest.level === "ok" ? "text-success" : tone(nearest)}`}><Roll>{marginText(nearest)}</Roll></p>
            </div>
            <p className="num text-sm text-muted">{t("used", { a: f(nearest.actual), l: f(nearest.limit) })}</p>
          </div>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {margins.map((m) => (
          <div key={m.key} className="card p-4">
            <p className="label-caps">{t(m.key)}</p>
            <p className={`num mt-1.5 text-2xl font-semibold ${tone(m)}`}><Roll>{marginText(m)}</Roll></p>
            <div className="mt-3"><Meter value={m.actual} max={m.limit} level={lvlOf(m)} /></div>
            <p className="num mt-2 text-xs text-muted">{t("used", { a: f(m.actual), l: f(m.limit) })}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <Card title={`${t("violations")} · ${report.violations.length}`} pad={false}>
            {report.violations.length === 0 ? (
              <p className="px-5 py-4 text-sm text-success">{t("noViolation")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {report.violations.slice(0, 30).map((v, i) => (
                  <li key={i} className="flex gap-3 px-5 py-3 text-sm">
                    <AlertOctagon size={16} className={`mt-0.5 shrink-0 ${v.severity === "warning" ? "text-caution" : "text-warning"}`} />
                    <div>
                      <p className="font-medium">{t(`codes.${v.code}`, { actual: f(v.actualMin), limit: f(v.limitMin) })}</p>
                      <p className="num text-xs text-muted">{fd(v.atUtc, { dateStyle: "medium", timeStyle: "short" })} UTC{v.atUtc > now ? " · roster" : ""}{v.basis ? ` · ${t(`basis.${v.basis}`)}` : ""}{v.code === "fdpExceeded" && report.duties.find((d) => d.duty.id === v.dutyId)?.withinIfSplit ? ` · ${t("withinIfSplit")}` : v.severity === "warning" && v.code === "fdpExceeded" ? ` · ${t("withinExtension")}` : ""}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={t("duties")} pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left">
                  <tr className="[&>th]:label-caps [&>th]:px-3 [&>th]:py-2.5">
                    <th>{t("report")}</th><th>{t("sectors")}</th><th className="!text-right">{t("fdp")}</th><th className="!text-right">{t("maxFdp")}</th><th className="!text-right">{t("rest")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recent.map((a) => {
                    const over = a.fdpMin > a.maxFdpMin;
                    const restShort = a.restBeforeMin !== undefined && a.minRestBeforeMin !== undefined && a.restBeforeMin < a.minRestBeforeMin;
                    return (
                      <tr key={a.duty.id} className={`num [&>td]:px-3 [&>td]:py-2 ${a.duty.reportUtc > now ? "text-muted" : ""}`}>
                        <td className="whitespace-nowrap">{fd(a.duty.reportUtc, { day: "2-digit", month: "short" })} {a.duty.reportUtc.slice(11, 16)} <span className="text-muted">{a.duty.startIcao}→{a.duty.endIcao}</span></td>
                        <td>{a.duty.sectors}</td>
                        <td className={`text-right font-semibold ${over ? "text-warning" : ""}`}>{f(a.fdpMin)}</td>
                        <td className="text-right text-muted">
                          {Number.isFinite(a.maxFdpMin) ? f(a.maxFdpMin) : "—"}
                          {a.split && a.splitStatus === "confirmed" ? (
                            <span
                              className="ml-1.5 inline-block rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300"
                              title={`${t("splitDetail", { b: f(a.split.breakMin), m: f(a.split.extensionMin) })}${a.split.accommodationRequired ? ` · ${t("splitHotel", { m: f(a.split.extensionWithoutAccommodationMin) })}` : ""}`}
                            >
                              {t("splitBadge", { m: f(a.split.extensionMin) })}{a.split.accommodationRequired ? " 🛏" : ""}
                            </span>
                          ) : a.split ? (
                            <span className="ml-1.5 inline-block rounded-full border border-border px-1.5 py-0.5 text-[11px] font-semibold text-muted" title={t("splitPossibleDetail", { b: f(a.split.breakMin), m: f(a.split.extensionMin) })}>
                              {t("splitPossible")}
                            </span>
                          ) : null}
                          {a.split && settings.splitDuty && !a.duty.breakMarked ? (
                            <button type="button" className="ml-1.5 text-[11px] font-semibold text-accent underline" onClick={() => toggleSplit(a.duty.id)}>
                              {a.splitStatus === "confirmed" ? t("splitUnconfirm") : t("splitConfirm")}
                            </button>
                          ) : null}
                          <span className={`ml-1.5 inline-block rounded px-1 text-[10px] font-semibold ${a.basis === "confirmed" ? "text-success" : a.basis === "estimated" ? "text-muted" : "text-caution"}`} title={a.assumptions.map((x) => t(`assumption.${x}`)).join(" · ")}>
                            {t(`basis.${a.basis}`)}
                          </span>
                        </td>
                        <td className={`text-right ${restShort ? "font-semibold text-warning" : "text-muted"}`}>{a.restBeforeMin !== undefined ? `${f(a.restBeforeMin)} (${t("minRest")} ${f(a.minRestBeforeMin ?? 0)})` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
        <Card title={t("settings")} className="self-start">
          <div className="space-y-4">
            <Field label={t("regime")} hint={t(`regimeHint.${regime}`)}>
              <select className="input" value={regime} onChange={(e) => void updatePilot({ ftlRegime: e.target.value as FtlRegime })}>
                {(["oro", "subq", "none"] as FtlRegime[]).map((r) => <option key={r} value={r}>{t(`regimes.${r}`)}</option>)}
              </select>
            </Field>
            <Field label={t("reportBefore")}><input type="number" min={0} max={180} className="input num" value={settings.reportBeforeMin} onChange={(e) => update({ ...settings, reportBeforeMin: +e.target.value || 0 })} /></Field>
            <Field label={t("releaseAfter")}><input type="number" min={0} max={120} className="input num" value={settings.releaseAfterMin} onChange={(e) => update({ ...settings, releaseAfterMin: +e.target.value || 0 })} /></Field>
            <AirportInput
              label={t("homeBase")}
              value={settings.homeBaseIcao ?? ""}
              onChange={(icao) => {
                const tz = airports?.get(icao)?.timezone;
                update({ ...settings, homeBaseIcao: icao || undefined, homeTimezone: tz ?? settings.homeTimezone });
                // a new base brings its own zone: back to automatic
                if (tz && pilot?.ftlTimezone) void updatePilot({ ftlTimezone: undefined });
              }}
            />
            <Field label={t("timezone")}><input className="input num" value={settings.homeTimezone} onChange={(e) => update({ ...settings, homeTimezone: e.target.value }, true)} /></Field>
            <Toggle checked={includeRoster} onChange={setIncludeRoster} label={t("includeRoster")} />
            <div>
              <Toggle checked={!!settings.splitDuty} onChange={(v) => update({ ...settings, splitDuty: v })} label={t("splitScheme")} />
              <p className="mt-1 text-xs text-muted">{t("splitSchemeHint")}</p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
