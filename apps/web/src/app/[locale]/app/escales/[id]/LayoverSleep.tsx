"use client";

import { Moon } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { clockMinute, layoverPlanFor, layoverSleepPlans, minuteLabel, type Layover } from "@cielo/core";
import { useAirports } from "@/lib/airports";
import { useTable } from "@/lib/hooks";
import { useFtlSettings } from "@/lib/ftlSettings";
import { useAccess } from "@/lib/access";
import { Link } from "@/i18n/navigation";

/** The sleep advice of an upcoming layover, in one band (Max). */
export function LayoverSleep({ layover }: { layover: Layover }) {
  const t = useTranslations("app.sleep");
  const locale = useLocale();
  const access = useAccess();
  const roster = useTable("roster_events");
  const settings = useFtlSettings();
  const airports = useAirports();
  const [now] = useState(() => new Date().toISOString());
  const plan = useMemo(() => {
    if (!roster || !access.has("roster")) return undefined;
    const plans = layoverSleepPlans(roster, now, { settings, timezoneOf: (icao: string) => airports?.get(icao)?.timezone });
    return layoverPlanFor(plans, layover.airportIcao, layover.arrivalUtc);
  }, [roster, access, now, settings, airports, layover.airportIcao, layover.arrivalUtc]);
  const main = plan?.sleeps[0];
  if (!plan || !main) return null;
  const lt = (iso: string) => minuteLabel(clockMinute(iso, plan.localOffsetMin));
  const day = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: plan.zone }).format(new Date(main.fromUtc));
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-5 py-4 text-[#eef2ff] shadow-md" style={{ background: "linear-gradient(135deg,#0d1b3a 0%,#18295a 55%,#2a2f6b 100%)" }}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8b5cf6]/30 text-[#c4b5fd]">
        <Moon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#c4b5fd]">{t("sleepWindow", { day })}</p>
        <p className="text-2xl font-bold tabular-nums">
          {lt(main.fromUtc)} <span className="font-normal text-[#c4b5fd]">→</span> {lt(main.toUtc)}
        </p>
        <p className="text-xs text-[#aab6d8]">
          {t("wakeBy", { time: lt(plan.wakeByUtc) })}
          {plan.nap ? ` · ${t("napTitle", { from: lt(plan.nap.fromUtc), to: lt(plan.nap.toUtc) })}` : ""}
        </p>
      </div>
      <Link href="/app/sommeil" className="ml-auto rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10">
        {t("prebriefLink")} →
      </Link>
    </section>
  );
}
