/**
 * What the home screen widgets need at Apple: the widget extension's App ID and the App Groups capability on both
 * App IDs. Shows what is there; --apply adds what is missing (nothing is ever removed).
 * The App Group itself, and choosing it on each App ID, is not offered by Apple's API: developer.apple.com only.
 */
import { createPrivateKey, sign } from "node:crypto";

const APP = "app.geardown.logbook";
const WIDGETS = `${APP}.widgets`;
const apply = process.argv.includes("--apply");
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
  if (!res.ok) throw new Error(`${method} ${path.split("?")[0]} → ${res.status} ${(JSON.parse(text || "{}").errors ?? []).map((e) => e.detail).join(" / ")}`);
  return text ? JSON.parse(text) : {};
}
const find = async (identifier) => (await api("GET", `/v1/bundleIds?filter[identifier]=${identifier}&limit=200`)).data.find((b) => b.attributes.identifier === identifier);
const capabilities = async (id) => (await api("GET", `/v1/bundleIds/${id}/bundleIdCapabilities`)).data;

for (const [identifier, name] of [[APP, "Geardown"], [WIDGETS, "Geardown Widgets"]]) {
  let b = await find(identifier);
  if (!b && apply && identifier === WIDGETS) {
    b = (await api("POST", "/v1/bundleIds", { type: "bundleIds", attributes: { identifier, name, platform: "IOS" } })).data;
    console.log(`→ ${identifier} created`);
  }
  if (!b) {
    console.log(`→ ${identifier}: missing`);
    continue;
  }
  let caps = await capabilities(b.id);
  if (apply && !caps.some((c) => c.attributes.capabilityType === "APP_GROUPS")) {
    await api("POST", "/v1/bundleIdCapabilities", { type: "bundleIdCapabilities", attributes: { capabilityType: "APP_GROUPS", settings: [] }, relationships: { bundleId: { data: { type: "bundleIds", id: b.id } } } });
    console.log(`→ ${identifier}: App Groups enabled`);
    caps = await capabilities(b.id);
  }
  console.log(`→ ${identifier} (${b.attributes.platform}): ${caps.map((c) => c.attributes.capabilityType + (c.attributes.settings?.length ? ` ${JSON.stringify(c.attributes.settings)}` : "")).join(", ")}`);
}

// the latest builds as App Store Connect has them, and who can test them
const app = (await api("GET", `/v1/apps?filter[bundleId]=${APP}`)).data[0];
const builds = await api("GET", `/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3&include=preReleaseVersion,buildBetaDetail`);
const included = (b, r) => builds.included?.find((i) => i.id === b.relationships[r]?.data?.id)?.attributes;
for (const b of builds.data) console.log(`→ build ${included(b, "preReleaseVersion")?.version} (${b.attributes.version}): ${b.attributes.processingState}, internal ${included(b, "buildBetaDetail")?.internalBuildState}`);
for (const g of (await api("GET", `/v1/apps/${app.id}/betaGroups`)).data) console.log(`→ group ${g.attributes.isInternalGroup ? "internal" : "external"}, all builds ${g.attributes.hasAccessToAllBuilds}`);
for (const b of builds.data) {
  const a = b.attributes;
  const d = (await api("GET", `/v1/builds/${b.id}/buildBetaDetail`)).data?.attributes;
  console.log(`→ build ${a.version}: iOS ${a.minOsVersion}+, uploaded ${a.uploadedDate}, expired ${a.expired}, encryption ${a.usesNonExemptEncryption}, audience ${a.buildAudienceType}, notify ${d?.autoNotifyEnabled}, external ${d?.externalBuildState}`);
}
// testers: how many and in what state, never who
for (const g of (await api("GET", `/v1/apps/${app.id}/betaGroups`)).data) {
  const t = (await api("GET", `/v1/betaGroups/${g.id}/betaTesters?limit=200`)).data;
  const states = {};
  for (const x of t) states[`${x.attributes.state}/${x.attributes.inviteType}`] = (states[`${x.attributes.state}/${x.attributes.inviteType}`] ?? 0) + 1;
  let n = "?";
  try {
    n = (await api("GET", `/v1/betaGroups/${g.id}/builds?limit=5`)).data.map((b) => b.attributes.version).join(",");
  } catch (e) {
    n = e.message;
  }
  console.log(`→ group ${g.attributes.isInternalGroup ? "internal" : "external"} "${g.attributes.name}": testers ${JSON.stringify(states)}, builds ${n}`);
}
// what Apple read in the two latest builds: app and extensions, entitlements, devices
for (const b of builds.data.slice(0, 2)) {
  const r = await api("GET", `/v1/builds/${b.id}?include=buildBundles&limit[buildBundles]=10`);
  for (const x of (r.included ?? []).filter((i) => i.type === "buildBundles")) {
    const a = x.attributes;
    console.log(`→ bundle ${b.attributes.version} ${a.bundleId} ${a.bundleType}: ${a.platformBuild ?? ""} sdk ${a.sdkBuild}, protocols ${JSON.stringify(a.deviceProtocols)}, arch ${JSON.stringify(a.supportedArchitectures)}, capabilities ${JSON.stringify(a.requiredCapabilities)}, entitlements ${JSON.stringify(a.entitlements)}`);
  }
}
// what a tester really receives, and what could hold an installation back (counts and states only, never who)
const show = async (label, f) => {
  try {
    console.log(`→ ${label}: ${await f()}`);
  } catch (e) {
    console.log(`→ ${label}: ${e.message}`);
  }
};
const testers = (await api("GET", `/v1/betaTesters?filter[apps]=${app.id}&limit=200`)).data;
// --join: the account holder (and nobody else) joins the internal test group, which gets every build without beta review
if (process.argv.includes("--join")) {
  const holder = (await api("GET", "/v1/users?limit=50")).data.find((u) => u.attributes.roles.includes("ACCOUNT_HOLDER"));
  const me = testers.filter((t) => t.attributes.email?.toLowerCase() === holder?.attributes.username?.toLowerCase());
  const group = (await api("GET", `/v1/apps/${app.id}/betaGroups`)).data.find((g) => g.attributes.isInternalGroup && g.attributes.name === "Admin et tests");
  if (me.length !== 1 || !group) throw new Error(`join: ${me.length} matching testers, group ${group ? "found" : "missing"}`);
  await api("POST", `/v1/betaGroups/${group.id}/relationships/betaTesters`, [{ type: "betaTesters", id: me[0].id }]);
  console.log(`→ tester ${testers.indexOf(me[0]) + 1} joined "${group.attributes.name}"`);
}
for (const [i, t] of testers.entries())
  await show(`tester ${i + 1} (${t.attributes.state}, ${t.attributes.inviteType})`, async () => {
    const got = (await api("GET", `/v1/betaTesters/${t.id}/builds?limit=20`)).data.map((b) => b.attributes.version);
    const groups = (await api("GET", `/v1/betaTesters/${t.id}/betaGroups?limit=20`)).data.map((g) => g.attributes.name);
    return `own builds ${got.join(",") || "none"}; groups ${groups.join(", ") || "none"}`;
  });
await show("team accounts", async () => {
  const u = (await api("GET", "/v1/users?limit=50")).data;
  const mails = new Set(testers.map((t) => t.attributes.email?.toLowerCase()));
  return `${u.length}, of which testers ${u.filter((x) => mails.has(x.attributes.username?.toLowerCase())).length}`;
});
await show("team accounts among the testers", async () => {
  const u = (await api("GET", "/v1/users?limit=50")).data;
  return u.map((x) => `tester ${testers.findIndex((t) => t.attributes.email?.toLowerCase() === x.attributes.username?.toLowerCase()) + 1}: ${x.attributes.roles.join("+")}, all apps ${x.attributes.allAppsVisible}`).join("; ");
});
for (const b of builds.data.slice(0, 2)) await show(`individual testers of build ${b.attributes.version}`, async () => (await api("GET", `/v1/builds/${b.id}/individualTesters?limit=50`)).data.map((t) => `tester ${testers.findIndex((x) => x.id === t.id) + 1}`).join(", ") || "none");
await show("beta licence", async () => `${((await api("GET", `/v1/apps/${app.id}/betaLicenseAgreement`)).data?.attributes?.agreementText ?? "").length} characters`);
for (const b of builds.data) await show(`usage of build ${b.attributes.version}`, async () => JSON.stringify((await api("GET", `/v1/builds/${b.id}/metrics/betaBuildUsages`)).data.map((d) => d.dataPoints?.map((p) => p.values))));
