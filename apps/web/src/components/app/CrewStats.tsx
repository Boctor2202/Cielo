"use client";

import { Check, GitMerge, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { crewStats, mergeCrew, mergeSuggestions, personKey, type CrewStat, type Flight } from "@cielo/core";
import { Link } from "@/i18n/navigation";
import { useAccess } from "@/lib/access";
import { useDuration, useFormatDate } from "@/lib/hooks";
import { mergePeople } from "@/lib/repo";
import { FUNCTION_TONE } from "./FlightCard";
import { Card, Empty, Modal, Readout, Segmented, useToast } from "./ui";

const DISMISSED = "gd:crew-not-same";
type Sort = "flights" | "minutes" | "last";

/** The people the pilot flew with: flights and hours together, who was flying, and two names of one person merged. */
export function CrewStats({ flights, all, self }: { flights: Flight[]; all: Flight[]; self?: string }) {
  const t = useTranslations("app.crewStats");
  const d = useDuration();
  const fd = useFormatDate();
  const access = useAccess();
  const { toast, toastNode } = useToast();
  const people = useMemo(() => crewStats(flights, self), [flights, self]);
  // the names are brought together in the whole logbook, whatever the year shown
  const everyone = useMemo(() => crewStats(all, self), [all, self]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("flights");
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [merging, setMerging] = useState<string[] | null>(null);
  const [notSame, setNotSame] = useState<string[]>([]);
  useEffect(() => {
    try {
      setNotSame(JSON.parse(localStorage.getItem(DISMISSED) ?? "[]") as string[]);
    } catch {}
  }, []);
  const dismiss = (id: string) => {
    const next = [...notSame, id];
    setNotSame(next);
    try {
      localStorage.setItem(DISMISSED, JSON.stringify(next));
    } catch {}
  };
  const suggestions = useMemo(() => (access.canWrite ? mergeSuggestions(everyone, notSame) : []), [everyone, notSame, access.canWrite]);
  const shown = useMemo(() => {
    const k = personKey(q).split(" ").filter(Boolean);
    const list = people.filter((p) => k.every((w) => p.key.includes(w)));
    if (sort === "minutes") list.sort((a, b) => b.minutes + b.simMin - (a.minutes + a.simMin));
    if (sort === "last") list.sort((a, b) => b.last.localeCompare(a.last));
    return list;
  }, [people, q, sort]);
  const named = useMemo(() => new Set(people.flatMap((p) => p.list.map((f) => f.id))).size, [people]);
  const person = open ? people.find((p) => p.key === open) : undefined;
  const count = (p: CrewStat) => [p.flights || !p.sims ? t("flights", { n: p.flights }) : "", p.sims ? t("sims", { n: p.sims }) : ""].filter(Boolean).join(" · ");

  if (!everyone.length) return <Card><Empty icon={<UsersRound size={36} />} text={t("empty")} /></Card>;
  const stop = () => (setPicking(false), setPicked([]));
  return (
    <div className="space-y-5">
      {toastNode}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Readout label={t("people")} value={people.length} level="info" />
        <Readout label={t("named")} value={named} level="neutral" />
        {people[0] && <div className="col-span-2 grid lg:col-span-1"><Readout label={t("top")} value={<span className="block truncate">{people[0].name}</span>} sub={count(people[0])} level="neutral" onClick={() => setOpen(people[0]!.key)} /></div>}
      </div>

      {suggestions.length > 0 && !picking && (
        <Card title={t("sameTitle")}>
          <p className="mb-3 text-sm text-muted">{t("sameHint")}</p>
          <ul className="divide-y divide-border">
            {suggestions.slice(0, 5).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <span className="min-w-0 text-sm">
                  <b>{s.from.name}</b> <span className="text-muted">({s.from.flights + s.from.sims})</span> → <b>{s.into.name}</b> <span className="text-muted">({s.into.flights + s.into.sims})</span>
                </span>
                <span className="flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => dismiss(s.id)}>{t("notSame")}</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setMerging([s.into.key, s.from.key])}><GitMerge size={15} /> {t("merge")}</button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input className="input !w-auto min-w-0 flex-1 basis-56" type="search" placeholder={t("search")} aria-label={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <Segmented<Sort> value={sort} onChange={setSort} options={[{ value: "flights", label: t("byFlights") }, { value: "minutes", label: t("byHours") }, { value: "last", label: t("byLast") }]} />
        {access.canWrite && everyone.length > 1 && !picking && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPicking(true)}><GitMerge size={15} /> {t("mergeNames")}</button>
        )}
      </div>
      {picking && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-bg px-4 py-3 shadow-lg">
          <span className="text-sm font-medium">{t("pick")}</span>
          <span className="flex gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={stop}>{t("cancel")}</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={picked.length < 2} onClick={() => setMerging(picked)}>{t("merge")}{picked.length > 1 ? ` (${picked.length})` : ""}</button>
          </span>
        </div>
      )}

      <Card pad={false}>
        {shown.length === 0 && <p className="p-5 text-sm text-muted">{t("noMatch")}</p>}
        <ul className="divide-y divide-border">
          {shown.slice(0, limit).map((p) => {
            const on = picked.includes(p.key);
            return (
              <li key={p.key}>
                <button
                  type="button"
                  aria-pressed={picking ? on : undefined}
                  onClick={() => (picking ? setPicked(on ? picked.filter((k) => k !== p.key) : [...picked, p.key]) : setOpen(p.key))}
                  className={`crew-row flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/[0.05] sm:px-5 ${on ? "bg-accent/[0.08]" : ""}`}
                >
                  {picking ? (
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${on ? "border-accent bg-accent text-[var(--accent-contrast)]" : "border-border"}`} aria-hidden>{on && <Check size={13} strokeWidth={3} />}</span>
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/15 text-sm font-bold text-accent" aria-hidden>{initials(p.name)}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2"><b className="truncate">{p.name}</b> <Seats p={p} crew={t("crew")} student={t("student")} /></span>
                    <span className="block truncate text-xs text-muted">{count(p)} · {t("last", { date: fd(p.last) })}</span>
                  </span>
                  <span className="num shrink-0 text-lg font-bold text-accent">{d(p.minutes + p.simMin)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {shown.length > limit && <div className="border-t border-border p-3 text-center"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setLimit(limit + 100)}>+ {Math.min(100, shown.length - limit)}</button></div>}
      </Card>

      <Modal open={!!person} onClose={() => setOpen(null)} title={person?.name ?? ""}>
        {person && <Person p={person} canMerge={access.canWrite} onMerge={() => (setOpen(null), setMerging([person.key]))} />}
      </Modal>
      <MergeModal
        key={merging?.join("|") ?? "-"}
        people={everyone.filter((p) => merging?.includes(p.key))}
        all={all}
        open={!!merging}
        onClose={() => setMerging(null)}
        onDone={(n, name) => (toast(t("done", { n, name })), setMerging(null), stop())}
      />
    </div>
  );
}

const initials = (name: string) => name.split(/[\s-]+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).filter((_, i, a) => i === 0 || i === a.length - 1).join("");

/** In which seat they flew with the pilot. */
function Seats({ p, crew, student }: { p: CrewStat; crew: string; student: string }) {
  const tag = "num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold";
  return (
    <>
      {p.asPic > 0 && <span className={`${tag} ${FUNCTION_TONE.PIC}`}>PIC</span>}
      {p.asSic > 0 && <span className={`${tag} ${FUNCTION_TONE.SIC}`}>SIC</span>}
      {p.asStudent > 0 && <span className={`${tag} ${FUNCTION_TONE.DUAL}`}>{student}</span>}
      {p.asOther > 0 && !p.asPic && !p.asSic && !p.asStudent && <span className={`${tag} bg-surface-2 text-muted`}>{crew}</span>}
    </>
  );
}

function Person({ p, canMerge, onMerge }: { p: CrewStat; canMerge: boolean; onMerge: () => void }) {
  const t = useTranslations("app.crewStats");
  const d = useDuration();
  const fd = useFormatDate();
  const [limit, setLimit] = useState(30);
  const others = p.names.filter((n) => n !== p.name);
  const facts = [
    [t("byFlights"), String(p.flights)],
    [t("hoursTogether"), d(p.minutes)],
    ...(p.sims ? [[t("sims", { n: p.sims }), d(p.simMin)]] : []),
    [t("firstFlight"), fd(p.first)],
    [t("lastFlight"), fd(p.last)],
    ...(p.asStudent ? [...(p.asPic ? [["PIC", String(p.asPic)]] : []), ...(p.asSic ? [["SIC", String(p.asSic)]] : []), [t("student"), String(p.asStudent)]] : []),
    ...(p.myPf + p.theirPf ? [[t("youPf"), String(p.myPf)], [t("theyPf"), String(p.theirPf)]] : []),
  ] as [string, string][];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-surface px-3 py-2">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="num font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {others.length > 0 && <p className="mt-3 text-xs text-muted">{t("written", { names: others.join(", ") })}</p>}
      {canMerge && <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={onMerge}><GitMerge size={15} /> {t("mergeRename")}</button>}
      <h3 className="mb-1 mt-5 font-semibold">{t("open")}</h3>
      <ul className="divide-y divide-border text-sm">
        {p.list.slice(0, limit).map((f) => (
          <li key={f.id}>
            <Link href={{ pathname: "/app/carnet/[id]", params: { id: f.id } }} className="flex items-center justify-between gap-3 py-2 hover:text-accent">
              <span className="min-w-0 truncate"><b className="num">{f.isFstd ? `FSTD ${f.fstdType ?? ""}` : `${f.depIcao} → ${f.arrIcao}`}</b> <span className="text-muted">{fd(f.date)} · {[f.registration, f.aircraftTypeIcao].filter(Boolean).join(" ")}</span></span>
              <span className="num shrink-0 font-semibold">{d(f.isFstd ? f.fstdMin : f.totalMin)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {p.list.length > limit && <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setLimit(limit + 100)}>+ {Math.min(100, p.list.length - limit)}</button>}
    </>
  );
}

function MergeModal({ people, all, open, onClose, onDone }: { people: CrewStat[]; all: Flight[]; open: boolean; onClose: () => void; onDone: (n: number, name: string) => void }) {
  const t = useTranslations("app.crewStats");
  // the most complete name first
  const names = [...new Set(people.flatMap((p) => p.names))].sort((a, b) => b.length - a.length);
  const [name, setName] = useState(names[0] ?? "");
  const [busy, setBusy] = useState(false);
  const keys = people.map((p) => p.key);
  const plan = open ? mergeCrew(all, keys, name) : null;
  const n = new Set(people.flatMap((p) => p.list.map((f) => f.id))).size;
  return (
    <Modal open={open} onClose={onClose} title={people.length > 1 ? t("mergeNames") : t("mergeRename")}>
      <ul className="mb-4 flex flex-wrap gap-2">
        {names.slice(0, 12).map((x) => (
          <li key={x}><button type="button" aria-pressed={x === name} onClick={() => setName(x)} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${x === name ? "border-accent bg-accent/15 text-accent" : "border-border text-muted hover:text-text"}`}>{x}</button></li>
        ))}
      </ul>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-muted">{t("keep")}</span>
        <input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="mt-3 text-sm text-muted">{t("effect", { n })}</p>
      {!!plan?.signed && <p className="mt-2 text-sm text-muted">{t("signed", { n: plan.signed })}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t("cancel")}</button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !personKey(name) || !plan?.changed.length}
          onClick={async () => {
            setBusy(true);
            try {
              await mergePeople(keys, name);
              onDone(n, name.trim());
            } finally {
              setBusy(false);
            }
          }}
        >
          <GitMerge size={16} /> {t("merge")}
        </button>
      </div>
    </Modal>
  );
}
