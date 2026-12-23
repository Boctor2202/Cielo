"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Play, Share2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { localStore } from "@/lib/db";

const YEAR = 2026;
/** shown until the end of January, then the card goes away */
const UNTIL = Date.UTC(YEAR + 1, 1, 1);
const KEY = `retrospective${YEAR}Dismissed`;

/**
 * « Retrospective 2026 »: the pilot's own year-in-review video, rendered by us and kept in their folder of the
 * private "retrospectives" bucket. Shown on the Overview when the pilot has one, to watch, download and share.
 */
export function Retrospective({ className = "" }: { className?: string }) {
  const t = useTranslations("app.retro");
  const [urls, setUrls] = useState<{ video: string; cover: string } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Date.now() > UNTIL) return;
    let live = true;
    void (async () => {
      if (await localStore.getMeta(KEY)) return;
      const db = supabase();
      const uid = db && (await db.auth.getSession()).data.session?.user.id;
      if (!db || !uid) return;
      const { data } = await db.storage.from("retrospectives").createSignedUrls([`${uid}/${YEAR}.mp4`, `${uid}/${YEAR}.jpg`], 7 * 24 * 3600);
      const [v, c] = data ?? [];
      if (live && v?.signedUrl && c?.signedUrl) setUrls({ video: v.signedUrl, cover: c.signedUrl });
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!urls) return null;

  /** a signed link only lives for a while and the page can stay open for days: a fresh one each time it is used */
  const freshVideo = async () => {
    const db = supabase();
    const uid = db && (await db.auth.getSession()).data.session?.user.id;
    const { data } = db && uid ? await db.storage.from("retrospectives").createSignedUrl(`${uid}/${YEAR}.mp4`, 3600) : { data: null };
    return data?.signedUrl ?? urls.video;
  };
  const play = async () => {
    const video = await freshVideo();
    setUrls((u) => (u ? { ...u, video } : u));
    setPlaying(true);
  };
  const file = async () => new File([await (await fetch(await freshVideo())).blob()], `geardown-${YEAR}.mp4`, { type: "video/mp4" });
  const download = async () => {
    setBusy(true);
    try {
      const f = await file();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    setBusy(true);
    try {
      const f = await file();
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: t("title") }).catch(() => undefined);
      else await download();
    } finally {
      setBusy(false);
    }
  };
  const hide = () => {
    setUrls(null);
    void localStore.setMeta(KEY, new Date().toISOString());
  };

  return (
    <section className={`relative overflow-hidden rounded-2xl border border-[color:var(--accent)]/35 bg-[#07111F] p-4 text-white sm:p-5 ${className}`} aria-labelledby="retro-title">
      <button type="button" onClick={hide} aria-label={t("hide")} title={t("hide")} className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-md text-white/60 hover:bg-white/10"><X size={15} /></button>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative mx-auto aspect-[9/16] w-44 shrink-0 overflow-hidden rounded-xl bg-black sm:mx-0 sm:w-40">
          {playing ? (
            <video src={urls.video} poster={urls.cover} controls autoPlay playsInline className="h-full w-full object-cover" />
          ) : (
            <button type="button" onClick={() => void play()} className="group absolute inset-0" aria-label={t("play")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls.cover} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 grid place-items-center bg-black/20 transition group-hover:bg-black/30">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-[color:var(--accent)] text-[#07111F] shadow-lg"><Play size={26} fill="currentColor" /></span>
              </span>
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 pr-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--accent)]">{t("kicker")}</p>
          <h2 id="retro-title" className="mt-1 font-display text-2xl font-bold">{t("title")}</h2>
          <p className="mt-1 text-sm text-white/70">{t("text")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={share}><Share2 size={16} /> {t("share")}</button>
            <button type="button" className="btn btn-sm border border-white/25 bg-white/5 text-white hover:bg-white/10" disabled={busy} onClick={download}><Download size={16} /> {t("download")}</button>
          </div>
          <p className="mt-3 text-xs text-white/50">{t("note")}</p>
        </div>
      </div>
    </section>
  );
}
