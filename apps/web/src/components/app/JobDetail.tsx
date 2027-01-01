"use client";

import { intlTag } from "@cielo/core";
import { aircraftNames, criterionName, criterionValue, hoursShare, initials, isConfidential, isHourCriterion, placeOf, salaryRange, type CriterionResult, type Fit, type JobT, type OfferRow, type Verdict, type Wording } from "@cielo/jobs";
import { Bookmark, Building2, Check, CircleHelp, ExternalLink, Minus, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";
import { useFormatDate } from "@/lib/hooks";

/** The employer's initials on a quiet tile (the feeds give no logo). */
export function Tile({ company, big }: { company: string; big?: boolean }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-b from-surface-2 to-surface font-semibold tracking-tight text-text/90 ring-1 ring-border/60 ${big ? "h-14 w-14 text-lg" : "h-11 w-11 text-[15px]"}`}>
      {isConfidential(company) ? <Building2 size={big ? 24 : 19} className="text-muted" /> : initials(company)}
    </span>
  );
}

const TONE: Record<Fit, string> = {
  ready: "bg-success/14 text-success",
  close: "bg-caution/14 text-caution",
  check: "bg-surface-2 text-text",
  silent: "bg-surface-2 text-muted",
  away: "bg-surface-2 text-muted",
  far: "bg-surface-2 text-muted",
};
const ICON: Record<Fit, typeof Check> = { ready: Check, close: Check, check: CircleHelp, silent: Minus, away: X, far: X };

export function FitPill({ fit, t }: { fit: Fit; t: JobT }) {
  const Icon = ICON[fit];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${TONE[fit]}`}>
      <Icon size={13} strokeWidth={2.6} aria-hidden /> {t(`fit.${fit}`)}
    </span>
  );
}

const ORDER: Verdict[] = ["unmet", "unknown", "met"];

/** An offer in full: the verdict, the facts, then the ad's criteria one by one against the logbook. */
export function JobDetail({ row, similar, onPick, w, beside, showMatch, saved, gone, onSave, onWork }: { row: OfferRow; similar: OfferRow[]; onPick: (r: OfferRow) => void; w: Wording; /** next to the list: the buttons come first, always in view */ beside: boolean; showMatch: boolean; saved: boolean; gone: boolean; onSave: () => void; onWork: () => void }) {
  const { job, match, fit } = row;
  const { t } = w;
  const locale = useLocale();
  const fd = useFormatDate();
  const r = job.requirements;
  const facts = [
    [t("f.position"), t(`pos.${job.position}`)],
    [t("aircraft"), aircraftNames(job.aircraft).join(", ")],
    [t("place"), placeOf(job, w)],
    [t("salary"), job.salary ? `${salaryRange(job.salary, intlTag(locale))}${t(`per.${job.salary.period}`)}` : t("salary.none")],
    [t("sector"), job.segment === "other" ? "" : t(`seg.${job.segment}`)],
    [t("posted"), job.postedAt ? fd(job.postedAt) : ""],
  ].filter(([, v]) => v);
  const notes = [r.typeRatingProvided && t("trProvided"), r.visaSponsored && t("visa"), job.kind === "pool" && t("pool")].filter((x): x is string => !!x);
  const unset = match.evaluation.criteria.some((c) => c.reason === "workRightsNotDeclared");

  const actions = (
    <div className="flex gap-2">
      <button type="button" className="btn btn-secondary !px-4" aria-pressed={saved} onClick={onSave}>
        <Bookmark size={16} aria-hidden className={saved ? "fill-current text-accent" : ""} /> {t(saved ? "saved" : "save")}
      </button>
      <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary flex-1">
        {t("apply")} <ExternalLink size={15} aria-hidden />
      </a>
    </div>
  );

  return (
    <article className="flex min-h-full flex-col">
      <div className="flex-1 space-y-6 p-5 sm:p-6">
        <header className="flex gap-4">
          <Tile company={job.company} big />
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">{isConfidential(job.company) ? t("confidential") : job.company}</p>
            <h2 className="mt-0.5 text-xl font-semibold leading-snug tracking-[-0.02em] [overflow-wrap:anywhere]">{job.title}</h2>
            {showMatch && match.onType ? <p className="mt-1.5 text-[13px] font-semibold text-success">{t("onType")}</p> : null}
          </div>
        </header>
        {beside ? actions : null}

        {gone ? <p className="rounded-xl bg-caution/12 px-4 py-3 text-sm font-medium text-caution">{t("saved.gone")}</p> : null}

        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
          {facts.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className={`mt-0.5 text-sm font-semibold [overflow-wrap:anywhere] ${v === t("salary.none") ? "!font-normal text-muted" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
        {notes.length ? (
          <ul className="flex flex-wrap gap-2">
            {notes.map((n) => <li key={n} className="rounded-md bg-accent/12 px-2.5 py-1 text-[13px] font-semibold text-accent">{n}</li>)}
          </ul>
        ) : null}

        <section className="rounded-2xl bg-bg/55 p-4 sm:p-5">
          {showMatch ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FitPill fit={fit} t={t} />
              <span className="tabular-nums text-[13px] text-muted">{t("score", { n: match.score })}</span>
            </div>
          ) : (
            <h3 className="text-[15px] font-semibold">{t("crit.title")}</h3>
          )}
          {showMatch ? <p className="mt-2.5 text-sm leading-relaxed">{t(`say.${fit}`)}</p> : null}
          {match.evaluation.criteria.length ? (
            <ul className="mt-4 divide-y divide-border/60">
              {[...match.evaluation.criteria].sort((a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict)).map((c, i) => <Criterion key={`${job.id}-${c.code}-${i}`} c={c} w={w} showMatch={showMatch} />)}
            </ul>
          ) : !showMatch ? <p className="mt-2 text-sm text-muted">{t("crit.none")}</p> : null}
          {showMatch && unset ? <button type="button" className="mt-3 cursor-pointer text-[13px] font-semibold text-accent" onClick={onWork}>{t("work.title")}</button> : null}
          {showMatch ? <p className="mt-3 text-xs text-muted">{t("score.note")}</p> : null}
        </section>

        {similar.length ? (
          <section>
            <h3 className="text-[15px] font-semibold">{t("similar.title")}</h3>
            <ul className="mt-2 divide-y divide-border/60">
              {similar.map((s) => (
                <li key={s.job.id}>
                  <button type="button" onClick={() => onPick(s)} className="flex w-full cursor-pointer items-baseline justify-between gap-3 py-2.5 text-left text-sm hover:text-accent">
                    <span className="min-w-0 font-medium">{s.job.title}</span>
                    <span className="shrink-0 text-[13px] text-muted">{placeOf(s.job, w)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-xs text-muted">
          {t("checked", { date: fd(job.fetchedAt) })}
          {/* Adzuna's API terms: offers it provides are credited, with a link to Adzuna */}
          {job.source === "adzuna" ? <> · <a href="https://www.adzuna.com" target="_blank" rel="noopener" className="underline">Jobs by Adzuna</a></> : null}
        </p>
      </div>

      {beside ? null : <footer className="sticky bottom-0 border-t border-border/60 bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{actions}</footer>}
    </article>
  );
}

const MARK: Record<Verdict, { Icon: typeof Check; cls: string }> = {
  met: { Icon: Check, cls: "bg-success/14 text-success" },
  unmet: { Icon: X, cls: "bg-caution/14 text-caution" },
  unknown: { Icon: CircleHelp, cls: "bg-surface-2 text-muted" },
};

function Criterion({ c, w, showMatch }: { c: CriterionResult; w: Wording; showMatch: boolean }) {
  const { t } = w;
  const [open, setOpen] = useState(false);
  const { Icon, cls } = MARK[c.verdict];
  const share = hoursShare(c);
  const have = criterionValue(c, "have", w);
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      {showMatch ? (
        <span className={`mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full ${cls}`} role="img" aria-label={t(`crit.${c.verdict}`)}>
          <Icon size={14} strokeWidth={2.6} aria-hidden />
        </span>
      ) : null}
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span>{criterionName(c, w)}{!c.mandatory ? <span className="text-muted"> ({t("preferred")})</span> : null}</span>
          <span className="tabular-nums font-semibold">{criterionValue(c, "required", w)}</span>
        </p>
        {showMatch && share !== null ? (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className={`h-full rounded-full ${c.verdict === "unmet" ? "bg-caution" : c.verdict === "met" ? "bg-success" : "bg-muted"}`} style={{ width: `${Math.max(2, share * 100)}%` }} />
          </div>
        ) : null}
        {showMatch && have && (isHourCriterion(c) || c.verdict !== "met") ? (
          <p className="tabular-nums mt-1.5 flex flex-wrap justify-between gap-x-3 text-[13px] text-muted">
            <span>{t("you", { value: have })}</span>
            {isHourCriterion(c) && c.verdict === "unmet" ? <span className="font-semibold text-caution">{t("short", { value: `${w.nf(Number(c.required) - Number(c.have ?? 0))} h` })}</span> : null}
          </p>
        ) : null}
        {showMatch && c.reason ? <p className="mt-1 text-[13px] text-muted">{t(`why.${c.reason}`)}</p> : null}
        {c.evidence ? (
          <>
            <button type="button" aria-expanded={open} className="mt-1 cursor-pointer text-[13px] font-medium text-accent" onClick={() => setOpen(!open)}>{t(open ? "excerpt.hide" : "excerpt")}</button>
            {open ? <blockquote className="mt-1.5 border-l-2 border-border pl-3 text-[13px] leading-relaxed text-muted">{c.evidence}</blockquote> : null}
          </>
        ) : null}
      </div>
    </li>
  );
}
