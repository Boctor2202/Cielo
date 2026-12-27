"use client";

import { CalendarX, CreditCard, Download, ExternalLink, LogOut, NotebookPen, Palette, RefreshCw, ShieldCheck, Trash2, Upload, UserRound } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { LookCard } from "@/components/app/LookCard";
import { CoachCard } from "@/components/app/Coach";
import { AccountCard } from "@/components/app/AccountCard";
import { EmailPrefsCard } from "@/components/app/EmailPrefsCard";
import { useSubscriptionStatus } from "@/lib/subscriptionStatus";
import { AirportInput } from "@/components/app/AirportInput";
import { Suspense, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { REGULATORS, regulatorById, PILOT_FUNCTIONS, type Pilot } from "@cielo/core";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Card, Field, Modal, PageTitle, Segmented, useToast } from "@/components/app/ui";
import { useFlights, usePilot, useTable } from "@/lib/hooks";
import { exportEverything } from "@/lib/exportEverything";
import { useAccess } from "@/lib/access";
import { Link } from "@/i18n/navigation";
import { useAirports } from "@/lib/airports";
import { deleteAllFlights, deleteAllLocal, exportAll, importAll, updatePilot } from "@/lib/repo";
import { downloadBlob } from "@/lib/download";
import { useCloud } from "@/lib/cloud";
import { SITE } from "@/config/site";

type Section = "account" | "subscription" | "entry" | "display" | "data";
const SECTIONS: { id: Section; icon: typeof UserRound }[] = [
  { id: "account", icon: UserRound },
  { id: "subscription", icon: CreditCard },
  { id: "entry", icon: NotebookPen },
  { id: "display", icon: Palette },
  { id: "data", icon: ShieldCheck },
];
const SECTION_LABEL = { account: "secAccount", subscription: "subscription", entry: "secEntry", display: "secDisplay", data: "data" } as const;

/** The page reads its section from the address (?s=), which Next.js asks to wrap in a Suspense boundary. */
export default function SettingsRoute() {
  return (
    <Suspense fallback={<p className="text-muted">…</p>}>
      <SettingsPage />
    </Suspense>
  );
}

function SettingsPage() {
  const t = useTranslations("app.settings");
  const params = useSearchParams();
  const asked = params.get("s") as Section | null;
  const section: Section = asked && asked in SECTION_LABEL ? asked : "account";
  const go = (id: Section) => window.history.replaceState(null, "", `${window.location.pathname}?s=${id}`);
  const tc = useTranslations("common");
  const tfn = useTranslations("app.functions");
  const tfw = useTranslations("app.frameworks");
  const tp = useTranslations("app.plans");
  const tpr = useTranslations("pricing");
  const tn = useTranslations("app.nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const pilot = usePilot();
  const access = useAccess();
  const airports = useAirports();
  const cloud = useCloud();
  const { toast, toastNode } = useToast();
  const [interval, setInterval] = useState<"monthly" | "yearly">("yearly");
  const subStatus = useSubscriptionStatus();
  const [v, setV] = useState<Pilot | null>(null);
  // on a phone the menu scrolls sideways: keep the open section in sight
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2;
  }, [section, !!v]);
  const [delOpen, setDelOpen] = useState(false);
  const [delFlightsOpen, setDelFlightsOpen] = useState(false);
  const [flightsWord, setFlightsWord] = useState("");
  const [deletingFlights, setDeletingFlights] = useState(false);
  // the reset is offered only once the archive (PDF, CSV and JSON of the whole logbook) has been downloaded
  const [archived, setArchived] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [word, setWord] = useState("");
  const [exportingAll, setExportingAll] = useState(false);
  const allFlights = useFlights();
  const allBalances = useTable("opening_balances");
  useEffect(() => {
    if (pilot && !v) setV(pilot);
  }, [pilot, v]);
  if (!v) return <p className="text-muted">…</p>;

  const patch = async (p: Partial<Pilot>) => {
    setV({ ...v, ...p });
    await updatePilot(p);
  };

  // a card subscription running: another plan is a change in the Stripe space, never a second subscription
  const stripeActive = !!pilot && pilot.subscriptionSource === "stripe" && !!pilot.subscriptionTier && pilot.subscriptionTier !== "free" && (!pilot.subscriptionExpiresAt || pilot.subscriptionExpiresAt > new Date().toISOString());
  /** The Stripe customer portal: change plan, update the card, invoices, cancel. */
  async function manage() {
    try {
      const { url } = await cloud.invoke<{ url: string }>("create-portal-session", { returnPath: `/${locale}/app/parametres` });
      window.location.href = url;
    } catch (e) {
      // the function answers 404 when the pilot has no card subscription (App Store, Google Play or none)
      const status = (e as { context?: { status?: number } })?.context?.status;
      toast(status === 404 ? t("manageNone") : t("manageUnavailable"));
    }
  }

  async function checkout(plan: "basic" | "premium", interval: "monthly" | "yearly" = "monthly") {
    try {
      const { url } = await cloud.invoke<{ url: string }>("create-checkout-session", { plan, interval, returnPath: `/${locale}/app/parametres` });
      window.location.assign(url);
    } catch (e) {
      // payments not open yet (Stripe not configured) or temporarily unreachable
      console.warn("checkout", e);
      toast(t("checkoutUnavailable"));
    }
  }

  return (
    <>
      <PageTitle title={t("title")} />
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* the kinds of settings, each on its own page (they were all piled on one) */}
        <nav ref={navRef} aria-label={t("title")} className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-4 lg:flex-col lg:self-start lg:overflow-visible">
          {SECTIONS.map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => go(id)}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition ${section === id ? "bg-accent/15 font-semibold text-accent" : "text-muted hover:bg-surface-2 hover:text-[var(--text)]"}`}>
              <Icon size={16} /> {t(SECTION_LABEL[id])}
            </button>
          ))}
        </nav>
        <div className="grid min-w-0 content-start gap-5">
          {section === "account" && (
            <>
        <Card title={t("profile")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("fullName")}><input className="input" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} onBlur={() => patch({ fullName: v.fullName })} /></Field>
            <Field label={t("email")}><input className="input" type="email" value={cloud.session?.user.email ?? v.email} disabled={!!cloud.session} onChange={(e) => setV({ ...v, email: e.target.value })} onBlur={() => patch({ email: v.email })} /></Field>
            <Field label={t("licenceNumber")}><input className="input num" value={v.licenceNumber ?? ""} onChange={(e) => setV({ ...v, licenceNumber: e.target.value })} onBlur={() => patch({ licenceNumber: v.licenceNumber })} /></Field>
            <AirportInput
              label={t("homeBase")}
              value={v.homeBaseIcao ?? ""}
              onChange={(x) => {
                setV({ ...v, homeBaseIcao: x });
                // saved once it is a known aerodrome (picked from the list or typed in full), or cleared
                if (!x || airports?.get(x)?.icao === x) patch({ homeBaseIcao: x || undefined });
              }}
            />
          </div>
        </Card>

        <AccountCard />
        <Card title={t("storage")}>
          <p className="text-sm text-muted">{cloud.session ? t("storageCloud", { email: cloud.session.user.email ?? "" }) : cloud.enabled ? t("storageSignedOut") : t("storageLocal")}</p>
          {cloud.session && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={cloud.syncNow} disabled={cloud.syncing}><RefreshCw size={14} className={cloud.syncing ? "animate-spin" : ""} /> {t("syncNow")}</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void cloud.signOut()}><LogOut size={14} /> {tn("signOut")}</button>
              {cloud.lastSync && <p className="w-full text-xs text-muted">{cloud.lastSync.finishedAt.slice(0, 16).replace("T", " ")} UTC {cloud.lastSync.ok ? "✓" : `· ${cloud.lastSync.errors.length} erreur(s)`}</p>}
            </div>
          )}
        </Card>
        <EmailPrefsCard />

            </>
          )}
          {section === "subscription" && (
            <>
        <Card title={t("subscription")}>
          {/* the plan actually granted now (server tier once signed in, demo or nothing otherwise) */}
          <p className="text-sm">
            {t("currentPlan", { plan: access.demo ? t("demoPlan", { days: access.daysLeft ?? 0 }) : access.trial ? t("trialPlan", { days: access.daysLeft ?? 0 }) : access.plan ? tp(access.plan) : tp("free") })}
            {!access.demo && access.plan && v.subscriptionExpiresAt && <span className="text-muted"> · {t("until", { date: new Date(v.subscriptionExpiresAt).toLocaleDateString(locale) })}</span>}
          </p>
          {!cloud.enabled ? (
            <p className="mt-3 text-sm text-muted">{t("cloudOff")}</p>
          ) : !cloud.session ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-muted">{t("signedOut")}</p>
              <Link href="/connexion" className="btn btn-primary btn-sm">{tn("signIn")}</Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {/* an active subscription: change plan, card or cancel where it was taken */}
              {subStatus?.cancelled && subStatus.endsAt && (
                <div className="flex items-start gap-2.5 rounded-xl border border-caution/40 bg-caution/10 p-3 text-sm">
                  <CalendarX size={16} className="mt-0.5 shrink-0 text-caution" />
                  <span>
                    <span className="block font-semibold">{t("cancelledTitle", { date: new Date(subStatus.endsAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) })}</span>
                    <span className="block text-muted">{t("cancelledHint")}</span>
                  </span>
                </div>
              )}
              {v.subscriptionTier && v.subscriptionTier !== "free" && v.subscriptionSource ? (
                <div className="rounded-xl border border-border bg-surface-2/50 p-3">
                  {v.subscriptionSource === "stripe" ? (
                    <>
                      <p className="text-sm">{t("manageStripe")}</p>
                      <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => void manage()}>
                        <CreditCard size={14} /> {t("manageButton")}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm">{v.subscriptionSource === "apple" ? t("manageApple") : t("manageGoogle")}</p>
                      <a
                        className="btn btn-secondary btn-sm mt-2"
                        href={v.subscriptionSource === "apple" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions"}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={14} /> {t("manageStore")}
                      </a>
                    </>
                  )}
                </div>
              ) : null}
              <p className="text-xs text-muted">{tpr("trialNote")}</p>
              <Segmented
                value={interval}
                onChange={(x) => setInterval(x)}
                options={[
                  { value: "monthly", label: tpr("monthly") },
                  { value: "yearly", label: `${tpr("yearly")} · ${tpr("twoMonthsFree")}` },
                ]}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                {(["basic", "premium"] as const).map((p) => (
                  <button key={p} type="button" className={`btn ${p === "premium" ? "btn-primary" : "btn-secondary"}`} disabled={v.subscriptionTier === p} onClick={() => (stripeActive ? void manage() : checkout(p, interval))}>
                    {tp(p)} · {(SITE.pricing[p][interval] ?? SITE.pricing[p].yearly).toLocaleString(locale, { minimumFractionDigits: 2 })} €{interval === "yearly" || !SITE.pricing[p].monthly ? tpr("perYear") : tpr("perMonth")}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

            </>
          )}
          {section === "entry" && (
            <>
        <Card title={t("secEntry")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("authority")} hint={regulatorById(v.authority)?.basis ?? tfw(v.regulatoryFramework)}>
              {/* the authority sets the rule family (logbook layout, recency rules) the app applies */}
              <select
                className="input"
                value={v.authority ?? v.regulatoryFramework}
                onChange={(e) => {
                  const r = regulatorById(e.target.value);
                  if (r) void patch({ authority: r.id, regulatoryFramework: r.framework });
                }}
              >
                {(["europe", "americas", "mena", "apac"] as const).map((g) => (
                  <optgroup key={g} label={t(`regions.${g}`)}>
                    {REGULATORS.filter((r) => r.region === g).map((r) => (
                      <option key={r.id} value={r.id}>{`${r.short} · ${r.name}`}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field label={t("defaultFunction")} hint={t("defaultFunctionHint")}>
              <select className="input" value={v.defaultFunction} onChange={(e) => patch({ defaultFunction: e.target.value as Pilot["defaultFunction"] })}>
                {PILOT_FUNCTIONS.map((f) => <option key={f} value={f}>{tfn(f)}</option>)}
              </select>
            </Field>
            <Field label={t("defaultIfr")}>
              <select className="input" value={v.defaultIfr} onChange={(e) => patch({ defaultIfr: e.target.value as Pilot["defaultIfr"] })}>
                {(["ask", "always", "never"] as const).map((o) => <option key={o} value={o}>{t(`ifrOptions.${o}`)}</option>)}
              </select>
            </Field>
            <Field label={t("pilotFlying")}>
              <select className="input" value={v.defaultPilotFlying} onChange={(e) => patch({ defaultPilotFlying: e.target.value as Pilot["defaultPilotFlying"] })}>
                {(["always", "alternate", "never"] as const).map((o) => <option key={o} value={o}>{t(`pfOptions.${o}`)}</option>)}
              </select>
            </Field>
            <Field label={t("timeDisplay")}>
              <Segmented value={v.timeDisplay} onChange={(x) => patch({ timeDisplay: x })} options={[{ value: "hhmm", label: t("hhmm") }, { value: "decimal", label: t("decimal") }]} />
            </Field>
          </div>
        </Card>

            </>
          )}
          {section === "display" && (
            <>
        <Card title={t("language")}>
            <Field label={t("language")}>
              <Segmented
                value={locale}
                onChange={(l) => {
                  patch({ locale: l as Pilot["locale"] });
                  router.replace(pathname as "/app/parametres", { locale: l });
                }}
                options={[{ value: "fr", label: "Français" }, { value: "en", label: "English" }]}
              />
            </Field>
        </Card>
        <LookCard />
        <CoachCard />
            </>
          )}
          {section === "data" && (
            <>
        <Card title={t("data")}>
          <p className="mb-3 text-sm text-muted">{t("exportEverythingHint")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={exportingAll} onClick={async () => {
              setExportingAll(true);
              try {
                await exportEverything(allFlights ?? [], allBalances ?? [], v ?? undefined);
              } finally {
                setExportingAll(false);
              }
            }}>
              <Download size={16} /> {t("exportEverything")}
            </button>
            <button type="button" className="btn btn-secondary" onClick={async () => downloadBlob(JSON.stringify(await exportAll(), null, 2), `geardown-export-${new Date().toISOString().slice(0, 10)}.json`, "application/json")}>
              <Download size={16} /> {t("exportJson")}
            </button>
            <label className="btn btn-secondary">
              <Upload size={16} /> {t("importJson")}
              <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  await importAll(JSON.parse(await f.text()));
                  toast(t("restored"));
                } catch (err) {
                  toast(String((err as Error).message));
                }
              }} />
            </label>
            <button type="button" className="btn btn-secondary !text-red-300 border-red-400/40" disabled={!(allFlights ?? []).some((f) => !f.deletedAt)} onClick={() => (setFlightsWord(""), setArchived(false), setDelFlightsOpen(true))}><RefreshCw size={16} /> {t("deleteFlights")}</button>
            <button type="button" className="btn btn-danger" onClick={() => setDelOpen(true)}><Trash2 size={16} /> {t("deleteAll")}</button>
          </div>
        </Card>
            </>
          )}
        </div>
      </div>

      <Modal open={delFlightsOpen} onClose={() => setDelFlightsOpen(false)} title={t("deleteFlights")}>
        <p className="text-sm">{t("deleteFlightsConfirm", { count: (allFlights ?? []).filter((f) => !f.deletedAt).length })}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={archived ? "btn btn-secondary" : "btn btn-primary"}
            disabled={archiving}
            onClick={async () => {
              setArchiving(true);
              try {
                await exportEverything(allFlights ?? [], allBalances ?? [], pilot);
                setArchived(true);
              } catch (err) {
                toast(String((err as Error).message));
              } finally {
                setArchiving(false);
              }
            }}
          >
            <Download size={16} /> {t(archived ? "resetArchiveAgain" : "resetArchive")}
          </button>
          {archived ? <span className="text-sm text-accent">✓ {t("resetArchived")}</span> : null}
        </div>
        <input className="input mt-4" value={flightsWord} onChange={(e) => setFlightsWord(e.target.value)} placeholder={t("deleteWord")} aria-label={t("deleteWord")} disabled={!archived} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setDelFlightsOpen(false)}>{tc("cancel")}</button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!archived || flightsWord.trim().toUpperCase() !== t("deleteWord") || deletingFlights}
            onClick={async () => {
              setDeletingFlights(true);
              try {
                const n = await deleteAllFlights();
                setDelFlightsOpen(false);
                toast(t("deleteFlightsDone", { count: n }));
                if (cloud.session) void cloud.syncNow();
              } finally {
                setDeletingFlights(false);
              }
            }}
          >
            {t("resetAction")}
          </button>
        </div>
      </Modal>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title={t("deleteAll")}>
        <p className="text-sm">{t("deleteConfirm")}</p>
        <input className="input mt-4" value={word} onChange={(e) => setWord(e.target.value)} placeholder={t("deleteWord")} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setDelOpen(false)}>{tc("cancel")}</button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={word.trim().toUpperCase() !== t("deleteWord")}
            onClick={async () => {
              if (cloud.session) {
                await cloud.invoke("gdpr-delete", { confirm: "DELETE" });
                await cloud.signOut({ forget: true });
              }
              await deleteAllLocal();
              window.location.assign(`/${locale}`);
            }}
          >
            {tc("delete")}
          </button>
        </div>
      </Modal>
      {toastNode}
    </>
  );
}
