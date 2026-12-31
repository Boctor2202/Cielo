"use client";

import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FEATURE_GROUPS, FEATURE_ICONS, FEATURE_SLUGS } from "@/content/features";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import { LocaleSwitch } from "../LocaleSwitch";

export function Header() {
  const t = useTranslations("nav");
  const f = useTranslations("features");
  // the "pilot logbook" landing page is a sky that turns to night, the sign-up wears it too: their header stays dark in
  // light mode. The home page is white: its header stays light, and the theme switch has nothing to do there.
  const path = usePathname();
  const sky = ["/pilot-logbook", "/inscription"].includes(path);
  // the home page and the ads landing are black, with no theme switch
  const home = path === "/" || path === "/pilot-logbook";
  // on a phone the trial button stays in sight at the top of every page, except where the pilot signs up or in
  const trial = path !== "/inscription" && path !== "/connexion";
  const [open, setOpen] = useState(false);
  // the features menu: opened by hovering or clicking "Features", closed by leaving it, Escape or a click elsewhere
  const [menu, setMenu] = useState(false);
  const [mobileFeatures, setMobileFeatures] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const leave = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const click = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setMenu(false);
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousedown", click);
    };
  }, [menu]);
  const show = () => {
    clearTimeout(leave.current);
    setMenu(true);
  };
  const hide = () => {
    clearTimeout(leave.current);
    leave.current = setTimeout(() => setMenu(false), 160);
  };
  const featureHref = (k: keyof typeof FEATURE_SLUGS) => ({ pathname: "/fonctionnalites/[slug]" as const, params: { slug: FEATURE_SLUGS[k] } });
  const links = [
    { href: "/tarifs", label: t("pricing") },
    { href: "/compagnies", label: t("airlines") },
    { href: "/blog", label: t("blog") },
  ] as const;
  return (
    <header data-theme={sky || home ? "dark" : undefined} className={`sticky top-0 z-40 border-b border-border/70 text-text ${home ? "bg-black" : "glass"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label="Geardown">
          <Logo className="max-[380px]:text-[17px]! text-[21px]! md:text-[17px]! lg:text-[25px]!" />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          <div ref={box} className="relative" onMouseEnter={show} onMouseLeave={hide}>
            <button
              type="button"
              aria-expanded={menu}
              aria-controls="features-menu"
              onClick={() => setMenu((v) => !v)}
              className={`flex items-center gap-1 rounded-md px-3 py-2 text-[15px] font-medium transition-colors duration-200 hover:bg-surface hover:text-text ${menu ? "bg-surface text-text" : "text-muted"}`}
            >
              {t("features")}
              <ChevronDown size={15} className={`transition-transform duration-200 ${menu ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {menu && (
              <div id="features-menu" className="absolute left-1/2 top-full z-50 w-[min(860px,calc(100vw-2rem))] -translate-x-[38%] pt-3">
                <div className="rounded-2xl border border-border bg-bg p-6 text-text shadow-[0_30px_80px_-20px_rgba(2,6,23,.45)]">
                  <div className="grid grid-cols-3 gap-6">
                    {FEATURE_GROUPS.map((g) => (
                      <div key={g.key}>
                        <p className="px-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{f(`groups.${g.key}`)}</p>
                        <ul className="mt-2">
                          {g.items.map((k) => {
                            const Icon = FEATURE_ICONS[k];
                            return (
                              <li key={k}>
                                <Link href={featureHref(k)} onClick={() => setMenu(false)} className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14.5px] font-medium transition-colors duration-150 hover:bg-surface">
                                  <Icon size={17} className="shrink-0 text-accent" aria-hidden />
                                  {f(`items.${k}.menu`)}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <Link href="/fonctionnalites" onClick={() => setMenu(false)} className="mt-5 flex items-center gap-1 border-t border-border px-2 pt-4 text-sm font-semibold text-accent">
                    {f("all")} <ArrowRight size={14} aria-hidden />
                  </Link>
                </div>
              </div>
            )}
          </div>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-[15px] font-medium text-muted transition-colors duration-200 hover:bg-surface hover:text-text">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-1 md:flex">
          <LocaleSwitch />
          {!home && <ThemeToggle />}
          <Link href="/connexion" className="btn btn-ghost">
            {t("login")}
          </Link>
          <Link href="/inscription" className="btn btn-primary">
            {t("trial")}
          </Link>
        </div>
        <div className="flex items-center gap-1 md:hidden">
          {trial && (
            <Link href="/inscription" className="btn btn-primary !px-3 text-sm max-[400px]:!px-2.5 max-[350px]:!hidden">
              {t("trial")}
            </Link>
          )}
          <button type="button" className="btn btn-ghost !px-2" aria-label={t("menu")} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-border bg-bg px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Mobile">
            <button type="button" aria-expanded={mobileFeatures} onClick={() => setMobileFeatures((v) => !v)} className="flex items-center justify-between border-b border-border/60 py-3 text-left text-base font-medium">
              {t("features")}
              <ChevronDown size={18} className={`transition-transform duration-200 ${mobileFeatures ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {mobileFeatures && (
              <div className="border-b border-border/60 pb-3">
                {FEATURE_GROUPS.map((g) => (
                  <div key={g.key} className="mt-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{f(`groups.${g.key}`)}</p>
                    <ul className="mt-1">
                      {g.items.map((k) => {
                        const Icon = FEATURE_ICONS[k];
                        return (
                          <li key={k}>
                            <Link href={featureHref(k)} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2.5 text-[15px]">
                              <Icon size={17} className="shrink-0 text-accent" aria-hidden />
                              {f(`items.${k}.menu`)}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
                <Link href="/fonctionnalites" onClick={() => setOpen(false)} className="mt-2 flex min-h-11 items-center gap-1 text-sm font-semibold text-accent">
                  {f("all")} <ArrowRight size={14} aria-hidden />
                </Link>
              </div>
            )}
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b border-border/60 py-3 text-base font-medium">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex items-center gap-2">
            <Link href="/connexion" className="btn btn-secondary flex-1" onClick={() => setOpen(false)}>
              {t("login")}
            </Link>
            <Link href="/inscription" className="btn btn-primary flex-1" onClick={() => setOpen(false)}>
              {t("trial")}
            </Link>
            <LocaleSwitch />
            {!home && <ThemeToggle />}
          </div>
        </div>
      )}
    </header>
  );
}
