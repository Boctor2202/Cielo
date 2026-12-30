/* eslint-disable @next/next/no-img-element */
/* The devices of the home page, drawn in CSS (not Apple's artwork) around real screenshots of Geardown.
 * Each one is a size container: every bezel, button and island is a share of its width. */

export function Phone({ src, alt, className = "", priority = false }: { src: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <div className={`h3-phone ${className}`}>
      <div className="h3-phone-body">
        {["mute", "up", "down", "power", "camera"].map((b) => (
          <i key={b} aria-hidden className={`h3-key h3-key-${b}`} />
        ))}
        <div className="h3-phone-rim">
          <div className="h3-phone-bezel">
            <img src={src} alt={alt} width={660} height={1434} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
            <span aria-hidden className="h3-glass"><i className="h3-sweep" /></span>
            <span aria-hidden className="h3-island" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The 2026 MacBook Pro, space black: thin bezel, the Dynamic Island in the menu bar, the lip of the base. */
export function MacBook({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="h3-mac">
      <div className="h3-mac-lid">
        <div className="h3-mac-screen">
          <div aria-hidden className="h3-mac-bar"><i /></div>
          <img src={src} alt={alt} width={1920} height={1200} loading="lazy" decoding="async" />
          <span aria-hidden className="h3-glass"><i className="h3-sweep" /></span>
        </div>
      </div>
      <div aria-hidden className="h3-mac-base"><i /></div>
    </div>
  );
}
