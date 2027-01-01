import { countryName, intlTag } from "@cielo/core";
import {
  aircraftNames, ageDays, buildProfile, decisiveLine, detectAircraft, groupSimilar, isConfidential, jobText, matchJob, NO_FILTERS, passes, placeOf, readSaved,
  REGIONS, salaryRange, SECTIONS, sortRows, toggleSaved, toRows, type Job, type JobFilters, type JobSort, type JobT, type OfferRow, type Position, type RegionId, type SavedJobs, type Section, type Wording,
} from "@cielo/jobs";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Requires } from "../../src/components/Access";
import { FitTag, JobSheet, Tag, Tile } from "../../src/components/JobSheet";
import { Button, Card, Chip, Row, Screen, Txt, tap } from "../../src/components/ui";
import { api } from "../../src/api";
import { Coach } from "../../src/coach";
import { formatDate } from "../../src/i18n";
import { setLetterJob } from "../../src/letterJob";
import { useApp } from "../../src/state";
import { font, glass, space, useTheme } from "../../src/theme";

const PAGE = 12;
const KEYS = { work: "gd-work-regions", saved: "gd-jobs-saved" } as const;
const read = (k: string) => {
  try {
    return Storage.getItemSync(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    Storage.setItemSync(k, JSON.stringify(v));
  } catch {}
};
const readRegions = (): RegionId[] | undefined => {
  try {
    const v: unknown = JSON.parse(read(KEYS.work) ?? "null");
    return Array.isArray(v) ? v.filter((x): x is RegionId => REGIONS.includes(x)) : undefined;
  } catch {
    return undefined;
  }
};

export default function JobsScreen() {
  return (
    <Requires feature="jobs">
      <Jobs />
    </Requires>
  );
}

function Jobs() {
  const { locale, flights, balances, licenses, aircraftTypes, pilot } = useApp();
  const c = useTheme();
  const t: JobT = useCallback((k, v) => jobText(k, locale, v), [locale]);
  const w: Wording = useMemo(() => {
    const nf = new Intl.NumberFormat(intlTag(locale));
    return { t, nf: (n) => nf.format(n), country: (x) => countryName(x, locale) };
  }, [t, locale]);

  const [feed, setFeed] = useState<{ updatedAt?: string; jobs: Job[] } | null | undefined>(undefined);
  const [sort, setSort] = useState<JobSort>("match");
  const [filters, setFilters] = useState<JobFilters>(NO_FILTERS);
  const [savedOnly, setSavedOnly] = useState(false);
  // kept on this phone: where the pilot may work (it weighs on the verdict) and the saved offers
  const [workRegions, setWorkRegions] = useState(readRegions);
  const [saved, setSaved] = useState<SavedJobs>(() => readSaved(read(KEYS.saved)));
  const [sheet, setSheet] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [folded, setFolded] = useState<Partial<Record<Section, boolean>>>({ away: true });
  const [shown, setShown] = useState<Partial<Record<Section | "all", number>>>({});

  const load = useCallback(() => {
    setFeed(undefined);
    api<{ jobs: Job[] }>("/api/jobs").then(setFeed).catch(() => setFeed(null));
  }, []);
  useEffect(load, [load]);

  // the match is computed here, from the logbook on the phone: nothing is sent
  const profile = useMemo(() => {
    const engine = new Map(aircraftTypes.map((x) => [x.icao, x.engineType]));
    return buildProfile(flights, balances, licenses, (i) => engine.get(i), (code) => detectAircraft(code), { framework: pilot.regulatoryFramework, workRegions });
  }, [flights, balances, licenses, aircraftTypes, pilot.regulatoryFramework, workRegions]);
  const hasLogbook = profile.totalMin > 0;
  const by: JobSort = !hasLogbook && sort === "match" ? "recent" : sort;

  const change = (f: Partial<JobFilters>) => (setFilters((old) => ({ ...old, ...f })), setShown({}));
  const toggle = (job: Job) => {
    const next = toggleSaved(saved, job);
    setSaved(next);
    write(KEYS.saved, next);
  };

  const live = useMemo(() => new Set((feed?.jobs ?? []).map((j) => j.id)), [feed]);
  const all = useMemo(() => toRows((savedOnly ? Object.values(saved) : feed?.jobs ?? []).map((job) => ({ job, match: matchJob(job, profile) }))), [feed, profile, savedOnly, saved]);
  const pass = useCallback((r: OfferRow, except?: keyof JobFilters) => passes(r, filters, r.job.country ? w.country(r.job.country) : "", except), [filters, w]);
  const hits = useMemo(() => all.filter((r) => pass(r)), [all, pass]);
  const rows = useMemo(() => groupSimilar(sortRows(hits, by)), [hits, by]);
  const count = (except: keyof JobFilters, test: (r: OfferRow) => boolean) => all.filter((r) => pass(r, except) && test(r)).length;
  const positions = useMemo(() => [...new Set(all.map((r) => r.job.position))] as Position[], [all]);
  // in sections when sorted for the pilot; one list otherwise
  const groups: { key: Section | "all"; rows: OfferRow[] }[] =
    by === "match" && !savedOnly ? SECTIONS.map((s) => ({ key: s, rows: rows.filter((r) => r.section === s) })).filter((g) => g.rows.length) : [{ key: "all", rows }];

  const chosen = rows.flatMap((r) => [r, ...r.similar]).find((r) => r.job.id === openId) ?? null;
  const head = chosen ? rows.find((r) => r === chosen || r.similar.includes(chosen)) : undefined;
  const active = filters.positions.length + filters.regions.length + (sort !== "match" && hasLogbook ? 1 : 0);
  const savedN = Object.keys(saved).length;

  return (
    <Screen>
      <View style={{ gap: space.md }}>
        <Coach id="jobs.search">
          <Row gap={8}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, height: 46, borderRadius: 14, paddingHorizontal: 12, backgroundColor: glass(c).input }}>
              <Ionicons name="search" size={18} color={c.muted} />
              <TextInput
                value={filters.query}
                onChangeText={(query) => change({ query })}
                placeholder={t("search")}
                placeholderTextColor={c.muted}
                accessibilityLabel={t("search")}
                autoCorrect={false}
                returnKeyType="search"
                style={{ flex: 1, color: c.text, fontSize: 16, paddingVertical: 0 }}
              />
              {filters.query ? (
                <Pressable onPress={() => change({ query: "" })} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("search.clear")}>
                  <Ionicons name="close-circle" size={18} color={c.muted} />
                </Pressable>
              ) : null}
            </View>
            <Pressable onPress={() => (tap(), setSheet(true))} accessibilityRole="button" accessibilityLabel={`${t("filters")}${active ? ` (${active})` : ""}`} style={{ width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: active ? c.accent : glass(c).input }}>
              <Ionicons name="options-outline" size={21} color={active ? c.onAccent : c.text} />
            </Pressable>
          </Row>
        </Coach>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg }} keyboardShouldPersistTaps="handled">
          <Chip label={t("f.all")} selected={!savedOnly && !filters.onType && !filters.salary} onPress={() => (setSavedOnly(false), change({ onType: false, salary: false }))} />
          {hasLogbook ? <Chip label={`${t("f.onType")} ${count("onType", (r) => r.match.onType)}`} selected={filters.onType} onPress={() => change({ onType: !filters.onType })} /> : null}
          <Chip label={`${t("f.saved")} ${savedN}`} selected={savedOnly} onPress={() => setSavedOnly(!savedOnly)} />
          <Chip label={`${t("f.salary")} ${count("salary", (r) => !!r.job.salary)}`} selected={filters.salary} onPress={() => change({ salary: !filters.salary })} />
          {filters.positions.map((p) => <Chip key={p} selected label={`${t(`pos.${p}`)}  ✕`} onPress={() => change({ positions: filters.positions.filter((x) => x !== p) })} />)}
          {filters.regions.map((r) => <Chip key={r} selected label={`${t(`region.${r}`)}  ✕`} onPress={() => change({ regions: filters.regions.filter((x) => x !== r) })} />)}
        </ScrollView>
      </View>

      {!hasLogbook ? <Txt variant="muted">{t("noLogbook")}</Txt> : null}
      {feed === undefined ? <ActivityIndicator color={c.accent} accessibilityLabel={t("loading")} /> : null}
      {feed === null ? <Txt color={c.caution}>{t("error")}</Txt> : null}
      {feed && !rows.length ? (
        <Card style={{ alignItems: "center", paddingVertical: 34, gap: 12 }}>
          <Ionicons name={savedOnly && !savedN ? "bookmark-outline" : "briefcase-outline"} size={32} color={c.muted} />
          <Txt variant="muted" style={{ textAlign: "center" }}>{t(savedOnly && !savedN ? "saved.empty" : "empty")}</Txt>
          {active || filters.query || filters.onType || filters.salary ? <Button small kind="secondary" title={t("filters.reset")} onPress={() => change(NO_FILTERS)} /> : null}
        </Card>
      ) : null}

      {feed && rows.length
        ? groups.map((g) => {
            const open = g.key === "all" || groups.length === 1 || !folded[g.key];
            const max = shown[g.key] ?? PAGE;
            const n = g.rows.reduce((s, r) => s + 1 + r.similar.length, 0);
            const folds = (g.key === "gap" || g.key === "away") && groups.length > 1;
            return (
              <View key={g.key} style={{ gap: 10 }}>
                <Pressable disabled={!folds} accessibilityRole={folds ? "button" : "header"} accessibilityState={folds ? { expanded: open } : undefined} onPress={() => (tap(), setFolded((f) => ({ ...f, [g.key]: open })))} style={{ minHeight: folds ? 44 : undefined, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
                  <Txt variant="h2" style={{ flex: 1 }}>{g.key === "all" ? t("count", { n }) : t(`section.${g.key}`)}{g.key !== "all" ? <Txt variant="small">{`  ${n}`}</Txt> : null}</Txt>
                  {folds ? <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={c.accent} /> : null}
                </Pressable>
                {open ? g.rows.slice(0, max).map((r) => <Offer key={r.job.id} row={r} w={w} showMatch={hasLogbook} saved={!!saved[r.job.id]} gone={savedOnly && !live.has(r.job.id)} onOpen={() => setOpenId(r.job.id)} onSave={() => toggle(r.job)} />) : null}
                {open && g.rows.length > max ? <Button kind="secondary" title={t("more")} onPress={() => setShown((s) => ({ ...s, [g.key]: max + PAGE }))} /> : null}
              </View>
            );
          })
        : null}

      {feed ? (
        <View style={{ gap: 6 }}>
          <Txt variant="small">{t("privacy")}</Txt>
          <Txt variant="small">{t("sourceNote")}</Txt>
          {/* Adzuna's API terms: its offers are credited, with a link */}
          {feed.jobs.some((j) => j.source === "adzuna") ? (
            <Pressable hitSlop={8} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync("https://www.adzuna.com")}>
              <Txt variant="small" style={{ textDecorationLine: "underline" }}>Jobs by Adzuna</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Modal visible={!!chosen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpenId(null)}>
        {chosen ? (
          <JobSheet
            row={chosen}
            similar={head && head !== chosen ? [head, ...head.similar].filter((r) => r !== chosen) : chosen.similar}
            onPick={(r) => setOpenId(r.job.id)}
            w={w}
            showMatch={hasLogbook}
            saved={!!saved[chosen.job.id]}
            gone={savedOnly && !live.has(chosen.job.id)}
            onSave={() => toggle(chosen.job)}
            // one sheet at a time: iOS does not open the second while the first is closing
            onWork={() => (setOpenId(null), setTimeout(() => setSheet(true), 450))}
            onLetter={() => (setLetterJob(chosen.job), setOpenId(null), router.push("/letter"))}
            onClose={() => setOpenId(null)}
          />
        ) : null}
      </Modal>

      <Modal visible={sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(false)}>
        <FilterSheet
          t={t}
          n={hits.length}
          sort={by}
          sorts={(["match", "recent", "salary", "experience"] as JobSort[]).filter((s) => hasLogbook || s !== "match")}
          onSort={(s) => (setSort(s), setShown({}))}
          positions={positions.map((id) => ({ id, label: `${t(`pos.${id}`)} ${count("positions", (r) => r.job.position === id)}` }))}
          regions={REGIONS.map((id) => ({ id, n: count("regions", (r) => r.job.region === id) })).filter((o) => o.n || filters.regions.includes(o.id)).map((o) => ({ id: o.id, label: `${t(`region.${o.id}`)} ${o.n}` }))}
          filters={filters}
          onChange={change}
          work={profile.workRegions}
          licences={profile.authorities.join(", ") || t("work.unset")}
          onWork={(r) => (setWorkRegions(r), write(KEYS.work, r))}
          onReset={() => (change({ positions: [], regions: [] }), setSort("match"))}
          onClose={() => setSheet(false)}
        />
      </Modal>
    </Screen>
  );
}

const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

function FilterSheet({ t, n, sort, sorts, onSort, positions, regions, filters, onChange, work, licences, onWork, onReset, onClose }: { t: JobT; n: number; sort: JobSort; sorts: JobSort[]; onSort: (s: JobSort) => void; positions: { id: Position; label: string }[]; regions: { id: RegionId; label: string }[]; filters: JobFilters; onChange: (f: Partial<JobFilters>) => void; work: RegionId[]; licences: string; onWork: (r: RegionId[]) => void; onReset: () => void; onClose: () => void }) {
  const c = useTheme();
  const inset = useSafeAreaInsets();
  const block = (title: string, chips: React.ReactNode) => (
    <View style={{ gap: 10 }}>
      <Txt variant="h2">{title}</Txt>
      <Row gap={8} style={{ flexWrap: "wrap" }}>{chips}</Row>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Row style={{ justifyContent: "space-between", padding: space.lg }}>
        <Txt style={{ fontSize: 22, ...font.bold }}>{t("filters")}</Txt>
        <Pressable onPress={onReset} hitSlop={10} accessibilityRole="button"><Txt color={c.accent} style={font.semibold}>{t("filters.reset")}</Txt></Pressable>
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: 26 }}>
        {block(t("sort"), sorts.map((s) => <Chip key={s} label={t(`sort.${s}`)} selected={s === sort} onPress={() => onSort(s)} />))}
        {block(t("f.position"), positions.map((p) => <Chip key={p.id} label={p.label} selected={filters.positions.includes(p.id)} onPress={() => onChange({ positions: flip(filters.positions, p.id) })} />))}
        {block(t("f.region"), regions.map((r) => <Chip key={r.id} label={r.label} selected={filters.regions.includes(r.id)} onPress={() => onChange({ regions: flip(filters.regions, r.id) })} />))}
        <View style={{ borderRadius: 20, padding: space.lg, gap: 12, backgroundColor: c.surface }}>
          {block(t("work.title"), REGIONS.filter((r) => r !== "OTHER").map((r) => <Chip key={r} label={t(`region.${r}`)} selected={work.includes(r)} onPress={() => onWork(flip(work, r))} />))}
          <Txt variant="small" style={{ lineHeight: 19 }}>{t("work.help")}</Txt>
          <Txt variant="small">{t("work.licences", { value: licences })}</Txt>
        </View>
      </ScrollView>
      <View style={{ padding: space.lg, paddingBottom: Math.max(space.lg, inset.bottom), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
        <Button title={t("filters.apply", { n })} onPress={onClose} />
      </View>
    </View>
  );
}

/** One offer in the list: the post, who, where, on what, and the one thing to know about it. */
function Offer({ row, w, showMatch, saved, gone, onOpen, onSave }: { row: OfferRow; w: Wording; showMatch: boolean; saved: boolean; gone: boolean; onOpen: () => void; onSave: () => void }) {
  const { locale } = useApp();
  const c = useTheme();
  const { job, match } = row;
  const { t } = w;
  const days = ageDays(job);
  const age = days === null ? "" : days <= 1 ? t(days ? "age.1" : "age.0") : days <= 30 ? t("age.n", { n: days }) : formatDate(job.postedAt!.slice(0, 10), locale);
  const line = gone ? t("saved.gone") : showMatch ? decisiveLine(row, w) : null;
  const where = placeOf(job, w);
  return (
    <Card onPress={onOpen} style={{ flexDirection: "row", gap: 13, alignItems: "flex-start" }}>
      <Tile company={job.company} />
      <View style={{ flex: 1, gap: 7 }}>
        <View style={{ gap: 2, paddingRight: 30 }}>
          <Txt style={{ fontSize: 16, lineHeight: 21, ...font.semibold }} numberOfLines={3}>{job.title}</Txt>
          <Txt variant="small">{[isConfidential(job.company) ? t("confidential") : job.company, where].filter(Boolean).join(" · ")}</Txt>
        </View>
        <Row gap={6} style={{ flexWrap: "wrap" }}>
          {showMatch ? <FitTag fit={row.fit} t={t} /> : null}
          {job.aircraft.length ? <Tag label={aircraftNames(job.aircraft).slice(0, 3).join(" · ")} color={showMatch && match.onType ? c.success : undefined} /> : null}
          {job.salary ? <Tag label={`${salaryRange(job.salary, intlTag(locale))}${t(`per.${job.salary.period}`)}`} /> : null}
        </Row>
        {line ? <Txt style={{ fontSize: 13, ...font.medium }} color={gone ? c.caution : c.text}>{line}</Txt> : null}
        {age || row.similar.length ? (
          <Txt variant="small" color={days !== null && days <= 3 ? c.accent : undefined}>
            {age}{row.similar.length ? <Txt variant="small">{`${age ? " · " : ""}${t("similar", { n: row.similar.length })}`}</Txt> : null}
          </Txt>
        ) : null}
      </View>
      <Pressable onPress={() => (tap(), onSave())} hitSlop={10} accessibilityRole="button" accessibilityState={{ selected: saved }} accessibilityLabel={t(saved ? "saved" : "save")} style={{ position: "absolute", right: 10, top: 10, width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={20} color={saved ? c.accent : c.muted} />
      </Pressable>
    </Card>
  );
}
