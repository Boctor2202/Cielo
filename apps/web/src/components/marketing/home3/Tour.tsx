"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

/** The page's first iPhone, placed right under the opening words. It then stays in the middle of the screen while the
 * page scrolls under it, and its screens swipe one after the other, each with its sentence. */
export function Tour({ steps, wordy = false }: { wordy?: boolean; steps: { title: string; text: string; src: string; alt: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  // -1 while the opening words are still there: the phone shows its first screen, with no sentence beside it
  const [step, setStep] = useState(-1);
  useEffect(() => {
    const on = () => {
      const el = box.current;
      if (!el) return;
      // 64px: the header the phone stops under
      const done = (64 - el.getBoundingClientRect().top) / (el.offsetHeight - window.innerHeight);
      setStep(done < -0.02 ? -1 : Math.floor(Math.min(0.999, Math.max(0, done)) * steps.length));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [steps.length]);
  const shown = Math.max(0, step);
  return (
    <div ref={box} className={wordy ? "h3-tour h3-wordy" : "h3-tour"} style={{ height: `${100 + steps.length * 40}vh` }}>
      <div className="h3-pin">
        <div className="h3-say">
          {steps.map((s, i) => (
            <div key={s.title} className={i === step ? "h3-on" : ""}>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
        <div className="h3-phone">
          <div className="h3-phone-body">
            {["mute", "up", "down", "power", "camera"].map((b) => (
              <i key={b} aria-hidden className={`h3-key h3-key-${b}`} />
            ))}
            <div className="h3-phone-rim">
              <div className="h3-phone-bezel">
                <div className="h3-screen">
                  <div className="h3-strip" style={{ transform: `translateX(${-shown * 100}%)` }}>
                    {steps.map((s, i) => (
                      <img key={s.src} src={s.src} alt={s.alt} aria-hidden={i !== shown} width={660} height={1434} loading={i ? "lazy" : "eager"} fetchPriority={i ? undefined : "high"} decoding="async" />
                    ))}
                  </div>
                </div>
                <span aria-hidden className="h3-glass"><i className="h3-sweep" /></span>
                <span aria-hidden className="h3-island" />
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden className="h3-dots">
          {steps.map((s, i) => <i key={s.title} className={i === shown ? "h3-on" : ""} />)}
        </div>
      </div>
    </div>
  );
}
