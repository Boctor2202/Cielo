"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

/** One iPhone held in the middle of the screen while the page scrolls under it: each quarter of the way shows
 * another screen of the app with its sentence. */
export function Tour({ steps }: { steps: { title: string; text: string; src: string; alt: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = box.current;
      if (!el) return;
      const done = -el.getBoundingClientRect().top / (el.offsetHeight - window.innerHeight);
      setStep(Math.floor(Math.min(0.999, Math.max(0, done)) * steps.length));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [steps.length]);
  return (
    <div ref={box} className="h3-tour" style={{ height: `${steps.length * 105}vh` }}>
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
                {steps.map((s, i) => (
                  <img key={s.src} src={s.src} alt={i === step ? s.alt : ""} aria-hidden={i !== step} width={660} height={1434} loading="lazy" decoding="async" className={i === step ? "h3-on" : ""} />
                ))}
                <span aria-hidden className="h3-glass"><i className="h3-sweep" /></span>
                <span aria-hidden className="h3-island" />
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden className="h3-dots">
          {steps.map((s, i) => <i key={s.title} className={i === step ? "h3-on" : ""} />)}
        </div>
      </div>
    </div>
  );
}
