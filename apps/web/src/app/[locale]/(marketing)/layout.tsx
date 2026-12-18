import { setRequestLocale } from "next-intl/server";
import { Header } from "@/components/marketing/Header";
import { Footer } from "@/components/marketing/Footer";
import { VisitBeacon } from "@/components/marketing/VisitBeacon";
import type { Metadata } from "next";

// Safari on iPhone shows Apple's banner to open or get the app (Instagram's own browser does not: see IosAppCta)
export const metadata: Metadata = { itunes: { appId: "6835045024" } };

export default async function MarketingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    // .site: marketing pages only (touch targets of at least 44 px on phones, see globals.css)
    <div className="site">
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <VisitBeacon />
    </div>
  );
}
