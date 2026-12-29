"use client";

import { useEffect, useRef } from "react";

/**
 * The home page's sky: day, then dusk, then night as the page scrolls, behind every section.
 * The backdrop is sticky inside this wrapper only, so the header and the footer keep their own background.
 * Sections mark where dusk and night start with data-sky="dusk" and data-sky="night".
 */
export function SkyShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const dusk = useRef<HTMLDivElement>(null);
  const night = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const seg = (v: number, a: number, b: number) =>
      Math.min(1, Math.max(0, (v - a) / (b - a)));
    const at = (name: string) => {
      const m = el.querySelector<HTMLElement>(`[data-sky="${name}"]`);
      return m ? m.getBoundingClientRect().top + window.scrollY : Infinity;
    };
    let raf = 0;
    const floats = Array.from(el.querySelectorAll<HTMLElement>("[data-float]"));
    const frame = () => {
      raf = 0;
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (dusk.current)
        dusk.current.style.opacity = String(
          seg(y, at("dusk") - vh * 1.2, at("dusk") - vh * 0.2),
        );
      if (night.current)
        night.current.style.opacity = String(
          seg(y, at("night") - vh * 1.3, at("night") - vh * 0.3),
        );
      if (!reduce) {
        for (const f of floats) {
          const r = f.getBoundingClientRect();
          const p = Math.max(
            -1,
            Math.min(1, (r.top + r.height / 2 - vh / 2) / vh),
          ); // -1 … 1 around the middle of the screen
          const dir = Number(f.dataset.float || 1);
          f.style.transform = `translateY(${(p * -40).toFixed(1)}px) rotate(${(p * 2 * dir).toFixed(2)}deg)`;
        }
      }
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    frame();
    // dusk and night are below: fetched once the page is loaded (or at the first scroll), so the day sky comes first
    const skies = () => {
      for (const [r, name] of [[dusk, "dusk"], [night, "night"]] as const)
        if (r.current && !r.current.style.backgroundImage)
          r.current.style.backgroundImage = `image-set(url(/immersive/sky/${name}-1200.webp) 1x, url(/immersive/sky/${name}-2400.webp) 2x)`;
    };
    if (document.readyState === "complete") skies();
    else window.addEventListener("load", skies, { once: true });
    window.addEventListener("scroll", skies, { once: true, passive: true });
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);

    // sections rise into view once
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    el.querySelectorAll(".sky-rv").forEach((n) => io.observe(n));
    return () => {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("scroll", skies);
      window.removeEventListener("load", skies);
      window.removeEventListener("resize", ask);
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const layer = "absolute inset-0 bg-cover bg-center";
  return (
    <div
      ref={root}
      className={`sky-home relative isolate overflow-x-clip text-white ${className}`}
    >
      {/* the sky stays within this wrapper (absolute, full height), and sticks to the screen inside it: it never
          runs over the footer */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div
            className={layer}
            style={{
              backgroundImage:
                "image-set(url(/immersive/sky/day-1200.webp) 1x, url(/immersive/sky/day-2400.webp) 2x)",
            }}
          />
          <div
            ref={dusk}
            className={layer}
            style={{
              opacity: 0,
            }}
          />
          <div
            ref={night}
            className={layer}
            style={{
              opacity: 0,
            }}
          />
          {/* the text side stays readable */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,10,24,.55)_0%,rgba(4,10,24,.25)_55%,rgba(4,10,24,.1)_100%)]" />
        </div>
      </div>
      {children}
    </div>
  );
}
