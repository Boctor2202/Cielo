"use client";

import { Roll } from "@/components/ui/Roll";
import { Suspense, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { countryName, distanceNm, groupTotals, normalizeRegistration, sumFlights, typeHours, intlTag } from "@cielo/core";
import { Fleet, TopAirports, type FleetItem } from "@/components/app/StatsLists";
import { TypeHours } from "@/components/app/TypeHours";
import { Card, Modal, PageTitle, Readout, Segmented } from "@/components/app/ui";
import { HoursBars, SplitBar } from "@/components/app/Charts";
import { useAirports } from "@/lib/airports";
import { useDuration, useFlights, usePilot, useTable } from "@/lib/hooks";
import { Retrospective } from "@/components/app/Retrospective";
import { Achievements } from "@/components/app/Achievements";
import { CrewStats } from "@/components/app/CrewStats";
import { Flag, LayoverNights } from "@/components/app/LayoverNights";
import { useRouter } from "@/i18n/navigation";
import { Earth } from "lucide-react";

/** Equatorial circumference of the Earth, in nautical miles. */
const EARTH_NM = 21_639;

/** The page reads its tab from the address (?tab=), which Next.js asks to wrap in a Suspense boundary. */
export default function StatsPage() {
  return (
    <Suspense fallback={<p className="text-muted">…</p>}>
      <Stats />
    </Suspense>
  );
}

function Stats() {
  const t = useTranslations("app.stats");
  const tfn = useTranslations("app.functions");
  const tl = useTranslations("app.logbook");
  const locale = useLocale();
  const flights = useFlights();
  const opening = useTable("opening_balances");
  const airports = useAirports();
  const pilot = usePilot();
  const airportOf = useCallback((icao: string) => airports?.get(icao), [airports]);
  const countryOf = useCallback((icao: string) => airports?.get(icao)?.country, [airports]);
  const d = useDuration();
  // the figures first; the crew and the badges have their own tabs ("?tab=crew", "?tab=badges" open on them)
  const asked = useSearchParams().get("tab");
  const [tab, setTab] = useState<"figures" | "crew" | "badges">(asked === "badges" || asked === "crew" ? asked : "figures");
  const [year, setYear] = useState("");
  const [open, setOpen] = useState<"airports" | "countries" | null>(null);
  const router = useRouter();
  const years = useMemo(() => [...new Set((flights ?? []).map((f) => f.date.slice(0, 4)))].sort().reverse(), [flights]);
  const list = useMemo(() => (flights ?? []).filter((f) => !year || f.date.startsWith(year)), [flights, year]);

  const s = useMemo(() => {
    const tot = sumFlights(list);
    const real = list.filter((f) => !f.isFstd);
    let nm = 0;
    let longest = { nm: 0, label: "—", id: "" };
    const byCountry = new Map<string, { airports: Set<string>; flights: number }>();
    const countries = new Set<string>();
    const visited = new Set<string>();
    for (const f of real) {
      const a = airports?.get(f.depIcao);
      const b = airports?.get(f.arrIcao);
      visited.add(f.depIcao).add(f.arrIcao);
      if (a) countries.add(a.country);
      if (b) countries.add(b.country);
      for (const ap of [a, b]) {
        if (!ap) continue;
        const e = byCountry.get(ap.country) ?? { airports: new Set<string>(), flights: 0 };
        e.airports.add(ap.icao);
        e.flights++;
        byCountry.set(ap.country, e);
      }
      if (a && b) {
        const dist = distanceNm(a, b);
        nm += dist;
        if (dist > longest.nm) longest = { nm: dist, label: `${f.depIcao} → ${f.arrIcao}`, id: f.id };
      }
    }
    return {
      tot,
      nm,
      longest,
      countries: countries.size,
      airports: visited.size,
      allAirports: groupTotals(real, "airport").sort((a, b) => b.flights - a.flights),
      countryList: [...byCountry.entries()].map(([code, e]) => ({ code, airports: [...e.airports].sort(), movements: e.flights })).sort((a, b) => b.movements - a.movements),
      // the paper totals belong to the whole career only: they have no year
      byType: typeHours(list, year ? [] : (opening ?? [])),
      byYear: groupTotals(list, "year").sort((a, b) => a.key.localeCompare(b.key)),
      byFunction: (["PIC", "PICUS", "SIC", "DUAL", "FI", "FE"] as const).map((k) => ({ key: k, minutes: list.filter((f) => f.function === k && !f.isFstd).reduce((x, f) => x + f.totalMin, 0) })).filter((x) => x.minutes > 0),
      topAirports: groupTotals(real, "airport").sort((a, b) => b.flights - a.flights).slice(0, 10),
      regs: (() => {
        // one tile per airframe: "FHOLK" and "F-HOLK" are the same aircraft; its latest type and model
        const m = new Map<string, FleetItem & { last: string }>();
        for (const f of real) {
          const reg = normalizeRegistration(f.registration);
          if (!reg) continue;
          const e = m.get(reg) ?? { reg, minutes: 0, flights: 0, last: "" };
          e.minutes += f.totalMin;
          e.flights++;
          if (f.date >= e.last) Object.assign(e, { last: f.date, type: f.aircraftTypeIcao || e.type, model: f.aircraftModel || e.model });
          m.set(reg, e);
        }
        return [...m.values()].sort((a, b) => b.minutes - a.minutes).slice(0, 8);
      })(),
    };
  }, [list, airports, opening, year]);
  const nf = new Intl.NumberFormat(intlTag(locale));

  return (
    <>
      <PageTitle
        title={t("title")}
        actions={
          tab === "badges" ? null : <select className="input !w-auto" value={year} onChange={(e) => setYear(e.target.value)} aria-label={tl("allYears")}>
            <option value="">{tl("allYears")}</option>
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
        }
      />
      <div className="mb-5">
        <Segmented value={tab} onChange={setTab} options={[{ value: "figures", label: t("tabFigures") }, { value: "crew", label: <span data-coach="stats.crew">{t("tabCrew")}</span> }, { value: "badges", label: t("tabBadges") }]} />
      </div>
      {tab === "crew" ? (
        flights && <CrewStats flights={list} all={flights} self={pilot?.fullName} />
      ) : tab === "badges" ? (
        flights && <Achievements flights={flights} opening={opening ?? []} airport={airportOf} pilot={pilot ? { fullName: pilot.fullName, rank: pilot.rank } : undefined} />
      ) : (
      <>
      <Retrospective row className="mb-4" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Readout
          label={t("distance")}
          value={`${nf.format(Math.round(s.nm))} NM`}
          level="info"
          onClick={() => router.push("/app/carte")}
          sub={
            s.nm > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Earth size={14} className="text-sky-500 dark:text-sky-300" aria-hidden />
                {t("earthLaps", { n: new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 1 }).format(s.nm / EARTH_NM) })}
              </span>
            ) : undefined
          }
        />
        <Readout label={t("airportsCount")} value={s.airports} level="neutral" onClick={() => setOpen("airports")} />
        <Readout label={t("countries")} value={s.countries} level="neutral" onClick={() => setOpen("countries")} />
        <Readout
          label={t("longest")}
          value={`${nf.format(Math.round(s.longest.nm))} NM`}
          sub={s.longest.label}
          level="neutral"
          onClick={s.longest.id ? () => router.push({ pathname: "/app/carnet/[id]", params: { id: s.longest.id } }) : undefined}
        />
      </div>
      <Modal open={open === "airports"} onClose={() => setOpen(null)} title={t("airportsCount")}>
        <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto text-sm">
          {s.allAirports.map((a) => (
            <li key={a.key} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">
                <b className="num">{a.key}</b> <span className="text-muted">{airports?.get(a.key)?.name ?? ""}</span>
              </span>
              <span className="num shrink-0 text-muted">{t("movements", { n: a.flights })}</span>
            </li>
          ))}
        </ul>
      </Modal>
      <Modal open={open === "countries"} onClose={() => setOpen(null)} title={t("countries")}>
        <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto text-sm">
          {s.countryList.map((c) => (
            <li key={c.code} className="flex items-center justify-between gap-3 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Flag code={c.code} />
                <b>{countryName(c.code, locale)}</b>
                <span className="num truncate text-xs text-muted">{c.airports.join(" · ")}</span>
              </span>
              <span className="num shrink-0 text-muted">{t("movements", { n: c.movements })}</span>
            </li>
          ))}
        </ul>
      </Modal>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div data-coach="stats.byType" className="min-w-0 lg:col-span-2">
          <Card title={t("byType")} pad={false}>
            <TypeHours rows={s.byType} format={(m) => d(m)} />
          </Card>
        </div>
        <Card title={t("conditions")}>
          <div className="space-y-6">
            <SplitBar a={{ label: t("day"), value: s.tot.totalMin - s.tot.nightMin }} b={{ label: t("night"), value: s.tot.nightMin }} format={(m) => d(m)} />
            <SplitBar a={{ label: t("vfr"), value: s.tot.totalMin - s.tot.ifrMin }} b={{ label: t("ifr"), value: s.tot.ifrMin }} format={(m) => d(m)} />
          </div>
        </Card>
        <Card title={t("byYear")}>
          <HoursBars data={s.byYear.map((x) => ({ label: x.key, minutes: x.minutes }))} format={(m) => d(m)} height={180} />
        </Card>
        <Card title={t("byFunction")} className="lg:col-span-2">
          <HoursBars horizontal data={s.byFunction.map((x) => ({ label: tfn(x.key).match(/\(([^)]+)\)/)?.[1] ?? x.key, minutes: x.minutes }))} format={(m) => d(m)} height={160} />
        </Card>
        <Card title={t("airports")} pad={false} className="lg:col-span-2">
          <TopAirports items={s.topAirports} airport={airportOf} locale={locale} />
        </Card>
        <Card title={t("registrations")} pad={false} className="lg:col-span-2">
          <Fleet items={s.regs} format={d} locale={locale} />
        </Card>
      </div>
      {flights && (
        <div className="mt-5">
          <LayoverNights flights={flights} homeBase={pilot?.homeBaseIcao} countryOf={countryOf} />
        </div>
      )}
      </>
      )}
    </>
  );
}