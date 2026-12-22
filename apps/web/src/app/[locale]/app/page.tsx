"use client";
import type { Locale } from "@/lib/seo";

import { OpeningPrompt } from "@/components/app/OpeningPrompt";
import { GettingStarted } from "@/components/app/GettingStarted";
import { Retrospective } from "@/components/app/Retrospective";
import { AlertTriangle, ArrowRight, NotebookPen, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  addDays, analyseFtl, DEFAULT_FTL_SETTINGS, auditLogbook, buildDutyPeriods, computeRecency, cumulativeLevel, dashboardPeriods, FTL_LIMITS, licenseStatus,
  pilotFirstName,
} from "@cielo/core";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge, Card, Empty, Meter, PageTitle, Readout, type Level } from "@/components/app/ui";
import { HoursBars } from "@/components/app/Charts";
import { useAirports } from "@/lib/airports";
import { useDuration, useFlights, useFormatDate, usePilot, useTable, useToday } from "@/lib/hooks";
import { loadDemo } from "@/lib/demo";
import { useCloud } from "@/lib/cloud";
import { GlassCockpit } from "@/components/app/GlassCockpit";
import { OverviewWidgets } from "@/components/app/OverviewWidgets";
import { useAccess } from "@/lib/access";

export default function Dashboard() {
  const t = useTranslations("app.dashboard");
  const cloud = useCloud();
  const tl = useTranslations("app.documents");
  const tf = useTranslations("app.ftl");
  const tn = useTranslations("app.nav");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const flights = useFlights();
  const balances = useTable("opening_balances");
  const licenses = useTable("licenses");
  const pilot = usePilot();
  const airports = useAirports();
  const today = useToday();
  const d = useDuration();
  const fd = useFormatDate();
  const [busy, setBusy] = useState(false);
  const access = useAccess();

  const data = useMemo(() => {
    if (!flights || !balances) return null;
    const periods = dashboardPeriods(flights, balances, today);
    const recency = computeRecency(flights, today);
    const months: { label: string; minutes: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - i, 1));
      const key = dt.toISOString().slice(0, 7);
      months.push({
        label: new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(dt).replace(".", ""),
        minutes: flights.filter((f) => f.date.startsWith(key)).reduce((s, f) => s + f.totalMin, 0),
      });
    }
    const ftlSet = { ...DEFAULT_FTL_SETTINGS, regime: pilot?.ftlRegime ?? "oro" };
    const ftl = analyseFtl(buildDutyPeriods(flights, ftlSet), new Date().toISOString(), ftlSet);
    const issues = airports ? auditLogbook(flights, { today, airports: (c) => airports.get(c) }).filter((i) => i.severity === "error").length : 0;
    return { periods, recency, months, ftl, issues };
  }, [flights, balances, today, locale, airports, pilot?.ftlRegime]);

  const expiries = useMemo(
    () =>
      (licenses ?? [])
        .map((l) => ({ l, s: licenseStatus(l, today) }))
        .filter((x) => x.s.state !== "no_expiry")
        .sort((a, b) => (a.s.daysLeft ?? 0) - (b.s.daysLeft ?? 0))
        .slice(0, 5),
    [licenses, today],
  );

  if (!flights || !data) return <p className="text-muted">…</p>;

  const name = pilotFirstName(pilot) ?? "";
  const { periods: p, recency } = data;

  if (flights.length === 0 && (balances?.length ?? 0) === 0) {
    return (
      <>
        <PageTitle title={name ? t("hello", { name }) : t("empty")} subtitle={t("today", { date: fd(today, { dateStyle: "full" }) })} />
        <GettingStarted className="mb-4" />
        <OpeningPrompt flights={flights} balances={balances ?? []} className="mb-4" />
        <Card>
          <Empty
            icon={<NotebookPen size={40} />}
            text={t("empty")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/app/carnet/nouveau" className="btn btn-primary">
                  <Plus size={18} /> {t("emptyCta")}
                </Link>
                {/* only before an account: demo data loaded while signed in would sync into the real logbook */}
                {!cloud.session && <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!airports || busy}
                  onClick={async () => {
                    setBusy(true);
                    await loadDemo(airports!, locale);
                    setBusy(false);
                    router.refresh();
                  }}
                >
                  {t("loadDemo")}
                </button>}
              </div>
            }
          />
        </Card>
      </>
    );
  }


  return (
    <>
    <Retrospective className="mb-4" />
    <GettingStarted className="mb-4" />
    <OpeningPrompt flights={flights} balances={balances} className="mb-4" />
    <OverviewWidgets
      pilot={pilot}
      flights={flights}
      licenses={licenses ?? []}
      today={today}
      periods={p}
      recency={recency}
      ftl={data.ftl}
      canMax={access.has("jobs")}
      cockpit={
        <GlassCockpit
          flights={flights}
          opening={balances ?? []}
          licenses={licenses ?? []}
          pilot={pilot}
          today={today}
          auditIssues={data.issues}
          auditHref={`/${locale}/app/${locale === "fr" ? "carnet" : "logbook"}/audit`}
        />
      }
    />
    </>
  );
}

function RecencyRow({ label, ok, text, warn }: { label: string; ok: boolean; text: string; warn?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="mt-0.5 text-sm text-muted">{text}</p>
      </div>
      <Badge level={!ok ? "warning" : warn ? "caution" : "ok"}>{ok ? "OK" : "—"}</Badge>
    </div>
  );
}
