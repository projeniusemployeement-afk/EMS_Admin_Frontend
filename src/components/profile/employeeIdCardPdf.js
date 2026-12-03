import { PDFDocument, PDFName, StandardFonts, rgb } from "pdf-lib";

// 64 pt is about 42% of the original card width; centered between the fixed text fields.
const PHOTO_FRAME = { x: 44.53543, y: 89.889765, size: 64 };
const PLACEHOLDER_BASELINES = [
  [14.706297, 209.3873],
  [14.706297, 39.95018],
  [14.893247, 52.625626],
  [122.85091, 12.712082]
];

function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

function formatJoiningDate(value, required) {
  if (!isDateKey(value)) {
    if (required) throw new Error("Date of Joining is not available. Please ask an Admin to update the employee record.");
    return "NOT SET";
  }
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

async function replaceTemplatePlaceholders(pdfDoc, page, photoName) {
  const content = page.node.Contents();
  // Use pdf-lib's stream API rather than constructor names, which production
  // minification can change. Page contents may also contain several streams.
  const contentStreams = content?.asArray?.() ?? [content];
  let contentIndex = -1;
  let decoded;
  for (let index = 0; index < contentStreams.length; index++) {
    const stream = content?.asArray
      ? pdfDoc.context.lookup(contentStreams[index])
      : contentStreams[index];
    if (typeof stream?.getContents !== "function") continue;
    let candidate;
    try {
      const decompressed = new Blob([stream.getContents()]).stream().pipeThrough(new DecompressionStream("deflate"));
      candidate = new Uint8Array(await new Response(decompressed).arrayBuffer());
    } catch {
      // Some valid PDF content streams are stored without compression.
      candidate = stream.getContents();
    }
    const candidateText = new TextDecoder("latin1").decode(candidate);
    if (PLACEHOLDER_BASELINES.every(([x, y]) => candidateText.includes(`${x} ${y} cm/c0 cs 1 1 1 scn`))) {
      contentIndex = index;
      decoded = candidateText;
      break;
    }
  }
  if (contentIndex < 0) throw new Error("The official ID card template could not be read.");
  const matched = new Set();
  const textBlock = /(q\s+[-\d.e+]+\s+0\s+0\s+[-\d.e+]+\s+([-\d.e+]+)\s+([-\d.e+]+)\s+cm\/c0 cs 1 1 1 scn\s+BT[\s\S]*?ET\s+Q)/g;
  let clean = decoded.replace(textBlock, (block, _whole, xText, yText) => {
    const x = Number(xText), y = Number(yText);
    const index = PLACEHOLDER_BASELINES.findIndex(([targetX, targetY]) => Math.abs(x - targetX) < 0.02 && Math.abs(y - targetY) < 0.02);
    if (index < 0) return block;
    matched.add(index);
    return "\n";
  });
  if (matched.size !== PLACEHOLDER_BASELINES.length) throw new Error("The official ID card template changed and its fields could not be safely replaced.");
  // x2 is the original full-body silhouette image. Omit only that image draw from
  // the generated copy; the source template, its background, logo, and other art remain.
  const silhouetteDraw = /q\s+125\.398544 0 0 188\.17133 17\.788033 40\.301117 cm\/x2 Do\s+Q/;
  if (!silhouetteDraw.test(clean)) throw new Error("The official ID card photo placeholder could not be located.");
  clean = clean.replace(silhouetteDraw, "q\nQ");
  const { x, y, size } = PHOTO_FRAME;
  const k = 0.5522847498;
  const r = size / 2;
  const cx = x + r, cy = y + r;
  const circlePath = `${cx} ${y} m ${cx + r * k} ${y} ${x + size} ${cy - r * k} ${x + size} ${cy} c ${x + size} ${cy + r * k} ${cx + r * k} ${y + size} ${cx} ${y + size} c ${cx - r * k} ${y + size} ${x} ${cy + r * k} ${x} ${cy} c ${x} ${cy - r * k} ${cx - r * k} ${y} ${cx} ${y} c h`;
  const circularPhoto = `\nq\n${circlePath}\nW n\n${size} 0 0 ${size} ${x} ${y} cm\n${photoName} Do\nQ\nq\n1.25 w\n1 1 1 RG\n${circlePath}\nS\nQ\n`;
  clean = `${clean}${circularPhoto}`;
  const replacement = pdfDoc.context.register(pdfDoc.context.flateStream(new TextEncoder().encode(clean)));
  if (content?.asArray && contentIndex >= 0) content.set(contentIndex, replacement);
  else page.node.set(PDFName.of("Contents"), replacement);
}

function fitTextSize(text, font, maxWidth, maxSize, minSize) {
  const width = font.widthOfTextAtSize(text, maxSize);
  return width <= maxWidth ? maxSize : Math.max(minSize, maxSize * maxWidth / width);
}

export async function buildEmployeeCardPdf({ employee, photoPngBytes, templateBytes, requireJoiningDate = true }) {
  if (!employee?.name?.trim() || !employee?.id?.trim()) throw new Error("Employee name and ID are required to generate an ID card.");
  if (!photoPngBytes?.length) throw new Error("Upload or capture a profile photo before downloading the ID card.");
  const joiningDate = formatJoiningDate(employee.joinedDate, requireJoiningDate);
  const pdfDoc = await PDFDocument.load(templateBytes);
  if (pdfDoc.getPageCount() !== 1) throw new Error("The official ID card template must contain one page.");
  const page = pdfDoc.getPage(0);
  const photo = await pdfDoc.embedPng(photoPngBytes);
  const photoName = page.node.newXObject("EmployeePhoto", photo.ref);
  await replaceTemplatePlaceholders(pdfDoc, page, photoName);
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const white = rgb(1, 1, 1);
  const employeeNumber = `EMP NO: ${employee.id.trim()}`;
  const departmentDesignation = [employee.department, employee.designation].filter(value => typeof value === "string" && value.trim()).map(value => value.trim()).join(" / ") || "Not Provided";
  page.drawText(employeeNumber, { x: 14.706297, y: 205.530044, size: fitTextSize(employeeNumber, bold, 115, 4.63, 3.8), font: bold, color: white });
  page.drawText(departmentDesignation, { x: 14.893247, y: 47.206804, size: fitTextSize(departmentDesignation, regular, 123, 6.5, 4.2), font: regular, color: white });
  page.drawText(employee.name.trim(), { x: 14.706297, y: 27.563449, size: fitTextSize(employee.name.trim(), bold, 123, 16.99, 8), font: bold, color: white });
  page.drawText(joiningDate, { x: 122.85091, y: 8.878748, size: fitTextSize(joiningDate, bold, 27, 4.6, 3.8), font: bold, color: white });
  return pdfDoc.save({ useObjectStreams: false });
}
