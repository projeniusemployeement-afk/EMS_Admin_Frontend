import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { createReportPdf } from "../src/utils/pdfExport.js";
import { createCsvBlob } from "../src/utils/csvExport.js";

const logoBytes = await readFile(new URL("../src/assets/images/branding/projenius-logo.png", import.meta.url));

test("CSV export quotes special characters and protects spreadsheet formulas", async () => {
  const blob = createCsvBlob({
    headers: ["Employee", "Department", "Joining date", "Note"],
    rows: [["Asha, Devi", "Research, Development", "2026-12-02", "He said \"ready\"\r\nnext"], ["=HYPERLINK(\"x\")", "R&D", "", null]]
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const csv = new TextDecoder().decode(bytes.slice(3));
  assert.match(csv, /"Asha, Devi","Research, Development","2026-12-02","He said ""ready""\r\nnext"/);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"R&D","",""/);
});

test("PDF exports are readable A4 landscape documents with company logo and repeated headers", async () => {
  const bytes = await createReportPdf({
    title: "Employee Work Reports",
    subtitle: "Period 2026-12-01 to 2026-12-31 | All departments",
    columns: [{ header: "Employee", weight: 1 }, { header: "Department", weight: 1 }, { header: "Morning update", weight: 2 }],
    rows: Array.from({ length: 110 }, (_, index) => [
      `Employee ${index + 1} With A Long Name`,
      "Research and Product Development Department",
      `Completed project review, customer follow up, and documentation for reporting day ${index + 1}. `.repeat(10)
    ]),
    summary: [["Reports", 110], ["Period", "December 2026"]],
    charts: [{ title: "Reports submitted", maxValue: 10, groups: [{ label: "Morning", values: [{ label: "Reports", value: 8, color: "#315fc9" }] }], series: [{ label: "Reports", color: "#315fc9" }] }],
    logoBytes,
    generatedAt: new Date("2026-12-02T12:00:00Z")
  });
  const pdf = await PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount() > 2, "long reports should paginate");
  const employeeHeaderHex = Buffer.from("Employee").toString("hex").toUpperCase();
  for (const [index, page] of pdf.getPages().entries()) {
    assert.ok(Math.abs(page.getWidth() - 841.89) < 1);
    assert.ok(Math.abs(page.getHeight() - 595.28) < 1);
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray ? contents.asArray() : [contents];
    const pageText = streams.map(reference => Buffer.from(decodePDFRawStream(pdf.context.lookup(reference)).decode()).toString("latin1")).join("\n");
    assert.ok(pageText.includes(employeeHeaderHex), "each page should repeat its table header");
    const pageLabelHex = Buffer.from(`Page ${index + 1} of ${pdf.getPageCount()}`).toString("hex").toUpperCase();
    assert.ok(pageText.includes(pageLabelHex), "each page should contain its page number");
    assert.ok(pageText.includes(Buffer.from("Generated").toString("hex").toUpperCase()));
  }
  assert.ok(pdf.getPages().every(page => page.node.Resources()?.lookup(PDFName.of("XObject"), PDFDict)?.dict.size));
});

test("PDF handles empty result sets and portrait directories", async () => {
  const bytes = await createReportPdf({
    title: "Employee Directory",
    subtitle: "No matching employees",
    orientation: "portrait",
    columns: ["Employee", "Employee ID", "Joining date"],
    rows: [],
    logoBytes
  });
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.ok(pdf.getPages()[0].getHeight() > pdf.getPages()[0].getWidth());
});
