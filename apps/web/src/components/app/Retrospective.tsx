"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Download, Play, Share2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { localStore } from "@/lib/db";
import { loadAirports } from "@/lib/airports";
import { yearReview, yearReviewFragment, type Flight, type Pilot } from "@cielo/core";

const YEAR = 2026;
/** shown until the end of January, then the card goes away */
const UNTIL = Date.UTC(YEAR + 1, 1, 1);
const KEY = `retrospective${YEAR}Dismissed`;

/**
 * « Retrospective 2026 »: the pilot's own year-in-review video, rendered by us and kept in their folder of the
 * private "retrospectives" bucket. Shown on the Overview when the pilot has one, to watch, download and share.
 * Every other pilot with flights in the year gets the same reel played live from their own logbook
 * (geardown.app/retro/, numbers in the URL fragment, which never leaves the browser).
 * `row`: the way back to it, a line always in the statistics, even hidden here or past January.
 */
export function Retrospective({ className = "", row = false }: { className?: string; row?: boolean }) {
  const t = useTranslations("app.retro");
  const [urls, setUrls] = useState<{ video: string; cover: string } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const locale = useLocale();
  /** the live reel's address: what everyone watches, always up to date; the rendered video is the file to share */
  const [live, setLive] = useState<string | null>(null);

  useEffect(() => {
    if (!row && Date.now() > UNTIL) return;
    let live = true;
    void (async () => {
      if (!row && (await localStore.getMeta(KEY))) return;
      const db = supabase();
      const uid = db && (await db.auth.getSession()).data.session?.user.id;
      if (db && uid) {
        const { data } = await db.storage.from("retrospectives").createSignedUrls([`${uid}/${YEAR}.mp4`, `${uid}/${YEAR}.jpg`], 7 * 24 * 3600).catch(() => ({ data: null }));
        const [v, c] = data ?? [];
        if (v?.signedUrl && c?.signedUrl) {
          if (live) setUrls({ video: v.signedUrl, cover: c.signedUrl });
        }
      }
      // the reel played live from the logbook, as soon as there is a flight in the year
      const [flights, pilots, idx] = await Promise.all([localStore.all("flights") as Promise<Flight[]>, localStore.all("pilots") as Promise<Pilot[]>, loadAirports().catch(() => null)]);
      const me = (uid && pilots.find((p) => p.id === uid)) || pilots[0];
      const r = yearReview(flights, YEAR, (c) => {
        const a = idx?.get(c);
        return a ? [a.lat, a.lon] : undefined;
      }, { locale, name: me?.fullName, country: (c) => idx?.get(c)?.country, timezone: (c) => idx?.get(c)?.timezone });
      if (live && r) setLive(`/retro/${YEAR}.html?play#${yearReviewFragment(r)}`);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [locale, row]);
  if (row)
    return live ? (
      <div className={`card flex items-center gap-1 pr-2 transition hover:border-accent/50 ${className}`}>
      <a href={live} target="_blank" rel="noopener" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--accent)] text-[#07111F]"><Play size={16} fill="currentColor" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t("kicker")}</span>
          <span className="block text-xs text-muted">{t("title")}</span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
      </a>
      <a href={saveUrl(live)} target="_blank" rel="noopener" data-coach="stats.retro" aria-label={t("saveLive")} title={t("saveLive")} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-accent hover:bg-white/5"><Download size={18} aria-hidden /></a>
      </div>
    ) : null;
  if (live && !urls) return <LiveCard src={live} className={className} onHide={() => {
    setLive(null);
    void localStore.setMeta(KEY, new Date().toISOString());
  }} />;
  if (!urls) return null;

  /** a signed link only lives for a while and the page can stay open for days: a fresh one each time it is used */
  const freshVideo = async () => {
    const db = supabase();
    const uid = db && (await db.auth.getSession()).data.session?.user.id;
    const { data } = db && uid ? await db.storage.from("retrospectives").createSignedUrl(`${uid}/${YEAR}.mp4`, 3600) : { data: null };
    return data?.signedUrl ?? urls.video;
  };
  const play = async () => {
    if (live) return void window.open(live, "_blank", "noopener");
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

/** The same page, which then makes the MP4 in the browser and offers to save or share it. */
const saveUrl = (src: string) => src.replace("?play#", "?play&save#");

/**
 * The reel played live from the pilot's own numbers: a tile on the Overview that opens it full screen in a new tab
 * (the site refuses to be framed, so no overlay).
 */
function LiveCard({ src, className, onHide }: { src: string; className: string; onHide: () => void }) {
  const t = useTranslations("app.retro");
  return (
    <section className={`relative overflow-hidden rounded-2xl border border-[color:var(--accent)]/35 bg-[#07111F] p-4 text-white sm:p-5 ${className}`} aria-labelledby="retro-title">
      <button type="button" onClick={onHide} aria-label={t("hide")} title={t("hide")} className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-md text-white/60 hover:bg-white/10"><X size={15} /></button>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <a href={src} target="_blank" rel="noopener" aria-label={t("play")} className="group relative mx-auto grid aspect-[9/16] w-44 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(circle_at_50%_35%,rgba(34,197,94,.28),transparent_65%),#0B1A2E] sm:mx-0 sm:w-40">
          <span className="absolute top-7 font-display text-4xl font-extrabold tracking-tight">20<span className="text-[color:var(--accent)]">{String(YEAR).slice(2)}</span></span>
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[color:var(--accent)] text-[#07111F] shadow-lg transition group-hover:scale-105"><Play size={26} fill="currentColor" /></span>
        </a>
        <div className="min-w-0 flex-1 pr-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--accent)]">{t("kicker")}</p>
          <h2 id="retro-title" className="mt-1 font-display text-2xl font-bold">{t("title")}</h2>
          <p className="mt-1 text-sm text-white/70">{t("textLive")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={src} target="_blank" rel="noopener" className="btn btn-primary btn-sm"><Play size={16} /> {t("play")}</a>
            <a href={saveUrl(src)} target="_blank" rel="noopener" className="btn btn-sm border border-white/25 bg-white/5 text-white hover:bg-white/10"><Download size={16} /> {t("saveLive")}</a>
          </div>
          <p className="mt-3 text-xs text-white/50">{t("noteLive")}</p>
        </div>
      </div>
    </section>
  );
}
