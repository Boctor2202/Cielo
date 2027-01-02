import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { pdfContent, splitPdf } from "../src/index";

const text = (p: string | Uint8Array) => (typeof p === "string" ? p : Array.from(p, (c) => String.fromCharCode(c)).join(""));
const make = async (lines: string[], created = new Date("2026-01-01")) => {
  const doc = await PDFDocument.create();
  doc.setCreationDate(created);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const l of lines) doc.addPage([400, 300]).drawText(l, { x: 20, y: 100, size: 12, font });
  return doc.save();
};
const print = async (bytes: Uint8Array) => {
  const out: string[] = [];
  // pdf-lib names a font with a random number in each new file
  await pdfContent(bytes, (p) => void out.push(text(p).replace(/Helvetica-\d+/g, "F")));
  return out.join("\n");
};

describe("the content of PDF pages", () => {
  it("is the same for the same file split twice, and for the same pages made another day", async () => {
    const file = await make(["LFPG LEMD", "LEMD LFPG"]);
    const [a] = await splitPdf(file, 1);
    const [b] = await splitPdf(file, 1);
    const raw = async (x: Uint8Array) => { const o: string[] = []; await pdfContent(x, (p) => void o.push(text(p))); return o.join("\n"); };
    expect(await raw(a!)).toBe(await raw(b!));
    expect(await print(await make(["LFPG LEMD"], new Date("2026-02-02")))).toBe(await print(a!));
  });
  it("changes with the text, the order and the number of pages", async () => {
    const one = await print(await make(["A", "B"]));
    expect(await print(await make(["A", "C"]))).not.toBe(one);
    expect(await print(await make(["B", "A"]))).not.toBe(one);
    expect(await print(await make(["A"]))).not.toBe(one);
  });
});
