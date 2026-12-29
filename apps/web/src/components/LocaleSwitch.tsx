"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { slugIn, slugKey } from "@/content/blog-slugs";

/** Each language in its own name. */
const NAMES: Record<string, string> = { en: "English", fr: "Français", es: "Español", de: "Deutsch" };

/**
 * The route template of a pathname. On the server the pathname of a page whose folder is translated (/features/x) comes
 * back as its internal path (/fonctionnalites/x), not as a template: linking to it would go through a redirect.
 */
function template(pathname: string) {
  const keys = Object.keys(routing.pathnames);
  if (keys.includes(pathname)) return pathname;
  return keys.find((k) => k.includes("[") && new RegExp(`^${k.replace(/\[[^\]]+\]/g, "[^/]+")}$`).test(pathname)) ?? pathname;
}

/**
 * The language menu: real links to the same page in each language, so it works without JavaScript and for search
 * engines (a <details> opens without script; the script only closes it on an outside click).
 */
export function LocaleSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = template(usePathname());
  const params = useParams();
  // an article has its own address in each language
  const paramsIn = (l: string) => (pathname === "/blog/[slug]" ? { ...params, slug: slugIn(slugKey(String(params.slug)), l) } : params);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <details ref={ref} className={`relative ${className}`}>
      <summary aria-label={t("language")} className="btn btn-ghost btn-sm !px-2 uppercase num list-none cursor-pointer [&::-webkit-details-marker]:hidden">
        {locale}
      </summary>
      <ul className="absolute right-0 z-50 mt-1 min-w-36 rounded-xl border bg-[var(--surface)] border-[var(--border)] p-1 shadow-xl">
        {routing.locales.map((l) => (
          <li key={l}>
            <Link
              // @ts-expect-error -- pathname and params come from the current route and are always compatible
              href={{ pathname, params: paramsIn(l) }}
              locale={l}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className={`block rounded-lg px-3 py-1.5 text-sm hover:bg-white/10 ${l === locale ? "font-semibold" : ""}`}
              onClick={() => ref.current && (ref.current.open = false)}
            >
              {NAMES[l] ?? l}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
