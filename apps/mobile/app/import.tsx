import { useGear } from "../src/components/GearButton";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Switch, View } from "react-native";
import { router, useNavigation, usePreventRemove } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as Clipboard from "expo-clipboard";
import { File } from "expo-file-system";
import { uploadImportPdf } from "../src/importUpload";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  analyseTable, applyImportChoices, editImportedRow, IMPORT_FIELDS, legsToRows, mappingToTitles, mappingUsable, parseCsv, rowsToFlights, titlesToMapping,
  type ImportChoices, type ImportField, type ImportedRow, type ImportRowEdit, type LogbookLeg, type StoredMapping, importFileType, importErrorCode,
} from "@cielo/core";
import { API_URL } from "../src/api";
import { importStep } from "../src/importSteps";
import { lookupAirport, toIcao } from "../src/airports";
import { prepareImportedRows, repairTypes, savePrepared, type PreparedImport } from "../src/importer";
import { ImportReview } from "../src/components/ImportReview";
import { checkImport, importChanges, functionForRole, formatDuration, hasOpening, mergePageChecks, newOpenings, openingTakeoffsFill, totalsAfterImport, openingBalanceOf, splitOpeningRows, type ImportCheck, type LogTenOpening, type PageTotalsCheck } from "@cielo/core";
import { Button, Card, Row, Screen, Segmented, Txt, tap } from "../src/components/ui";
import { pickImages } from "../src/pickImage";
import { useApp } from "../src/state";
import { Coach, CoachLayer } from "../src/coach";
import { useTheme } from "../src/theme";
import { formatDate, type I18nKey } from "../src/i18n";

/** A request stays under the server's 4.5 MB body limit: photos go in batches. */
const BATCH_BYTES = 3_300_000;
const PHOTO_BATCH_BYTES = 4_200_000;

type Result = { table?: string[][]; legs?: LogbookLeg[]; opening?: LogTenOpening[]; role?: string | null; reader?: string; statement?: boolean; source?: string; mapping?: StoredMapping; mappingIndex?: Record<string, number>; pageCheck?: PageTotalsCheck | null; error?: string };

/**
 * The universal import, as on the website: photos of paper logbook pages, a PDF statement, a CSV or a pasted
 * e-mail. Dedicated readers first, then Claude; every flight is shown before it is saved.
 */
export default function ImportScreen() {
  const app = useApp();
  const { t, session, pilot, flights, store } = app;
  const c = useTheme();
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => importStep("open"), []);
  const gear = useGear();
  const [readRows, setReadRows] = useState<ImportedRow[] | null>(null);
  // VFR / IFR and PIC / SIC / dual for every flight of the import, when the document does not say it
  const [choices, setChoices] = useState<ImportChoices>({ rules: "doc", function: "doc", xc: "doc" });
  // the pilot's corrections, row by row
  const [edits, setEdits] = useState<Record<number, ImportRowEdit>>({});
  /** a paper logbook: the flights read against the totals printed at the foot of its pages */
  const [pageCheck, setPageCheck] = useState<PageTotalsCheck | null>(null);
  const rows = useMemo(() => (readRows ? applyImportChoices(readRows, choices).map((r) => editImportedRow(r, edits[r.rowIndex])) : null), [readRows, choices, edits]);
  /** A new reading: corrections and choices made for the previous one are dropped. */
  // lines that stand for a previous logbook (any format, or found by the LogTen reader): opening totals, not flights
  const [opening, setOpening] = useState<LogTenOpening[]>([]);
  const readerOpening = useRef<LogTenOpening[]>([]);
  const setRows = (next: ImportedRow[] | null) => {
    const sp = next ? splitOpeningRows(next) : null;
    setOpening(sp ? [...readerOpening.current, ...sp.opening] : []);
    readerOpening.current = [];
    setReadRows(sp ? sp.rows : null);
    setEdits({});
    setChoices({ rules: "doc", function: "doc", xc: "doc" });
    setReview(null);
  };
  const [source, setSource] = useState<string | null>(null);
  // the document is an airline statement: its flights replace the roster's, the roster legs it lacks are listed
  const [statement, setStatement] = useState(false);
  const [share, setShare] = useState(false);
  const [photos, setPhotos] = useState<{ data: string; type: string }[]>([]);
  // a table read here: kept to teach its layout once imported
  const [table, setTable] = useState<{ header: string[]; mapping: Record<ImportField, number> } | null>(null);
  // « Check your totals »: the flights as they would be saved, compared with the file, before anything is stored
  const [review, setReview] = useState<{ prepared: PreparedImport; check: ImportCheck } | null>(null);
  // roster legs an Air France statement leaves without a match go to the bin with the import, unless switched off here
  const [keep, setKeep] = useState<Set<string>>(new Set());
  // the last imports on this phone, each can be undone as a whole
  const [batches, setBatches] = useState<{ id: string; at: string; ids: string[] }[]>([]);
  useEffect(() => {
    void store.getMeta("importBatches").then((v) => {
      try {
        setBatches(JSON.parse(v ?? "[]"));
      } catch {}
    });
  }, [store]);
  const saveBatches = async (list: typeof batches) => {
    setBatches(list);
    await store.setMeta("importBatches", JSON.stringify(list.slice(0, 10)));
  };

  const call = async (body: Record<string, unknown>): Promise<Result> => {
    if (!session?.access_token) return { error: "unauthorized" };
    const r = await fetch(`${API_URL}/api/import-any`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ share, ...body }),
    });
    const d = (await r.json().catch(() => ({}))) as Result;
    return r.ok ? d : { ...d, error: d.error ?? (r.status === 413 ? "too_big" : "error") };
  };
  const fail = (code?: string) => {
    importStep("error", { error: importErrorCode(code) });
    Alert.alert(t("uimp.title"), t(`uimp.err.${["plan", "unauthorized", "rate_limited", "unsupported", "too_big", "busy", "timeout", "link", "xls", "unreadable"].includes(code ?? "") ? code : "error"}` as never));
  };
  const show = (legs: LogbookLeg[], role?: string | null, src?: string | null, check: PageTotalsCheck | null = null, isStatement = false) => {
    setPageCheck(check);
    // an airline statement (EP5 or any airline's): the actual times replace the roster's
    const st = isStatement || src === "Air France · EP4 / EP5";
    setStatement(st);
    // the role a statement gives (CDB / OPL), else the pilot's default function
    const fn = functionForRole(role, pilot.defaultFunction);
    setRows(legsToRows(legs, (code) => toIcao(code), { function: fn, pilotFlying: false, airline: st }));
    setSource(src ?? null);
    setTable(null);
    if (legs.length) importStep("read");
    else {
      importStep("error", { error: "none" });
      Alert.alert(t("uimp.title"), t("uimp.none"));
    }
  };

  /** Photos of logbook pages: read in batches small enough for the server. */
  const readPhotos = async (list = photos) => {
    if (!list.length) return;
    setBusy("photos");
    try {
      const legs: LogbookLeg[] = [];
      const checks: (PageTotalsCheck | null | undefined)[] = [];
      let batch: typeof list = [];
      let size = 0;
      let src: string | undefined;
      let stmt = false;
      const flush = async () => {
        if (!batch.length) return;
        const d = await call({ kind: "images", images: batch });
        if (d.error) throw new Error(d.error);
        stmt ||= !!d.statement;
        legs.push(...(d.legs ?? []));
        checks.push(d.pageCheck);
        src = d.source ?? src;
        batch = [];
        size = 0;
      };
      for (const p of list) {
        // as many photos per request as the server takes (4.5 MB): a left and a right page read together line up
        if (size + p.data.length > PHOTO_BATCH_BYTES) await flush();
        batch.push(p);
        size += p.data.length;
      }
      await flush();
      setPhotos([]);
      show(legs, null, src ?? "ai", mergePageChecks(checks), stmt);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const pickPhotos = async (camera: boolean) => {
    tap();
    const assets = await pickImages(camera, { mediaTypes: ["images"], quality: 0.35, base64: true, allowsMultipleSelection: !camera, selectionLimit: 12 }, t);
    if (!assets) return;
    if (!photos.length) importStep("file", { type: "photo" });
    const next = [...photos, ...assets.filter((a) => a.base64).map((a) => ({ data: a.base64!, type: "image/jpeg" }))].slice(0, 12);
    setPhotos(next);
  };

  const pickFile = async () => {
    tap();
    // several PDFs at once (a year of monthly statements); any other file one at a time
    const res = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "text/csv", "text/comma-separated-values", "text/plain", "*/*"], copyToCacheDirectory: true, multiple: true });
    const assets = res.canceled ? [] : (res.assets ?? []);
    const a = assets[0];
    if (!a) return;
    importStep("file", { type: importFileType(a.name, a.mimeType) });
    const isPdf = (x: { name: string; mimeType?: string | null }) => /\.pdf$/i.test(x.name) || x.mimeType === "application/pdf";
    setBusy("file");
    try {
      const pdfs = assets.filter(isPdf).slice(0, 24);
      if (pdfs.length) {
        const all: Result[] = [];
        for (const p of pdfs) {
          const file = new File(p.uri);
          // a request is limited to 4.5 MB: a larger PDF (a LogTen logbook of a whole career) is uploaded to the
          // pilot's private folder, read once on the server and deleted
          const big = (file.size ?? 0) > BATCH_BYTES;
          const path = big ? await uploadImportPdf(await file.arrayBuffer()) : null;
          if (big && !path) {
            if (pdfs.length === 1) return fail("too_big");
            continue;
          }
          const d = path ? await call({ kind: "pdf", storagePath: path, fileName: p.name }) : await call({ kind: "pdf", pdf: await file.base64(), fileName: p.name });
          if (d.error || !d.legs) {
            if (pdfs.length === 1) return fail(d.error);
            continue;
          }
          all.push(d);
        }
        if (!all.length) return fail("error");
        const reader = all.every((d) => d.reader === all[0]!.reader) ? all[0]!.reader : undefined;
        readerOpening.current = all.flatMap((d) => d.opening ?? []);
        return show(all.flatMap((d) => d.legs ?? []), all.find((d) => d.role)?.role ?? null, reader === "airfrance-ep5" ? "Air France · EP4 / EP5" : reader === "logten-pdf" ? "LogTen" : reader === "logger-pdf" ? "Logger" : all[0]!.source ?? "ai", mergePageChecks(all.map((d) => d.pageCheck)), all.every((d) => d.statement));
      }
      // Excel 97-2003 (.xls) cannot be read: ask for .xlsx or CSV
      // a .csv that Windows labels as Excel is still a .csv
      if (importFileType(a.name, a.mimeType) === "xls") return fail("xls");
      // a workbook (.xlsx) is unzipped on the server into a table; a CSV / text file is read here
      let cells: string[][];
      if (/\.xlsx$/i.test(a.name) || a.mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
        const data = await new File(a.uri).base64();
        if (data.length > BATCH_BYTES * 1.3) return fail("too_big");
        const d = await call({ kind: "sheet", data, fileName: a.name });
        if (d.error || !d.table) return fail(d.error);
        cells = d.table;
      } else cells = parseCsv((await new File(a.uri).text()).replace(/^\uFEFF/, ""));
      // columns found by themselves, else learned or mapped on the server
      const an = analyseTable(cells);
      let mapping = an.mapping;
      let src: string | null = an.app ?? null;
      let refused: string | undefined;
      if (!an.app && !mappingUsable(an.mapping)) {
        const d = await call({ kind: "table", header: an.header, rows: an.rows.slice(0, 25), fileName: a.name });
        if (d.mapping) {
          mapping = titlesToMapping(an.header, d.mapping, IMPORT_FIELDS);
          src = "learned";
        } else if (d.mappingIndex) {
          mapping = { ...an.mapping, ...(d.mappingIndex as Record<ImportField, number>) };
          src = d.source ?? "ai";
        } else if (d.error && d.error !== "plan") return fail(d.error);
        else refused = d.error;
      }
      const read = rowsToFlights(an.rows, mapping, { dateOrder: an.dateOrder, defaultFunction: pilot.defaultFunction, self: pilot.fullName, timezoneOf: (c) => lookupAirport(toIcao(c))?.timezone });
      if (read.some((r) => r.input && !r.errors.length)) importStep("read");
      else importStep("error", { error: refused ?? "columns" });
      setRows(read);
      setTable({ header: an.header, mapping });
      setStatement(false);
      setSource(src);
    } catch {
      fail();
    } finally {
      setBusy(null);
    }
  };

  const pasteText = async () => {
    tap();
    const text = await Clipboard.getStringAsync().catch(() => "");
    if (!text.trim()) return Alert.alert(t("uimp.title"), t("uimp.clipboardEmpty"));
    importStep("file", { type: "text" });
    setBusy("text");
    try {
      const d = await call({ kind: "text", text });
      if (d.error || !d.legs) return fail(d.error);
      readerOpening.current = d.opening ?? [];
      show(d.legs, d.role ?? null, d.reader === "report" ? "report" : d.source ?? "ai", null, !!d.statement);
    } finally {
      setBusy(null);
    }
  };

  const ok = useMemo(() => (rows ?? []).filter((r) => r.input && !r.errors.length && !("excluded" in r && r.excluded)), [rows]);
  // the flights as they would be saved, compared with what was read: worked out again after every change
  useEffect(() => {
    if (!rows) return;
    let stale = false;
    const h = setTimeout(() => {
      void prepareImportedRows(store, pilot, app.aircraftTypes, flights, ok, "import", { fillLandings: statement }).then((prepared) => {
        if (!stale) setReview({ prepared, check: checkImport(rows, prepared.pairs, prepared.duplicates, table ? 2 : 1, prepared.duplicateOf) });
      });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);
  // while the flights read are being checked, the back arrow (or the swipe back) asks before abandoning them
  const navigation = useNavigation() as unknown as {
    addListener: (ev: "beforeRemove", cb: (e: { preventDefault: () => void; data: { action: unknown } }) => void) => () => void;
    dispatch: (action: unknown) => void;
  };
  // leaving the check of the flights read asks first. usePreventRemove also holds the sheet against the swipe down
  // (a plain beforeRemove listener let iOS dismiss it before asking).
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(!!rows && !leaving, ({ data }) => {
    Alert.alert(t("uimp.leaveTitle"), t("uimp.leaveText"), [
      { text: t("uimp.leaveStay"), style: "cancel" },
      {
        text: t("uimp.leaveGo"),
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          // once the guard is off (next render), the action that was held goes through
          setTimeout(() => navigation.dispatch(data.action), 0);
        },
      },
    ]);
  });
  // said before confirming: what is written on the new flights and on those already logged
  const changes = useMemo(
    () => (review ? { added: importChanges(review.prepared.pairs.map((p) => ({ next: p.flight })), app.locale), filled: importChanges(review.prepared.fills, app.locale) } : null),
    [review, app.locale],
  );
  const save = async () => {
    if (!review) return;
    setBusy("save");
    gear.busy();
    try {
      const r = await savePrepared(store, review.prepared);
      // the types the file gives reach the aircraft and the other flights at once
      await repairTypes(store).catch(() => undefined);
      // to the bin (they can be restored from it)
      for (const f of review.prepared.leftovers) if (!keep.has(f.id)) await app.remove("flights", f.id);
      for (const o of newOpenings(app.balances, opening)) await app.put("opening_balances", openingBalanceOf(o) as never);
      // carried totals imported before their takeoffs were kept get them now
      for (const b of openingTakeoffsFill(app.balances, opening)) await app.put("opening_balances", b);
      if (r.ids.length) await saveBatches([{ id: `${Date.now()}`, at: new Date().toISOString(), ids: r.ids }, ...batches]);
      // a table imported with its columns: the layout is kept for the next pilot (column titles only)
      if (table && r.imported) void call({ kind: "learn", header: table.header, mapping: mappingToTitles(table.header, table.mapping), source: source ?? undefined }).catch(() => undefined);
      importStep("done");
      await app.reload();
      await gear.done();
      const filled = review.prepared.fills.length;
      Alert.alert(t("uimp.title"), (filled ? `${t("more.importFilled", { n: filled })}\n` : "") + t("more.importDone", { n: r.imported, d: r.duplicates, s: rows!.length - ok.length + r.skipped }));
      setRows(null);
      setLeaving(true);
      // once the guard is off (next render): nothing left to abandon
      setTimeout(() => router.back(), 0);
    } catch (e) {
      gear.fail(t("common.error"));
      importStep("error", { error: "save" });
      Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const undo = (b: (typeof batches)[number]) =>
    Alert.alert(t("uimp.undo"), t("uimp.undoConfirm", { n: b.ids.length }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("uimp.undo"),
        style: "destructive",
        onPress: async () => {
          for (const id of b.ids) await app.remove("flights", id);
          await saveBatches(batches.filter((x) => x.id !== b.id));
          await app.reload();
        },
      },
    ]);

  const Big = ({ icon, label, hint, onPress, k }: { icon: keyof typeof Ionicons.glyphMap; label: string; hint: string; onPress: () => void; k: string }) => (
    <Pressable onPress={onPress} disabled={!!busy} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: c.scheme === "dark" ? "rgba(255,255,255,0.12)" : "rgba(10,22,38,0.12)", opacity: busy && busy !== k ? 0.5 : 1, backgroundColor: pressed ? c.accent + "14" : "transparent" })}>
      <View style={{ width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.accent + "22" }}>
        {busy === k ? <ActivityIndicator color={c.accent} /> : <Ionicons name={icon} size={21} color={c.accent} />}
      </View>
      <View style={{ flex: 1 }}>
        <Txt style={{ fontWeight: "800" }}>{label}</Txt>
        <Txt variant="small">{hint}</Txt>
      </View>
    </Pressable>
  );

  if (rows) {
    const hm = (m: number) => formatDuration(m, "hhmm");
    return (
      <View style={{ flex: 1 }}>
      <Screen>
        <ImportReview
          rows={rows}
          check={review?.check ?? null}
          firstRow={table ? 2 : 1}
          choices={choices}
          onChoices={setChoices}
          edits={edits}
          onEdit={(i, e) => setEdits((all) => ({ ...all, [i]: e }))}
          onConfirm={() => void save()}
          onCancel={() => setRows(null)}
          busy={busy === "save"}
          fills={review?.prepared.fills.length ?? 0}
          openings={newOpenings(app.balances, opening).length + openingTakeoffsFill(app.balances, opening).length}
          after={
            review
              ? totalsAfterImport(
                  flights,
                  app.balances,
                  review.prepared.pairs.map((p) => p.flight),
                  newOpenings(app.balances, opening),
                  review.prepared.fills.map((x) => x.next),
                )
              : null
          }
          gear={gear}
          changes={changes}
          pageCheck={table ? null : pageCheck}
          source={source ? (source === "learned" ? t("uimp.learned") : source === "report" ? t("uimp.report") : source === "LogTen" || source === "Air France · EP4 / EP5" ? t("uimp.reader", { source }) : t("uimp.ai", { source })) : null}
        >
        {opening.map((o, i) => (
          <Card key={i}>
            <Txt variant="small">
              {t("uimp.openingFound", {
                total: hm(o.totalMin),
                split: [o.picMin && `PIC ${hm(o.picMin)}`, o.copilotMin && `${t("uimp.openingCop")} ${hm(o.copilotMin)}`, o.dualMin && `${t("uimp.openingDual")} ${hm(o.dualMin)}`, o.instructorMin && `${t("uimp.openingInstr")} ${hm(o.instructorMin)}`].filter(Boolean).join(" · ").replace(/^(.)/, " — $1"),
              })}
            </Txt>
          </Card>
        ))}
        {review?.prepared.leftovers.length ? (
          <Card>
            <Txt style={{ fontWeight: "600" }} color={c.warning}>{t("uimp.leftovers", { n: review.prepared.leftovers.length })}</Txt>
            <Txt variant="small">{t("uimp.leftoversHint")}</Txt>
            {review.prepared.leftovers.map((f) => (
              <Row key={f.id} style={{ justifyContent: "space-between" }}>
                <Txt variant="small" mono style={{ flex: 1 }}>
                  {formatDate(f.date, app.locale)} · {f.flightNumber ? `${f.flightNumber} · ` : ""}{f.depIcao} → {f.arrIcao}
                </Txt>
                <Switch value={!keep.has(f.id)} onValueChange={(v) => setKeep((s) => { const n = new Set(s); if (v) n.delete(f.id); else n.add(f.id); return n; })} />
              </Row>
            ))}
          </Card>
        ) : null}
        </ImportReview>
      </Screen>
      <CoachLayer />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
    <Screen>
      <Txt variant="muted">{t("uimp.intro")}</Txt>
      {batches.length ? (
        <Card>
          <Txt style={{ fontWeight: "700" }}>{t("uimp.batches")}</Txt>
          {batches.map((b) => (
            <Row key={b.id} style={{ justifyContent: "space-between", alignItems: "center" }}>
              <Txt variant="small" style={{ flex: 1 }}>{t("uimp.batchLine", { n: b.ids.length, date: b.at.slice(0, 10) })}</Txt>
              <Pressable onPress={() => undo(b)} hitSlop={8}>
                <Txt variant="small" color={c.accent} style={{ fontWeight: "700" }}>{t("uimp.undo")}</Txt>
              </Pressable>
            </Row>
          ))}
        </Card>
      ) : null}
      <Big k="photos" icon="camera" label={t("uimp.camera")} hint={t("uimp.cameraHint")} onPress={() => void pickPhotos(true)} />
      <Big k="photos" icon="images" label={t("uimp.library")} hint={t("uimp.libraryHint")} onPress={() => void pickPhotos(false)} />
      {photos.length ? (
        <Card>
          <Txt>{t("uimp.photosReady", { n: photos.length })}</Txt>
          <Row gap={10}>
            <Button style={{ flex: 1 }} kind="secondary" title={t("uimp.clear")} onPress={() => setPhotos([])} />
            <Button style={{ flex: 1 }} title={t("uimp.read")} disabled={busy === "photos"} onPress={() => void readPhotos()} />
          </Row>
        </Card>
      ) : null}
      <Coach id="import.file">
        <Big k="file" icon="document-text" label={t("uimp.file")} hint={t("uimp.fileHint")} onPress={() => void pickFile()} />
      </Coach>
      <Big k="text" icon="clipboard" label={t("uimp.paste")} hint={t("uimp.pasteHint")} onPress={() => void pasteText()} />
      <Row gap={10} style={{ alignItems: "center" }}>
        <Switch value={share} onValueChange={setShare} />
        <Txt variant="small" style={{ flex: 1 }}>{t("uimp.share")}</Txt>
      </Row>
    </Screen>
    <CoachLayer />
    </View>
  );
}
