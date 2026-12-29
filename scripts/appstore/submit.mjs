// Chooses a build for the App Store version being prepared and, with --submit, sends the version to App Review.
// node scripts/appstore/submit.mjs --version=1.1 --build=26 [--submit]
// Same secrets as listing.mjs: ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY. The release type of the version is left as it is.
import { createPrivateKey, sign } from "node:crypto";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const VERSION = arg("version");
const BUILD = arg("build");
const SUBMIT = process.argv.includes("--submit");
if (!VERSION || !BUILD) throw new Error("--version and --build are required");

const key = createPrivateKey(process.env.ASC_PRIVATE_KEY.replace(/\\n/g, "\n"));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" })}.${b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" })}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}
async function api(method, path, data) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, { method, headers: { Authorization: `Bearer ${jwt()}`, "Content-Type": "application/json" }, body: data ? JSON.stringify({ data }) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}
const state = (v) => v.attributes.appStoreState ?? v.attributes.appVersionState;

const [app] = (await api("GET", "/v1/apps?filter[bundleId]=app.geardown.logbook")).data;
const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${VERSION}`)).data[0];
if (!version || !["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED"].includes(state(version))) throw new Error(`Version ${VERSION}: ${version ? state(version) : "not found"}, nothing done`);
const build = (await api("GET", `/v1/builds?filter[app]=${app.id}&filter[version]=${BUILD}&filter[preReleaseVersion.version]=${VERSION}`)).data[0];
if (build?.attributes.processingState !== "VALID") throw new Error(`Build ${VERSION} (${BUILD}): ${build?.attributes.processingState ?? "not found"}, nothing done`);
await api("PATCH", `/v1/appStoreVersions/${version.id}/relationships/build`, { type: "builds", id: build.id });
console.log(`Build ${BUILD} chosen for ${VERSION}`);

/** What's new in 1.2 for the languages listing.mjs holds no text for: a new version starts with the text of the last one. */
const WHATS_NEW_VERSION = "1.2";
const WHATS_NEW = {
  "de-DE": `• Zehn Widgets: Gesamtzeit, letzte 90 Tage, nächster Dienst, nächste 7 Tage, verbleibende FTL-Stunden, Fristen, letzter Flug, Monat für Monat und Kurzbefehle
• Mehrere davon auch für den Sperrbildschirm
• Flugtag: Ihr Dienst auf dem Sperrbildschirm und in der Dynamic Island, ab einer Stunde vor der Meldezeit (Max-Abo)
• Crew: Notieren Sie, mit wem Sie geflogen sind, und sehen Sie Ihre Stunden je Kollege
• Statistik: PIC, SIC, Dual und Cross-Country je Flugzeugmuster
• Flugzeuge: Angaben bearbeiten, mit Foto
• Der Import liest MyFlightbook-Exporte`,
  "es-ES": `• Diez widgets: tiempo total, últimos 90 días, próximo servicio, próximos 7 días, horas FTL restantes, vencimientos, último vuelo, mes a mes y accesos directos
• Varios también para la pantalla bloqueada
• Día de vuelo: su servicio en la pantalla bloqueada y en la Dynamic Island, desde una hora antes de la presentación (plan Max)
• Tripulación: anote con quién ha volado y vea sus horas con cada compañero
• Estadísticas: PIC, SIC, doble mando y travesía para cada tipo de avión
• Aviones: edite la ficha de un avión, con su foto
• La importación lee las exportaciones de MyFlightbook`,
};
for (const l of (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data) {
  const { locale, whatsNew, description } = l.attributes;
  if (WHATS_NEW[locale] && (!whatsNew || VERSION === WHATS_NEW_VERSION) && whatsNew !== WHATS_NEW[locale]) {
    await api("PATCH", `/v1/appStoreVersionLocalizations/${l.id}`, { type: "appStoreVersionLocalizations", id: l.id, attributes: { whatsNew: WHATS_NEW[locale] } });
    console.log(`${locale}: what's new set`);
  }
  console.log(`${locale}: days mentioned: ${(description ?? "").match(/[^.\n]*\b(?:7|30)[ -]?(?:Tag|día|day|jour)[^.\n]*/gi)?.join(" | ") ?? "none"}`);
}

if (SUBMIT) {
  // a submission left open is only reused when it is empty or holds this version alone
  const open = (await api("GET", `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES`)).data;
  for (const s of open) console.log(`Open submission ${s.id}: ${s.attributes.state}`);
  if (open.some((s) => s.attributes.state !== "READY_FOR_REVIEW")) throw new Error("Another submission is under way, nothing sent");
  const sub = open[0] ?? (await api("POST", "/v1/reviewSubmissions", { type: "reviewSubmissions", attributes: { platform: "IOS" }, relationships: { app: { data: { type: "apps", id: app.id } } } })).data;
  const items = (await api("GET", `/v1/reviewSubmissions/${sub.id}/items?include=appStoreVersion`)).data;
  const mine = items.filter((i) => i.relationships?.appStoreVersion?.data?.id === version.id);
  if (items.length > mine.length) throw new Error("The open submission holds other items: look at it in App Store Connect");
  if (!mine.length) await api("POST", "/v1/reviewSubmissionItems", { type: "reviewSubmissionItems", relationships: { reviewSubmission: { data: { type: "reviewSubmissions", id: sub.id } }, appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } });
  const sent = (await api("PATCH", `/v1/reviewSubmissions/${sub.id}`, { type: "reviewSubmissions", id: sub.id, attributes: { submitted: true } })).data;
  console.log(`Submission: ${sent.attributes.state}, ${sent.attributes.submittedDate ?? ""}`);
}
const after = (await api("GET", `/v1/appStoreVersions/${version.id}`)).data;
console.log(`Version ${VERSION}: ${state(after)}, release ${after.attributes.releaseType}`);
