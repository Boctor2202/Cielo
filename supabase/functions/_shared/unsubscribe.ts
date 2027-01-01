// The link in the getting-started e-mails that turns them off without signing in: the pilot's id and a signature
// of it (HMAC-SHA256), so nobody can unsubscribe someone else. The key is derived from the service role key, which
// every function already holds: no extra secret to keep (rotating that key only ends the links already sent).

const enc = new TextEncoder();

async function key(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(`geardown-unsubscribe:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

function b64url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function unsubscribeToken(secret: string, pilotId: string): Promise<string> {
  return b64url(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(pilotId))).slice(0, 32);
}

export async function validUnsubscribeToken(secret: string, pilotId: string, token: string): Promise<boolean> {
  const want = await unsubscribeToken(secret, pilotId);
  if (token.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

/** What a link stops: the tips and trial reminders, or the document alerts (licence, medical). */
export type EmailKind = "tips" | "documents";

/** one-click unsubscribe in the mail app (RFC 8058), asked by Gmail and Yahoo */
export const unsubscribeHeaders = (url: string) => ({ "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });

/** The link to put in an e-mail (GET opens a confirmation page; mail apps POST to it for one-click unsubscribe). */
export async function unsubscribeUrl(functionsUrl: string, secret: string, pilotId: string, locale: string, kind: EmailKind = "tips"): Promise<string> {
  const q = new URLSearchParams({ u: pilotId, t: await unsubscribeToken(secret, pilotId), l: locale });
  if (kind !== "tips") q.set("k", kind);
  return `${functionsUrl}/email-unsubscribe?${q}`;
}
