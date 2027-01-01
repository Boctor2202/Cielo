import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFStream, type PDFObject } from "pdf-lib";

/** Keys that say nothing about what a page shows, or that lead back to the whole document. */
const SKIP = new Set(["/Parent", "/Metadata", "/StructParents", "/StructParent", "/PieceInfo", "/LastModified", "/Annots", "/B"]);

/**
 * Everything that makes the pages of a PDF look as they do (drawing orders, images, fonts), given piece by piece to
 * `add`, for a hash: two files with the same pages give the same pieces, whatever their dates or object numbers.
 */
export async function pdfContent(bytes: Uint8Array, add: (piece: string | Uint8Array) => void): Promise<void> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const seen = new Map<string, number>();
  const walk = (o: PDFObject | undefined): void => {
    if (o instanceof PDFRef) {
      const known = seen.get(o.tag);
      if (known !== undefined) return add(`@${known}`);
      seen.set(o.tag, seen.size);
      return walk(doc.context.lookup(o));
    }
    if (o instanceof PDFStream) {
      walk(o.dict);
      const body = o instanceof PDFRawStream ? o.contents : o.getContents();
      add(`stream ${body.length}`);
      return add(body);
    }
    if (o instanceof PDFDict) {
      add("<<");
      const entries = o.entries().map(([k, v]) => [k.toString(), v] as const).filter(([k]) => !SKIP.has(k));
      for (const [k, v] of entries.sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        add(k);
        walk(v);
      }
      return add(">>");
    }
    if (o instanceof PDFArray) {
      add("[");
      for (const v of o.asArray()) walk(v);
      return add("]");
    }
    add(o ? o.toString() : "null");
  };
  for (const page of doc.getPages()) {
    add("page");
    // size, rotation and resources may be inherited from the page tree
    walk(page.node.Resources());
    walk(page.node.MediaBox());
    add(String(page.getRotation().angle));
    walk(page.node.get(PDFName.of("Contents")));
  }
}
