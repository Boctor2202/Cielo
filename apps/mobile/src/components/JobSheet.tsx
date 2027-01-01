import { intlTag } from "@cielo/core";
import { aircraftNames, criterionName, criterionValue, hoursShare, initials, isConfidential, isHourCriterion, placeOf, salaryRange, type CriterionResult, type Fit, type JobT, type OfferRow, type Verdict, type Wording } from "@cielo/jobs";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as WebBrowser from "expo-web-browser";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDate } from "../i18n";
import { useApp } from "../state";
import { font, glass, space, useTheme, type Palette } from "../theme";
import { Button, Row, Txt, tap } from "./ui";

type Icon = React.ComponentProps<typeof Ionicons>["name"];

/** The employer's initials on a quiet tile (the feeds give no logo). */
export function Tile({ company, big }: { company: string; big?: boolean }) {
  const c = useTheme();
  const size = big ? 54 : 44;
  return (
    <View style={{ width: size, height: size, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: glass(c).input, borderWidth: StyleSheet.hairlineWidth, borderColor: glass(c).edge }}>
      {isConfidential(company) ? <Ionicons name="business-outline" size={big ? 24 : 19} color={c.muted} /> : <Txt style={{ ...font.semibold, fontSize: big ? 18 : 15 }}>{initials(company)}</Txt>}
    </View>
  );
}

/** a colour over the glass */
export const tint = (hex: string) => `${hex}26`;
const ICON: Record<Fit, Icon> = { ready: "checkmark", close: "checkmark", check: "help", silent: "remove", away: "close", far: "close" };
const tone = (c: Palette, fit: Fit) => (fit === "ready" ? c.success : fit === "close" ? c.caution : fit === "check" ? c.text : c.muted);

export function Tag({ label, color, icon }: { label: string; color?: string; icon?: Icon }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: color ? tint(color) : glass(c).input }}>
      {icon ? <Ionicons name={icon} size={13} color={color ?? c.muted} /> : null}
      <Txt style={{ fontSize: 12.5, ...font.semibold }} color={color ?? c.text}>{label}</Txt>
    </View>
  );
}
export function FitTag({ fit, t }: { fit: Fit; t: JobT }) {
  const c = useTheme();
  return <Tag label={t(`fit.${fit}`)} icon={ICON[fit]} color={fit === "ready" || fit === "close" ? tone(c, fit) : undefined} />;
}

const ORDER: Verdict[] = ["unmet", "unknown", "met"];

/** An offer in full: the verdict, the facts, then the ad's criteria one by one against the logbook. */
export function JobSheet({ row, similar, onPick, w, showMatch, saved, gone, onSave, onWork, onLetter, onClose }: { row: OfferRow; similar: OfferRow[]; onPick: (r: OfferRow) => void; w: Wording; showMatch: boolean; saved: boolean; gone: boolean; onSave: () => void; onWork: () => void; onLetter: () => void; onClose: () => void }) {
  const { locale } = useApp();
  const c = useTheme();
  const inset = useSafeAreaInsets();
  const page = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { job, match, fit } = row;
  const { t } = w;
  const r = job.requirements;
  const none = t("salary.none");
  const facts = [
    [t("f.position"), t(`pos.${job.position}`)],
    [t("aircraft"), aircraftNames(job.aircraft).join(", ")],
    [t("place"), placeOf(job, w)],
    [t("salary"), job.salary ? `${salaryRange(job.salary, intlTag(locale))}${t(`per.${job.salary.period}`)}` : none],
    [t("sector"), job.segment === "other" ? "" : t(`seg.${job.segment}`)],
    [t("posted"), job.postedAt ? formatDate(job.postedAt.slice(0, 10), locale) : ""],
  ].filter((x): x is [string, string] => !!x[1]);
  const notes = [r.typeRatingProvided && t("trProvided"), r.visaSponsored && t("visa"), job.kind === "pool" && t("pool")].filter((x): x is string => !!x);
  const list = [...match.evaluation.criteria].sort((a, b) => ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict));
  const line = { height: StyleSheet.hairlineWidth, backgroundColor: c.border };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Row style={{ justifyContent: "space-between", paddingHorizontal: space.lg, paddingTop: space.md }}>
        <Pressable onPress={() => (tap(), onSave())} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: saved }} accessibilityLabel={t(saved ? "saved" : "save")} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}>
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={20} color={c.accent} />
          <Txt color={c.accent} style={font.semibold}>{t(saved ? "saved" : "save")}</Txt>
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("close")} style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: glass(c).input }}>
          <Ionicons name="close" size={20} color={c.text} />
        </Pressable>
      </Row>
      <ScrollView ref={page} contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xl }}>
        <Row gap={14} style={{ alignItems: "flex-start" }}>
          <Tile company={job.company} big />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="muted">{isConfidential(job.company) ? t("confidential") : job.company}</Txt>
            <Txt style={{ fontSize: 21, lineHeight: 27, letterSpacing: -0.4, ...font.semibold }}>{job.title}</Txt>
            {showMatch && match.onType ? <Txt style={{ fontSize: 14, ...font.semibold }} color={c.success}>{t("onType")}</Txt> : null}
          </View>
        </Row>

        {gone ? <Txt color={c.caution}>{t("saved.gone")}</Txt> : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16 }}>
          {facts.map(([k, v]) => (
            <View key={k} style={{ width: "50%", paddingRight: 12, gap: 1 }}>
              <Txt variant="small">{k}</Txt>
              <Txt style={{ fontSize: 15, ...(v === none ? font.regular : font.semibold) }} color={v === none ? c.muted : undefined}>{v}</Txt>
            </View>
          ))}
        </View>
        {notes.length ? <Row gap={6} style={{ flexWrap: "wrap" }}>{notes.map((n) => <Tag key={n} label={n} color={c.accent} />)}</Row> : null}

        <View style={{ borderRadius: 20, padding: space.lg, gap: space.md, backgroundColor: c.surface }}>
          {showMatch ? (
            <>
              <Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                <FitTag fit={fit} t={t} />
                <Txt variant="small">{t("score", { n: match.score })}</Txt>
              </Row>
              <Txt style={{ fontSize: 15, lineHeight: 21 }}>{t(`say.${fit}`)}</Txt>
            </>
          ) : (
            <Txt variant="h2">{t("crit.title")}</Txt>
          )}
          {list.map((x, i) => (
            <React.Fragment key={`${job.id}-${x.code}-${i}`}>
              <View style={line} />
              <Criterion c={x} w={w} showMatch={showMatch} />
            </React.Fragment>
          ))}
          {!list.length && !showMatch ? <Txt variant="small">{t("crit.none")}</Txt> : null}
          {showMatch && list.some((x) => x.reason === "workRightsNotDeclared") ? (
            <Pressable onPress={onWork} hitSlop={8} accessibilityRole="button"><Txt style={{ fontSize: 14, ...font.semibold }} color={c.accent}>{t("work.title")}</Txt></Pressable>
          ) : null}
          {showMatch ? <Txt variant="small">{t("score.note")}</Txt> : null}
        </View>

        {similar.length ? (
          <View style={{ gap: 4 }}>
            <Txt variant="h2">{t("similar.title")}</Txt>
            {similar.map((s, i) => (
              <View key={s.job.id}>
                {i ? <View style={line} /> : null}
                <Pressable onPress={() => (tap(), onPick(s), page.current?.scrollTo({ y: 0, animated: false }))} accessibilityRole="button" style={{ paddingVertical: 11, gap: 1 }}>
                  <Txt style={{ fontSize: 15, ...font.medium }}>{s.job.title}</Txt>
                  <Txt variant="small">{placeOf(s.job, w)}</Txt>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <Row style={{ flexWrap: "wrap" }} gap={6}>
          <Txt variant="small">{t("checked", { date: formatDate(job.fetchedAt.slice(0, 10), locale) })}</Txt>
          {/* Adzuna's API terms: offers it provides are credited, with a link to Adzuna */}
          {job.source === "adzuna" ? (
            <Pressable hitSlop={8} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync("https://www.adzuna.com")}>
              <Txt variant="small" style={{ textDecorationLine: "underline" }}>Jobs by Adzuna</Txt>
            </Pressable>
          ) : null}
        </Row>
      </ScrollView>
      <View style={{ flexDirection: "row", gap: space.sm, padding: space.lg, paddingBottom: Math.max(space.lg, inset.bottom), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
        <View style={{ flex: 1 }}><Button kind="secondary" title={t("letter")} onPress={onLetter} style={{ borderColor: c.border, backgroundColor: c.surface }} /></View>
        <View style={{ flex: 1 }}><Button title={t("apply")} onPress={() => void WebBrowser.openBrowserAsync(job.url)} /></View>
      </View>
    </View>
  );
}

function Criterion({ c: x, w, showMatch }: { c: CriterionResult; w: Wording; showMatch: boolean }) {
  const c = useTheme();
  const { t } = w;
  const [open, setOpen] = useState(false);
  const color = x.verdict === "met" ? c.success : x.verdict === "unmet" ? c.caution : c.muted;
  const share = hoursShare(x);
  const have = criterionValue(x, "have", w);
  return (
    <Row gap={12} style={{ alignItems: "flex-start" }}>
      {showMatch ? (
        <View accessible accessibilityLabel={t(`crit.${x.verdict}`)} style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: tint(color) }}>
          <Ionicons name={x.verdict === "met" ? "checkmark" : x.verdict === "unmet" ? "close" : "help"} size={15} color={color} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 5 }}>
        <Row style={{ justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap" }}>
          <Txt style={{ fontSize: 15, flexShrink: 1 }}>{criterionName(x, w)}{x.mandatory ? "" : ` (${t("preferred")})`}</Txt>
          <Txt mono style={{ fontSize: 15, ...font.semibold }}>{criterionValue(x, "required", w)}</Txt>
        </Row>
        {showMatch && share !== null ? (
          <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: glass(c).input }}>
            <View style={{ height: 6, borderRadius: 3, width: `${Math.max(2, share * 100)}%`, backgroundColor: color }} />
          </View>
        ) : null}
        {showMatch && have && (isHourCriterion(x) || x.verdict !== "met") ? (
          <Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <Txt variant="small">{t("you", { value: have })}</Txt>
            {isHourCriterion(x) && x.verdict === "unmet" ? <Txt variant="small" color={c.caution} style={font.semibold}>{t("short", { value: `${w.nf(Number(x.required) - Number(x.have ?? 0))} h` })}</Txt> : null}
          </Row>
        ) : null}
        {showMatch && x.reason ? <Txt variant="small">{t(`why.${x.reason}`)}</Txt> : null}
        {x.evidence ? (
          <Pressable onPress={() => setOpen(!open)} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: open }}>
            <Txt variant="small" color={c.accent} style={font.medium}>{t(open ? "excerpt.hide" : "excerpt")}</Txt>
          </Pressable>
        ) : null}
        {open ? <Txt variant="small" style={{ borderLeftWidth: 2, borderLeftColor: c.border, paddingLeft: 10, lineHeight: 19 }}>{x.evidence}</Txt> : null}
      </View>
    </Row>
  );
}
