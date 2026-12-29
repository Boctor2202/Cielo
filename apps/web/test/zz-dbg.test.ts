import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { AirportIndex, expandAirports, type AirportFile } from "@cielo/reference-data";
import file from "@cielo/reference-data/airports.json";
import { parseGeardownPdf } from "../src/lib/geardownPdf";
import { convert, sourceFromPdf } from "../src/lib/converter";
it("d",()=>{const pages=JSON.parse(readFileSync("/tmp/claude-0/s/018182666850/scratchpad/dbg/pages.json","utf8"));const g=parseGeardownPdf(pages)!;
let o=g.legs.length+" "+JSON.stringify(g.checked)+"\n"+JSON.stringify(g.opening)+"\n";
const r=convert(sourceFromPdf(pages),new AirportIndex(expandAirports(file as unknown as AirportFile)),{function:"PIC"});
o+=[r.flights.length,r.check.rejected.length,r.noFunction].join(" ")+"\n"+r.lines.map(l=>[l.field,l.file,l.converted,l.differs].join(" ")).join("\n");
writeFileSync("/tmp/claude-0/s/018182666850/scratchpad/dbg/out.txt",o)},60000)
