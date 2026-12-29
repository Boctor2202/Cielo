/**
 * Did this visit come from one of our Google ads? Read from the address of the page the visitor landed on and kept
 * in memory only: no cookie, nothing stored on the device, nothing sent to Google. It is lost when the page is
 * reloaded or left, so the count it feeds is a minimum. Visitors asking not to be tracked are never marked.
 */

/** Added to the sign-in return address, so the mark survives the trip to Apple or Google. */
export const AD_PARAM = "src=gads";

function fromAddress(): boolean {
  if (typeof window === "undefined") return false;
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
  if (n.globalPrivacyControl || n.doNotTrack === "1") return false;
  const q = new URLSearchParams(window.location.search);
  return q.has("gclid") || q.has("gbraid") || q.has("wbraid") || q.get("src") === "gads" || (q.get("utm_source") === "google" && q.get("utm_medium") === "cpc");
}

// read once, when the first page loads this module: later pages of the same visit no longer carry it
const fromAd = fromAddress();

/** "google_ads" when the visit came from an ad, else null. */
export const adSource = (): "google_ads" | null => (fromAd ? "google_ads" : null);
