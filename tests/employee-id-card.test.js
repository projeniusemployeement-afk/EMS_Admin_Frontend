import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { PDFArray, PDFDocument, PDFDict, PDFName } from "pdf-lib";
import { buildEmployeeCardPdf } from "../src/components/profile/employeeIdCardPdf.js";

const templateBytes = await readFile(new URL("../src/assets/documents/employee-id-template.pdf", import.meta.url));
const onePixelPng = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9iQAAAAASUVORK5CYII=", "base64"));

function uncompressedContent(pdfDoc, contentRef) {
  const stream = pdfDoc.context.lookup(contentRef);
  try { return inflateSync(stream.getContents()).toString("latin1"); }
  catch { return Buffer.from(stream.getContents()).toString("latin1"); }
}

test("official ID card keeps template artwork and uses the centered circular employee photo", async () => {
  const employee = { name: "Test Employee", id: "EMP123", department: "Engineering", designation: "Designer", joinedDate: "2025-01-15" };
  const bytes = await buildEmployeeCardPdf({ employee, photoPngBytes: onePixelPng, templateBytes });
  const result = await PDFDocument.load(bytes);
  const page = result.getPage(0);
  assert.equal(result.getPageCount(), 1);
  assert.ok(Math.abs(page.getWidth() - 153.07086) < 0.01);
  assert.ok(Math.abs(page.getHeight() - 243.77953) < 0.01);

  const streams = page.node.Contents().asArray().map(ref => uncompressedContent(result, ref)).join("\n");
  assert.equal(streams.includes("/x2 Do"), false, "the original silhouette must be removed");
  assert.match(streams, /W n\s*64 0 0 64 44\.53543 89\.889765 cm\s*\/EmployeePhoto[^ ]* Do/, "employee photo should use the circular clipping frame");
  assert.match(streams, /1\.25 w\s*1 1 1 RG[\s\S]*?S/, "photo should retain its white circular edge");
  for (const text of ["EMP NO: EMP123", "Engineering / Designer", "Test Employee", "15/01/2025"]) {
    assert.ok(streams.includes(Buffer.from(text).toString("hex").toUpperCase()), `output is missing ${text}`);
  }
  for (const [x, y] of [["14.706297", "209.3873"], ["14.706297", "39.95018"], ["14.893247", "52.625626"], ["122.85091", "12.712082"]]) {
    assert.equal(streams.includes(`${x} ${y} cm/c0 cs 1 1 1 scn`), false, `original placeholder at ${x}, ${y} remains`);
  }
  const xObjects = page.node.Resources().lookup(PDFName.of("XObject"), PDFDict);
  assert.ok(xObjects.keys().length >= 4, "background, logo, and other template artwork should remain alongside the photo");
});

test("ID card generation validates required employee data and joining dates while allowing admin cards without a date", async () => {
  const base = { name: "Test Employee", id: "EMP123", joinedDate: "2025-01-15" };
  await assert.rejects(buildEmployeeCardPdf({ employee: base, photoPngBytes: null, templateBytes }), /Upload or capture a profile photo/);
  await assert.rejects(buildEmployeeCardPdf({ employee: { ...base, joinedDate: "" }, photoPngBytes: onePixelPng, templateBytes }), /Date of Joining is not available/);
  await assert.rejects(buildEmployeeCardPdf({ employee: { ...base, joinedDate: "2025-02-30" }, photoPngBytes: onePixelPng, templateBytes }), /Date of Joining is not available/);

  const adminBytes = await buildEmployeeCardPdf({ employee: { ...base, joinedDate: "" }, photoPngBytes: onePixelPng, templateBytes, requireJoiningDate: false });
  const adminDoc = await PDFDocument.load(adminBytes);
  const adminStreams = adminDoc.getPage(0).node.Contents().asArray().map(ref => uncompressedContent(adminDoc, ref)).join("\n");
  assert.ok(adminStreams.includes(Buffer.from("NOT SET").toString("hex").toUpperCase()), "admin cards should display NOT SET when the date is absent");
});

test("ID card generation finds the template stream in an indirect contents array", async () => {
  const sourceDoc = await PDFDocument.load(templateBytes);
  const sourcePage = sourceDoc.getPage(0);
  const contents = PDFArray.withContext(sourceDoc.context);
  contents.push(sourceDoc.context.register(sourcePage.node.Contents()));
  sourcePage.node.set(PDFName.of("Contents"), contents);
  const indirectArrayTemplate = await sourceDoc.save({ useObjectStreams: false });

  const bytes = await buildEmployeeCardPdf({
    employee: { name: "Array Stream Employee", id: "EMP124", joinedDate: "2025-01-15" },
    photoPngBytes: onePixelPng,
    templateBytes: indirectArrayTemplate
  });
  const result = await PDFDocument.load(bytes);
  const streams = result.getPage(0).node.Contents().asArray().map(ref => uncompressedContent(result, ref)).join("\n");
  assert.equal(streams.includes("/x2 Do"), false);
  assert.ok(streams.includes(Buffer.from("EMP NO: EMP124").toString("hex").toUpperCase()));
});
