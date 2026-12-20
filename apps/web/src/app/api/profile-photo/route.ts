import sharp from "sharp";
import { userFrom } from "@/lib/server/admin";
import { overLimit } from "@/lib/server/usage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/profile-photo — a profile photo made small enough to sync: { data: base64 image } → { dataUrl } a
 * 512 × 512 JPEG data URL under 380,000 characters (the server keeps photos under 400,000). The iPhone app sends
 * the photo as picked, at full resolution, which the server refused. Nothing is stored here.
 */
const MAX_B64 = 4_000_000; // the request body limit of the host is about 4.5 MB

export async function POST(req: Request) {
  const user = await userFrom(req).catch(() => null);
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (await overLimit(`photo:${user.id}`, 30, 3600)) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { data?: unknown } | null;
  const b64 = typeof body?.data === "string" ? body.data.replace(/^data:image\/[a-z]+;base64,/, "").replace(/\s+/g, "") : "";
  if (!b64 || b64.length > MAX_B64) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const square = sharp(Buffer.from(b64, "base64"), { limitInputPixels: 80_000_000 }).rotate().resize(512, 512, { fit: "cover" });
    for (const quality of [82, 70, 58, 46]) {
      const jpeg = await square.clone().jpeg({ quality, mozjpeg: true }).toBuffer();
      const dataUrl = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
      if (dataUrl.length < 380_000) return Response.json({ dataUrl });
    }
    return Response.json({ error: "too_large" }, { status: 422 });
  } catch {
    return Response.json({ error: "unreadable" }, { status: 422 });
  }
}
