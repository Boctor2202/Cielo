"use client";

import { countryName, intlTag } from "@cielo/core";
import {
  aircraftNames, ageDays, buildProfile, decisiveLine, detectAircraft, groupSimilar, isConfidential, jobText, matchJob, NO_FILTERS, passes, placeOf, readSaved,
  REGIONS, salaryRange, SECTIONS, sortRows, toggleSaved, toRows, type JobFilters, type JobSort, type JobT, type Job, type OfferRow, type Position, type RegionId, type SavedJobs, type Section, type Wording,
} from "@cielo/jobs";
import { Bookmark, Briefcase, ChevronDown, Lock, Search, SlidersHorizontal, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { Card, Empty, Modal, PageTitle } from "@/components/app/ui";
import { FitPill, JobDetail, Tile } from "@/components/app/JobDetail";
import { DEMO_META, localStore } from "@/lib/db";
import { useFlights, useFormatDate, usePilot, useTable, useTypes } from "@/lib/hooks";

/** operators not shown to the demo pilot */
const DEMO_HIDDEN = /aston\s*jet/i;
const PAGE = 15;
const KEYS = { work: "cielo-work-regions", regions: "cielo-jobs-regions", saved: "gd-jobs-saved" } as const;

interface Feed {
  updatedAt: string;
  jobs: Job[];
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const regionsIn = (k: string): RegionId[] | null => {
  try {
    const v: unknown = JSON.parse(read(k) ?? "null");
    return Array.isArray(v) ? v.filter((x): x is RegionId => REGIONS.includes(x)) : null;
  } catch {
    return null;
  }
};

/** the offer opens beside the list on a wide screen, over it on a narrow one */
const WIDE = "(min-width: 1100px)";
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

export default function JobsPage() {
  const title = useTranslations("app.jobs");
  const locale = useLocale();
  const fd = useFormatDate();
  const t: JobT = useCallback((k, v) => jobText(k, locale, v), [locale]);
  const w: Wording = useMemo(() => {
    const nf = new Intl.NumberFormat(intlTag(locale));
    return { t, nf: (n) => nf.format(n), country: (c) => countryName(c, locale) };
  }, [t, locale]);
  const wide = useWide();

  const flights = useFlights();
  const opening = useTable("opening_balances");
  const licenses = useTable("licenses");
  const types = useTypes();
  const pilot = usePilot();
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState(false);
  const [sort, setSort] = useState<JobSort>("match");
  const [filters, setFilters] = useState<JobFilters>(NO_FILTERS);
  const [savedOnly, setSavedOnly] = useState(false);
  // kept on this device: where the pilot may work (it weighs on the verdict), the regions shown, the saved offers
  const [workRegions, setWorkRegions] = useState<RegionId[] | null>(null);
  const [saved, setSaved] = useState<SavedJobs>({});
  const [sheet, setSheet] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [folded, setFolded] = useState<Partial<Record<Section, boolean>>>({ away: true });
  const [shown, setShown] = useState<Partial<Record<Section | "all", number>>>({});

  useEffect(() => {
    setWorkRegions(regionsIn(KEYS.work));
    setSaved(readSaved(read(KEYS.saved)));
    setFilters((f) => ({ ...f, regions: regionsIn(KEYS.regions) ?? [] }));
  }, []);
  useEffect(() => {
    Promise.all([fetch("/api/jobs").then((r) => (r.ok ? r.json() : Promise.reject())), localStore.getMeta(DEMO_META)])
      // the demo pilot's matches leave out the operators of the people behind Geardown
      .then(([f, demo]: [Feed, string | undefined]) => setFeed(demo === "1" ? { ...f, jobs: f.jobs.filter((j) => !DEMO_HIDDEN.test(j.company)) } : f))
      .catch(() => setError(true));
  }, []);

  const change = (f: Partial<JobFilters>) => {
    if (f.regions) write(KEYS.regions, f.regions);
    setFilters((old) => ({ ...old, ...f }));
    setShown({});
  };
  const saveWork = (r: RegionId[]) => (setWorkRegions(r), write(KEYS.work, r));
  const toggle = (job: Job) =>
    setSaved((s) => {
      const next = toggleSaved(s, job);
      write(KEYS.saved, next);
      return next;
    });

  // the subscriber's experience, computed here from the local logbook (never sent anywhere)
  const profile = useMemo(() => {
    if (!flights || !opening || !licenses || !types) return null;
    const engine = new Map(types.map((x) => [x.icao, x.engineType]));
    return buildProfile(flights, opening, licenses, (i) => engine.get(i), (code) => detectAircraft(code), { framework: pilot?.regulatoryFramework, workRegions: workRegions ?? undefined });
  }, [flights, opening, licenses, types, pilot?.regulatoryFramework, workRegions]);
  const hasLogbook = !!profile && profile.totalMin > 0;
  const by: JobSort = !hasLogbook && sort === "match" ? "recent" : sort;

  const live = useMemo(() => new Set((feed?.jobs ?? []).map((j) => j.id)), [feed]);
  const all = useMemo(() => {
    if (!feed || !profile) return [];
    const jobs = savedOnly ? Object.values(saved) : feed.jobs;
    return toRows(jobs.map((job) => ({ job, match: matchJob(job, profile) })));
  }, [feed, profile, savedOnly, saved]);
  const pass = useCallback((r: OfferRow, except?: keyof JobFilters) => passes(r, filters, r.job.country ? w.country(r.job.country) : "", except), [filters, w]);
  const hits = useMemo(() => all.filter((r) => pass(r)), [all, pass]);
  const rows = useMemo(() => groupSimilar(sortRows(hits, by)), [hits, by]);
  const count = (except: keyof JobFilters, test: (r: OfferRow) => boolean) => all.filter((r) => pass(r, except) && test(r)).length;

  const positions = useMemo(() => [...new Set(all.map((r) => r.job.position))] as Position[], [all]);
  // in sections when sorted for the pilot; one list otherwise
  const groups = useMemo(
    () => (by === "match" && !savedOnly ? SECTIONS.map((s) => ({ key: s, rows: rows.filter((r) => r.section === s) })).filter((g) => g.rows.length) : [{ key: "all" as const, rows }]),
    [by, rows, savedOnly],
  );
  const isOpen = (k: Section | "all") => k === "all" || groups.length === 1 || !folded[k];

  const flat = useMemo(() => rows.flatMap((r) => [r, ...r.similar]), [rows]);
  const chosen = flat.find((r) => r.job.id === openId) ?? null;
  const head = chosen ? rows.find((r) => r === chosen || r.similar.includes(chosen)) : undefined;
  // beside the list, there is always an offer: the first one until the pilot picks another
  const current = chosen ?? (wide ? (groups.find((g) => isOpen(g.key)) ?? groups[0])?.rows[0] ?? null : null);
  const panel = useRef<HTMLDivElement>(null);
  const pick = (r: OfferRow) => {
    setOpenId(r.job.id);
    panel.current?.scrollTo({ top: 0 });
  };

  const active = filters.positions.length + filters.regions.length + (filters.onType ? 1 : 0) + (filters.salary ? 1 : 0);
  const clear = () => change({ ...NO_FILTERS, query: filters.query });
  const savedN = Object.keys(saved).length;
  const detail = current ? (
    <JobDetail
      row={current}
      similar={head && head !== current ? [head, ...head.similar].filter((r) => r !== current) : current.similar}
      onPick={pick}
      w={w}
      beside={wide}
      showMatch={hasLogbook}
      saved={!!saved[current.job.id]}
      gone={savedOnly && !live.has(current.job.id)}
      onSave={() => toggle(current.job)}
      onWork={() => setSheet(true)}
    />
  ) : null;

  return (
    <>
      <PageTitle title={title("title")} subtitle={title("subtitle")} />

      {/* search, filters, order */}
      <div className="mb-3 flex flex-wrap items-center gap-2" data-coach="jobs.search">
        <label className="relative min-w-0 flex-1 basis-full sm:basis-64">
          <span className="sr-only">{t("search")}</span>
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input !h-11 !pl-10 !pr-10 [&::-webkit-search-cancel-button]:hidden" placeholder={t("search")} value={filters.query} onChange={(e) => change({ query: e.target.value })} />
          {filters.query ? (
            <button type="button" className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted hover:text-text" onClick={() => change({ query: "" })} aria-label={t("search.clear")}>
              <X size={16} />
            </button>
          ) : null}
        </label>
        <button type="button" className="btn btn-secondary !h-11 flex-1 sm:flex-none" onClick={() => setSheet(true)}>
          <SlidersHorizontal size={16} aria-hidden /> {t("filters")}
          {active ? <span className="tabular-nums grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-contrast">{active}</span> : null}
        </button>
        <label className="relative flex-1 sm:flex-none">
          <span className="sr-only">{t("sort")}</span>
          <select className="input !h-11 !w-full cursor-pointer !pr-10 font-semibold sm:!w-auto" value={by} onChange={(e) => (setSort(e.target.value as JobSort), setShown({}))}>
            {(["match", "recent", "salary", "experience"] as JobSort[]).filter((s) => hasLogbook || s !== "match").map((s) => (
              <option key={s} value={s}>{t(`sort.${s}`)}</option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        </label>
      </div>

      {/* quick views, then the filters in use, each removable */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Pick on={!savedOnly && !filters.onType && !filters.salary} onClick={() => (setSavedOnly(false), change({ onType: false, salary: false }))}>{t("f.all")}</Pick>
        {hasLogbook ? <Pick on={filters.onType} n={count("onType", (r) => r.match.onType)} onClick={() => change({ onType: !filters.onType })}>{t("f.onType")}</Pick> : null}
        <Pick on={filters.salary} n={count("salary", (r) => !!r.job.salary)} onClick={() => change({ salary: !filters.salary })}>{t("f.salary")}</Pick>
        <Pick on={savedOnly} n={savedN} onClick={() => (setSavedOnly(!savedOnly), setOpenId(null))}>
          <Bookmark size={13} aria-hidden className={savedOnly ? "fill-current" : ""} /> {t("f.saved")}
        </Pick>
        {[...filters.positions.map((p) => ({ k: p, name: t(`pos.${p}`), off: () => change({ positions: filters.positions.filter((x) => x !== p) }) })), ...filters.regions.map((r) => ({ k: r, name: t(`region.${r}`), off: () => change({ regions: filters.regions.filter((x) => x !== r) }) }))].map((f) => (
          <button key={f.k} type="button" onClick={f.off} aria-label={t("filters.remove", { name: f.name })} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-accent/12 pl-3 pr-2 text-[13px] font-semibold text-accent hover:bg-accent/20">
            {f.name} <X size={14} aria-hidden />
          </button>
        ))}
      </div>

      {!hasLogbook && profile ? <p className="mb-5 rounded-xl bg-accent/10 px-4 py-3 text-sm">{t("noLogbook")}</p> : null}

      {error ? (
        <Card><Empty icon={<Briefcase size={36} />} text={t("error")} /></Card>
      ) : !feed || !profile ? (
        <ul className="space-y-2" aria-busy="true" aria-label={t("loading")}>
          {[0, 1, 2, 3, 4].map((i) => <li key={i} className="card h-[104px] animate-pulse motion-reduce:animate-none" />)}
        </ul>
      ) : !rows.length ? (
        <Card>
          <Empty
            icon={savedOnly && !savedN ? <Bookmark size={36} /> : <Briefcase size={36} />}
            text={savedOnly && !savedN ? t("saved.empty") : t("empty")}
            action={active || filters.query ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => change(NO_FILTERS)}>{t("filters.reset")}</button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="min-w-0 space-y-6">
            {groups.map((g) => {
              const open = isOpen(g.key);
              const max = shown[g.key] ?? PAGE;
              const n = g.rows.reduce((s, r) => s + 1 + r.similar.length, 0);
              return (
                <section key={g.key}>
                  <header className="mb-2 flex items-baseline justify-between gap-3 px-1">
                    <h2 className="text-[15px] font-semibold">
                      {g.key === "all" ? t("count", { n }) : t(`section.${g.key}`)}
                      {g.key !== "all" ? <span className="tabular-nums ml-2 text-[13px] font-medium text-muted">{n}</span> : null}
                    </h2>
                    {g.key === "gap" || g.key === "away" ? (
                      groups.length > 1 ? (
                        <button type="button" aria-expanded={open} className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-semibold text-accent" onClick={() => setFolded((f) => ({ ...f, [g.key]: open }))}>
                          {t(open ? "section.hide" : "section.show")} <ChevronDown size={15} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
                        </button>
                      ) : null
                    ) : null}
                  </header>
                  {open ? (
                    <>
                      <ul className="space-y-2">
                        {g.rows.slice(0, max).map((r) => (
                          <Offer key={r.job.id} row={r} w={w} showMatch={hasLogbook} on={wide && (r === current || r.similar.includes(current!))} saved={!!saved[r.job.id]} gone={savedOnly && !live.has(r.job.id)} onOpen={() => pick(r)} onSave={() => toggle(r.job)} />
                        ))}
                      </ul>
                      {g.rows.length > max ? (
                        <button type="button" className="btn btn-secondary mt-3 w-full" onClick={() => setShown((s) => ({ ...s, [g.key]: max + PAGE }))}>{t("more")}</button>
                      ) : null}
                    </>
                  ) : null}
                </section>
              );
            })}
          </div>
          {wide ? (
            <div ref={panel} className="card sticky top-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto" aria-live="polite">
              {detail}
            </div>
          ) : null}
        </div>
      )}

      {!wide ? (
        <Modal open={!!chosen} onClose={() => setOpenId(null)} title={chosen ? t(`pos.${chosen.job.position}`) : ""}>
          <div className="-m-5">{detail}</div>
        </Modal>
      ) : null}

      <Modal open={sheet} onClose={() => setSheet(false)} title={t("filters")}>
        <div className="space-y-6">
          <Choices title={t("f.position")} options={positions.map((p) => ({ id: p, label: t(`pos.${p}`), n: count("positions", (r) => r.job.position === p) }))} value={filters.positions} onChange={(v) => change({ positions: v })} />
          <Choices title={t("f.region")} options={REGIONS.map((r) => ({ id: r, label: t(`region.${r}`), n: count("regions", (x) => x.job.region === r) })).filter((o) => o.n || filters.regions.includes(o.id))} value={filters.regions} onChange={(v) => change({ regions: v })} />
          <div className="rounded-xl bg-surface p-4">
            <Choices title={t("work.title")} options={REGIONS.filter((r) => r !== "OTHER").map((r) => ({ id: r, label: t(`region.${r}`) }))} value={profile?.workRegions ?? []} onChange={saveWork} />
            <p className="mt-3 text-[13px] leading-relaxed text-muted">{t("work.help")}</p>
            <p className="mt-1 text-[13px] text-muted">{t("work.licences", { value: profile?.authorities.join(", ") || t("work.unset") })}</p>
          </div>
        </div>
        <footer className="sticky -bottom-5 -mx-5 -mb-5 mt-6 flex gap-2 border-t border-border bg-bg px-5 py-4">
          <button type="button" className="btn btn-secondary" disabled={!active} onClick={clear}>{t("filters.reset")}</button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => setSheet(false)}>{t("filters.apply", { n: hits.length })}</button>
        </footer>
      </Modal>

      {feed ? (
        <footer className="mt-8 space-y-1.5 text-xs leading-relaxed text-muted">
          <p className="flex items-start gap-1.5"><Lock size={13} className="mt-0.5 shrink-0" aria-hidden /> {t("privacy")}</p>
          <p>
            {t("updated", { date: fd(feed.updatedAt, { dateStyle: "medium", timeStyle: "short" }) })}. {t("sourceNote")}
            {/* Adzuna's API terms: its offers are credited, with a link */}
            {feed.jobs.some((j) => j.source === "adzuna") ? <> <a href="https://www.adzuna.com" target="_blank" rel="noopener" className="underline">Jobs by Adzuna</a></> : null}
          </p>
        </footer>
      ) : null}
    </>
  );
}

function Pick({ on, n, onClick, children }: { on: boolean; n?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${on ? "border-accent bg-accent/12 text-accent" : "border-border text-muted hover:border-accent/50 hover:text-text"}`}
    >
      {children}
      {n !== undefined ? <span className="tabular-nums font-medium opacity-70">{n}</span> : null}
    </button>
  );
}

function Choices<T extends string>({ title, options, value, onChange }: { title: string; options: { id: T; label: string; n?: number }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div role="group" aria-label={title}>
      <p className="mb-2.5 text-[15px] font-semibold">{title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Pick key={o.id} on={value.includes(o.id)} n={o.n} onClick={() => onChange(value.includes(o.id) ? value.filter((x) => x !== o.id) : [...value, o.id])}>{o.label}</Pick>
        ))}
      </div>
    </div>
  );
}

/** One offer in the list: the post, who, where, on what, and the one thing to know about it. */
function Offer({ row, w, showMatch, on, saved, gone, onOpen, onSave }: { row: OfferRow; w: Wording; showMatch: boolean; on: boolean; saved: boolean; gone: boolean; onOpen: () => void; onSave: () => void }) {
  const { job, match } = row;
  const locale = useLocale();
  const fd = useFormatDate();
  const days = ageDays(job);
  const age = days === null ? null : days <= 1 ? w.t(days ? "age.1" : "age.0") : days <= 30 ? w.t("age.n", { n: days }) : fd(job.postedAt!);
  const line = showMatch ? decisiveLine(row, w) : null;
  const salary = job.salary ? `${salaryRange(job.salary, intlTag(locale))}${w.t(`per.${job.salary.period}`)}` : "";
  return (
    <li className={`card group relative flex gap-3.5 p-4 transition-shadow ${on ? "!shadow-[inset_0_0_0_1.5px_var(--accent)]" : "hover:!shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_45%,transparent)]"}`}>
      <Tile company={job.company} />
      <div className="min-w-0 flex-1">
        <h3 className="pr-9 text-[15px] font-semibold leading-snug">
          {/* the whole card opens the offer */}
          <button type="button" onClick={onOpen} aria-current={on || undefined} className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent">
            {job.title}
          </button>
        </h3>
        <p className="mt-0.5 text-[13px] text-muted">
          <span className="font-medium text-text/85">{isConfidential(job.company) ? w.t("confidential") : job.company}</span>
          {placeOf(job, w) ? ` · ${placeOf(job, w)}` : ""}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-1.5 empty:hidden">
          {showMatch ? <FitPill fit={row.fit} t={w.t} /> : null}
          {job.aircraft.length ? (
            <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${showMatch && match.onType ? "bg-success/12 text-success" : "bg-surface-2 text-text"}`}>
              {aircraftNames(job.aircraft).slice(0, 3).join(" · ")}
              {showMatch && match.onType ? <span className="sr-only"> ({w.t("onType")})</span> : null}
            </span>
          ) : null}
          {salary ? <span className="tabular-nums rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold">{salary}</span> : null}
        </p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-xs text-muted empty:hidden">
          {gone ? <span className="font-medium text-caution">{w.t("saved.gone")}</span> : line ? <span className="font-medium text-text/85">{line}</span> : null}
          {age ? <span className={days !== null && days <= 3 ? "font-medium text-accent" : ""}>{age}</span> : null}
          {row.similar.length ? <span>{w.t("similar", { n: row.similar.length })}</span> : null}
        </p>
      </div>
      <button type="button" aria-pressed={saved} aria-label={w.t(saved ? "saved" : "save")} onClick={onSave} className={`absolute right-2 top-2 z-10 grid h-10 w-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-surface-2 ${saved ? "text-accent" : "text-muted"}`}>
        <Bookmark size={18} className={saved ? "fill-current" : ""} aria-hidden />
      </button>
    </li>
  );
}
