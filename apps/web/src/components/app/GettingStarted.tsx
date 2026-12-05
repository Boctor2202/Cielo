"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronRight, X } from "lucide-react";
import { gettingStarted, type StartStep } from "@cielo/core";
import { Link } from "@/i18n/navigation";
import { useFlights, usePilot, useTable } from "@/lib/hooks";

const HREF: Record<Exclude<StartStep, "roger">, string> = {
  profile: "/app/profil",
  licences: "/app/documents",
  import: "/app/carnet/import",
  roster: "/app/roster",
  signature: "/app/profil",
  tour: "/app/statistiques",
};

const flag = (k: string) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
const setFlag = (k: string) => {
  try {
    localStorage.setItem(k, "1");
  } catch {
    /* not kept */
  }
  window.dispatchEvent(new Event("gd-start"));
};

/**
 * « Getting started » on the Overview: the steps that give a new pilot the whole of Geardown (profile, licences,
 * flights, roster link, signature, Roger, a tour of the app), each ticked by itself once done. It goes away when
 * every step is done, or when the pilot hides it (on this browser).
 */
export function GettingStarted({ className = "" }: { className?: string }) {
  const t = useTranslations("app.start");
  const pilot = usePilot();
  const flights = useFlights();
  const balances = useTable("opening_balances");
  const licences = useTable("licenses");
  const rosters = useTable("rosters");
  const [, redraw] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const again = () => redraw((n) => n + 1);
    window.addEventListener("gd-start", again);
    return () => window.removeEventListener("gd-start", again);
  }, []);

  const steps = useMemo(
    () =>
      gettingStarted({
        pilot,
        flights: (flights ?? []).filter((f) => f.source !== "roster").length,
        balances: (balances ?? []).filter((b) => !b.deletedAt).length,
        licences: (licences ?? []).filter((l) => !l.deletedAt).length,
        rosterLink: (rosters ?? []).some((r) => r.source === "ical_url" && !r.deletedAt),
        askedRoger: ready && flag("gd-start-roger"),
        toured: ready && flag("gd-start-tour"),
      }),
    // the two flags live in this browser: read again when a step marks itself done
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pilot, flights, balances, licences, rosters, ready, flag("gd-start-roger"), flag("gd-start-tour")],
  );

  if (!ready || !pilot || !flights || flag("gd-start-hidden")) return null;
  // an account without Roger (Basic plan, Roger switched off) cannot do that step
  let noRoger = false;
  try {
    noRoger = sessionStorage.getItem("gd-roger") === "0";
  } catch {
    /* the step stays */
  }
  const shown = steps.filter((s) => s.id !== "roger" || s.done || !noRoger);
  const done = shown.filter((s) => s.done).length;
  if (done === shown.length) return null;

  return (
    <section className={`rounded-2xl border border-accent/30 bg-accent/5 p-4 ${className}`} aria-labelledby="start-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="start-title" className="font-display text-lg font-semibold">{t("title")}</h2>
          <p className="text-sm text-muted">{t("intro")}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => setFlag("gd-start-hidden")} aria-label={t("hide")} title={t("hide")}>
          <X size={16} />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(done / shown.length) * 100}%` }} />
        </div>
        <span className="num text-xs text-muted">{t("progress", { done, total: shown.length })}</span>
      </div>
      <ol className="mt-3 divide-y divide-border">
        {shown.map((s) => {
          const body = (
            <>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${s.done ? "border-accent bg-accent text-[var(--accent-contrast)]" : "border-border"}`}>
                {s.done ? <Check size={14} strokeWidth={3} /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold ${s.done ? "text-muted line-through" : ""}`}>{t(`s.${s.id}.title`)}</span>
                {!s.done && <span className="block text-xs text-muted">{t(`s.${s.id}.hint`)}</span>}
              </span>
              {!s.done && (
                <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-accent">
                  {t(`s.${s.id}.go`)} <ChevronRight size={15} />
                </span>
              )}
            </>
          );
          return (
            <li key={s.id}>
              {s.id === "roger" ? (
                <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => window.dispatchEvent(new Event("open-roger"))} disabled={s.done}>
                  {body}
                </button>
              ) : (
                <Link href={(s.id === "signature" ? { pathname: HREF[s.id], hash: "signature" } : HREF[s.id]) as never} className="flex items-center gap-3 py-2.5" onClick={() => s.id === "tour" && setFlag("gd-start-tour")}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
