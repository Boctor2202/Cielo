// Sends the product page header and the search results image (scripts/appstore/creative/final) to App Store Connect.
// node scripts/appstore/creative/upload.mjs --version=1.1            shows what is there, changes nothing
//   --library    puts the images in the app's Asset Library (nothing is shown to anyone yet)
//   --place      assigns them to the version, language by language (the version must be editable)
//   --withdraw   takes the version back from App Review first, only while it is still waiting
// Same secrets as listing.mjs: ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const VERSION = process.argv.find((a) => a.startsWith("--version="))?.split("=")[1];
if (!VERSION) throw new Error("--version is required");
const [LIBRARY, PLACE, WITHDRAW] = ["--library", "--place", "--withdraw"].map((a) => process.argv.includes(a));
// rev: change it when an image is redrawn; the library then takes the new one and --place swaps it in
const KINDS = [
  { file: "header.png", type: "PRODUCT_PAGE_HEADER_ASSET" },
  { file: "search.jpg", type: "APP_STORE_SEARCH_RESULTS_ASSET", rev: "five screens" },
];
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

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
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED"];

const [app] = (await api("GET", "/v1/apps?filter[bundleId]=app.geardown.logbook")).data;
const getVersion = async () => (await api("GET", `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${VERSION}`)).data[0];
let version = await getVersion();
if (!version) throw new Error(`Version ${VERSION} not found`);
console.log(`Version ${VERSION}: ${state(version)}`);

for (const { type } of KINDS)
  for (const d of (await api("GET", `/v1/appAssetLibraryRefData?filter[placementTypes]=${type}`)).data)
    for (const x of d.attributes.imageSpecs ?? []) if (x.compatiblePlacementTypes?.includes(type)) console.log(`${type}: ${x.specId} ${JSON.stringify(x.dimensions)} ${x.fileExtensions} max ${x.maxFileSize}`);

const library = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;
const listImages = async () => (await api("GET", `/v1/appAssetLibraries/${library.id}/images?filter[category]=CREATIVE_ASSETS&limit=200`)).data;
let images = await listImages();
for (const i of images) console.log(`Library: ${i.attributes.referenceName} ${i.attributes.specId ?? ""} ${i.attributes.state} ${JSON.stringify(i.attributes.stateDetails ?? [])}`);
const locales = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
const placementsOf = async (l) => (await api("GET", `/v1/appStoreVersionLocalizations/${l.id}/placements?filter[placementType]=${KINDS.map((k) => k.type)}&include=image`)).data;
const show = async () => {
  for (const l of locales) console.log(`${l.attributes.locale}: ${(await placementsOf(l)).map((p) => `${p.attributes.placementType} ${p.attributes.state}`).join(", ") || "no header, no search image"}`);
};
await show();

const refName = (l, k) => `${VERSION} ${l.attributes.locale} ${k.file.split(".")[0]}${k.rev ? ` ${k.rev}` : ""}`;
const usable = (i) => !["FAILED", "AWAITING_UPLOAD", "REJECTED", "ARCHIVED"].includes(i.attributes.state);
if (LIBRARY) {
  for (const l of locales)
    for (const k of KINDS) {
      const referenceName = refName(l, k);
      if (images.some((i) => i.attributes.referenceName === referenceName && usable(i))) continue;
      const bytes = readFileSync(join(here, "final", l.attributes.locale.slice(0, 2), k.file));
      const { data: img } = await api("POST", "/v1/appAssetLibraryImages", {
        type: "appAssetLibraryImages",
        attributes: { fileName: `${referenceName.replaceAll(" ", "-")}.${k.file.split(".")[1]}`, fileSize: bytes.length, category: "CREATIVE_ASSETS", referenceName },
        relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: library.id } } },
      });
      for (const op of img.attributes.uploadOperations) {
        const res = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])), body: bytes.subarray(op.offset, op.offset + op.length) });
        if (!res.ok) throw new Error(`Upload of ${referenceName}: ${res.status}`);
      }
      await api("PATCH", `/v1/appAssetLibraryImages/${img.id}`, { type: "appAssetLibraryImages", id: img.id, attributes: { uploaded: true } });
      console.log(`Sent: ${referenceName}`);
    }
  // Apple checks each image after the upload
  for (let n = 0; n < 20; n++) {
    images = await listImages();
    if (!images.some((i) => ["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(i.attributes.state))) break;
    await wait(6);
  }
  for (const i of images) console.log(`Library: ${i.attributes.referenceName} ${i.attributes.specId ?? ""} ${i.attributes.state} ${JSON.stringify(i.attributes.stateDetails ?? [])}`);
}

if (WITHDRAW && !EDITABLE.includes(state(version))) {
  if (state(version) !== "WAITING_FOR_REVIEW") throw new Error(`Version ${VERSION} is ${state(version)}: not withdrawn`);
  const [sub] = (await api("GET", `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=WAITING_FOR_REVIEW`)).data;
  await api("PATCH", `/v1/reviewSubmissions/${sub.id}`, { type: "reviewSubmissions", id: sub.id, attributes: { canceled: true } });
  for (let n = 0; n < 30 && !EDITABLE.includes(state(version)); n++) (await wait(6), (version = await getVersion()));
  console.log(`Withdrawn from review. Version ${VERSION}: ${state(version)}`);
}

if (PLACE) {
  if (!EDITABLE.includes(state(version))) throw new Error(`Version ${VERSION} is ${state(version)}: its images cannot change`);
  for (const l of locales) {
    const there = await placementsOf(l);
    for (const k of KINDS) {
      const img = images.find((i) => i.attributes.referenceName === refName(l, k) && usable(i));
      if (!img) throw new Error(`${refName(l, k)} is not in the library`);
      const now = there.filter((p) => p.attributes.placementType === k.type);
      if (now.some((p) => p.relationships?.image?.data?.id === img.id)) continue;
      for (const p of now) await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
      await api("POST", "/v1/appAssetLibraryPlacements", {
        type: "appAssetLibraryPlacements",
        attributes: { placementType: k.type },
        relationships: { image: { data: { type: "appAssetLibraryImages", id: img.id } }, appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: l.id } } },
      });
      console.log(`Placed: ${refName(l, k)}`);
    }
  }
  await show();
}
