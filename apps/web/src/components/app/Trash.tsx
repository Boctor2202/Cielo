"use client";

import { RotateCcw, Trash2, X } from "lucide-react";
import { inTrash } from "@cielo/core";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useTranslations } from "next-intl";
import { db } from "@/lib/db";
import { purgeFlights, restoreFlights } from "@/lib/repo";
import { useDuration, useFormatDate } from "@/lib/hooks";
import { Modal } from "./ui";

/** The flights deleted from the logbook (kept, synced), most recently deleted first. */
export function useDeletedFlights() {
  return useLiveQuery(async () => {
    const all = await db().t("flights").toArray();
    return all.filter(inTrash).sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
  }, []);
}

/** "Deleted flights": a flight deleted by mistake goes back to the logbook in one click. */
export function TrashButton() {
  const t = useTranslations("app.trash");
  const deleted = useDeletedFlights();
  const [open, setOpen] = useState(false);
  if (!deleted?.length) return null;
  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
        <Trash2 size={15} /> {t("button", { n: deleted.length })}
      </button>
      <TrashModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function TrashModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("app.trash");
  const fd = useFormatDate();
  const d = useDuration();
  const deleted = useDeletedFlights() ?? [];
  const [busy, setBusy] = useState(false);
  // a few imports done again leave thousands of flights here: rows are drawn 100 at a time, as the list is scrolled
  const [shown, setShown] = useState(100);
  const back = async (ids: string[]) => {
    setBusy(true);
    try {
      await restoreFlights(ids);
    } finally {
      setBusy(false);
    }
  };
  // the whole trash at once: asked first, it may hold earlier copies of the same flights
  const backAll = () => {
    if (window.confirm(`${t("restoreAllTitle", { n: deleted.length })}\n\n${t("restoreAllBody")}`)) void back(deleted.map((f) => f.id));
  };
  // deleted for good: asked first, it cannot be undone
  const purge = async (ids: string[]) => {
    if (!window.confirm(`${t(ids.length > 1 ? "purgeAllTitle" : "purgeTitle", { n: ids.length })}\n\n${t("purgeBody")}`)) return;
    setBusy(true);
    try {
      await purgeFlights(ids);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title={t("title")}>
      <div className="space-y-3">
        <p className="text-sm text-muted">{t("hint")}</p>
        {deleted.length ? (
          <>
            <ul
              className="max-h-[50vh] divide-y divide-border overflow-y-auto rounded-lg border border-border"
              onScroll={(e) => {
                const l = e.currentTarget;
                if (shown < deleted.length && l.scrollHeight - l.scrollTop - l.clientHeight < 600) setShown((n) => n + 100);
              }}
            >
              {deleted.slice(0, shown).map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="num font-semibold">{f.isFstd ? f.fstdType || "FSTD" : `${f.depIcao} → ${f.arrIcao}`} <span className="font-normal text-muted">· {d(f.totalMin || f.fstdMin)}</span></p>
                    <p className="truncate text-xs text-muted">
                      {fd(f.date, { day: "numeric", month: "short", year: "numeric" })}
                      {f.aircraftTypeIcao ? ` · ${f.aircraftTypeIcao}` : ""}
                      {f.registration ? ` · ${f.registration}` : ""} · {t("deletedOn", { date: fd(f.deletedAt!.slice(0, 10), { day: "numeric", month: "short" }) })}
                    </p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void back([f.id])}>
                    <RotateCcw size={14} /> {t("restore")}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm text-red-400" disabled={busy} title={t("purge")} aria-label={t("purge")} onClick={() => void purge([f.id])}>
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
            {deleted.length > 1 ? (
              <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={backAll}>
                <RotateCcw size={15} /> {t("restoreAll", { n: deleted.length })}
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost w-full text-red-400" disabled={busy} onClick={() => void purge(deleted.map((f) => f.id))}>
              <Trash2 size={15} /> {t("purgeAll", { n: deleted.length })}
            </button>
          </>
        ) : (
          <p className="text-sm">{t("empty")}</p>
        )}
      </div>
    </Modal>
  );
}
