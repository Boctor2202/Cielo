import React, { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, Modal, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDuration, inTrash, purgedFlight, purgedRevision, type Flight } from "@cielo/core";
import { formatDate } from "../i18n";
import { useApp } from "../state";
import { space, useTheme } from "../theme";
import { Button, Row, Txt, tap } from "./ui";

/** The flights deleted from the logbook (kept on the phone and the account), most recently deleted first. */
export function useDeletedFlights(): Flight[] {
  const { store, flights } = useApp();
  const [deleted, setDeleted] = useState<Flight[]>([]);
  const load = useCallback(async () => {
    const all = await store.all("flights");
    setDeleted(all.filter(inTrash).sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? "")));
  }, [store]);
  // read again whenever the logbook changes (a deletion or a restore)
  useEffect(() => void load(), [load, flights]);
  return deleted;
}

/**
 * "Deleted flights": a flight deleted by mistake goes back to the logbook in one tap. Only the rows on screen are
 * drawn: after a few imports done again the trash holds thousands of flights, and drawing them all closed the app.
 */
export function TrashSheet({ open, onClose, deleted }: { open: boolean; onClose: () => void; deleted: Flight[] }) {
  const app = useApp();
  const { t, locale, pilot } = app;
  const c = useTheme();
  const [busy, setBusy] = useState(false);
  const back = async (fs: Flight[]) => {
    setBusy(true);
    try {
      await app.putMany("flights", fs.map((f) => ({ ...f, deletedAt: null })));
      tap("success");
    } finally {
      setBusy(false);
    }
  };
  // the whole trash at once: asked first, it may hold earlier copies of the same flights
  const backAll = () =>
    Alert.alert(t("trash.restoreAllTitle", { n: deleted.length }), t("trash.restoreAllBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("trash.restore"), onPress: () => void back(deleted) },
    ]);
  // deleted for good: asked first, it cannot be undone
  const purge = (fs: Flight[]) =>
    Alert.alert(t(fs.length > 1 ? "trash.purgeAllTitle" : "trash.purgeTitle", { n: fs.length }), t("trash.purgeBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("trash.purge"),
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            const now = new Date().toISOString();
            await app.putMany("flights", fs.map((f) => purgedFlight(f, now)));
            // their change history too, which holds what the flights contained
            const gone = new Set(fs.map((f) => f.id));
            const revs = (await app.store.all("flight_revisions")).filter((r) => gone.has(r.flightId) && r.changes.length);
            if (revs.length) await app.store.bulkPut("flight_revisions", revs.map((r) => purgedRevision(r, now)));
            tap("success");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <FlatList
        data={deleted}
        keyExtractor={(f) => f.id}
        initialNumToRender={14}
        windowSize={7}
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }}
        ListHeaderComponent={
          <View style={{ gap: space.sm, paddingBottom: space.sm }}>
            <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
              <Txt variant="h2">{t("trash.title")}</Txt>
              <Ionicons name="close" size={22} color={c.muted} onPress={onClose} />
            </Row>
            <Txt variant="small">{t("trash.hint")}</Txt>
            {deleted.length === 0 ? <Txt>{t("trash.empty")}</Txt> : null}
            {deleted.length > 1 ? <Button kind="secondary" title={t("trash.restoreAll", { n: deleted.length })} loading={busy} onPress={backAll} /> : null}
            {deleted.length ? <Button kind="ghost" title={t("trash.purgeAll", { n: deleted.length })} disabled={busy} onPress={() => purge(deleted)} /> : null}
          </View>
        }
        renderItem={({ item: f }) => (
          <Row style={{ alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border }} gap={10}>
            <View style={{ flex: 1 }}>
              <Txt mono style={{ fontWeight: "700" }}>{f.isFstd ? f.fstdType || "FSTD" : `${f.depIcao} → ${f.arrIcao}`}  <Txt variant="small">{formatDuration(f.totalMin || f.fstdMin, pilot.timeDisplay)}</Txt></Txt>
              <Txt variant="small" numberOfLines={1}>
                {[formatDate(f.date, locale), f.aircraftTypeIcao, f.registration].filter(Boolean).join(" · ")} · {t("trash.deletedOn", { date: formatDate(f.deletedAt!.slice(0, 10), locale) })}
              </Txt>
            </View>
            <Pressable disabled={busy} onPress={() => void back([f])} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: c.accent }}>
              <Ionicons name="arrow-undo" size={14} color={c.accent} />
              <Txt variant="small" color={c.accent} style={{ fontWeight: "700" }}>{t("trash.restore")}</Txt>
            </Pressable>
            <Pressable disabled={busy} onPress={() => purge([f])} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("trash.purge")} style={{ padding: 6 }}>
              <Ionicons name="trash-outline" size={18} color={c.warning} />
            </Pressable>
          </Row>
        )}
      />
    </Modal>
  );
}
