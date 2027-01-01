import { createHash } from "node:crypto";
import { pdfContent } from "@cielo/export";
import { adminDb } from "./admin";
import type { LegsResult } from "./importAi";

/** Raised when the instructions or the model change enough for an earlier reading not to be worth reusing. */
const VERSION = "1";
/** A reading under way for longer than the server lets a request live was cut: someone else may start it again. */
const STALE_MS = 310_000;
const POLL_MS = 2_500;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Part of a PDF, read once per pilot: the same pages sent again within 30 days, or while they are still being read,
 * get the first reading. Without the table (or when the database fails) the part is simply read.
 */
export async function readOnce(pilotId: string, part: Uint8Array, read: () => Promise<LegsResult>): Promise<LegsResult> {
  const db = adminDb();
  if (!db) return read();
  let key: string;
  try {
    const h = createHash("sha256").update(VERSION);
    await pdfContent(part, (piece) => void h.update(piece).update("\0"));
    key = h.digest("hex");
  } catch {
    return read();
  }
  const row = () => db.from("import_readings").select("result, created_at").eq("pilot_id", pilotId).eq("part", key).maybeSingle();
  for (;;) {
    const mine = new Date().toISOString();
    const { error } = await db.from("import_readings").insert({ pilot_id: pilotId, part: key, created_at: mine });
    if (error && error.code !== "23505") return read();
    if (error) {
      const { data, error: failed } = await row();
      if (failed) return read();
      if (data?.result) return data.result as LegsResult;
      if (data && Date.now() - Date.parse(data.created_at) < STALE_MS) {
        await wait(POLL_MS);
        continue;
      }
      if (data) await db.from("import_readings").delete().eq("pilot_id", pilotId).eq("part", key).eq("created_at", data.created_at).is("result", null);
      continue;
    }
    const mineOnly = () => ({ pilot_id: pilotId, part: key });
    try {
      const r = await read();
      const { usage, ...result } = r;
      // pages without a flight cost little: not kept, so a document that gave nothing can be tried again
      if (r.legs.length) await db.from("import_readings").update({ result, source: r.source.slice(0, 120), legs: r.legs.length, format: usage?.format, input_tokens: usage?.input, output_tokens: usage?.output, thinking_tokens: usage?.thinking }).match(mineOnly());
      else await db.from("import_readings").delete().match(mineOnly());
      return result;
    } catch (e) {
      await db.from("import_readings").delete().match(mineOnly()).is("result", null);
      throw e;
    }
  }
}
