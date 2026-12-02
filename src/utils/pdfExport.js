import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const COLORS = {
  navy: rgb(0.10, 0.17, 0.29),
  ink: rgb(0.16, 0.21, 0.29),
  muted: rgb(0.38, 0.43, 0.51),
  line: rgb(0.85, 0.88, 0.92),
  header: rgb(0.92, 0.95, 0.98),
  pale: rgb(0.97, 0.98, 0.99),
  blue: rgb(0.20, 0.40, 0.78),
  green: rgb(0.22, 0.58, 0.39),
  amber: rgb(0.82, 0.57, 0.16),
  red: rgb(0.75, 0.30, 0.27),
  violet: rgb(0.48, 0.39, 0.72)
};
const FOOTER_HEIGHT = 34;
const MARGIN = 38;
const ROW_FONT_SIZE = 8;
const ROW_LINE_HEIGHT = 10;
const CELL_PADDING = 6;

function pdfText(value) {
  return String(value ?? "N/A")
    .replace(/[\r\t]+/g, " ")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?");
}
function hexColor(value) {
  const raw = String(value || "#315fc9").replace("#", "");
  if (!/^[\da-f]{6}$/i.test(raw)) return COLORS.blue;
  return rgb(parseInt(raw.slice(0, 2), 16) / 255, parseInt(raw.slice(2, 4), 16) / 255, parseInt(raw.slice(4, 6), 16) / 255);
}

function wrapText(value, font, size, width) {
  const raw = pdfText(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!raw.trim()) return ["N/A"];
  const lines = [];
  for (const paragraph of raw.split("\n")) {
    const normalizedParagraph = paragraph.replace(/[ \t]+/g, " ").trim();
    if (!normalizedParagraph) { lines.push(""); continue; }
    const words = normalizedParagraph.split(" ");
    let line = "";
    for (const sourceWord of words) {
      let word = sourceWord;
      if (font.widthOfTextAtSize(word, size) > width) {
        if (line) { lines.push(line); line = ""; }
        let segment = "";
        for (const char of word) {
          if (segment && font.widthOfTextAtSize(segment + char, size) > width) { lines.push(segment); segment = char; }
          else segment += char;
        }
        word = segment;
        if (word) lines.push(word);
        continue;
      }
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > width && line) { lines.push(line); line = word; }
      else line = candidate;
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : ["N/A"];
}
function normalizeColumns(columns, tableWidth, font) {
  const source = columns.map(column => typeof column === "string" ? { header: column } : column);
  const weights = source.map(column => Number.isFinite(column.weight) && column.weight > 0 ? column.weight : 1);
  const totalWeight = weights.reduce((sum, value) => sum + value, 0) || 1;
  return source.map((column, index) => ({
    header: pdfText(column.header || column.label || ""),
    width: tableWidth * weights[index] / totalWeight,
    align: column.align || "left",
    fontSize: column.fontSize || ROW_FONT_SIZE,
    font,
    value: column.value
  }));
}

function drawRule(page, x1, y1, x2, y2, color = COLORS.line, thickness = 0.65) {
  page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color });
}

function drawReportHeader(page, { title, subtitle, generatedAt, logo, regular, bold, margin, width, height }) {
  const top = height - margin;
  let textX = margin;
  if (logo) {
    const scale = Math.min(76 / logo.width, 40 / logo.height);
    const imageWidth = logo.width * scale;
    const imageHeight = logo.height * scale;
    page.drawImage(logo, { x: margin, y: top - imageHeight + 1, width: imageWidth, height: imageHeight });
    textX += imageWidth + 13;
  }
  page.drawText("ProJenius Innovation Technology Private Limited", { x: textX, y: top - 10, size: 9, font: bold, color: COLORS.navy, maxWidth: width - textX - margin });
  page.drawText(pdfText(title), { x: textX, y: top - 30, size: 17, font: bold, color: COLORS.navy, maxWidth: width - textX - margin });
  if (subtitle) page.drawText(pdfText(subtitle), { x: textX, y: top - 46, size: 8.5, font: regular, color: COLORS.muted, maxWidth: width - textX - margin });
  const generated = `Generated ${generatedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`;
  const generatedWidth = regular.widthOfTextAtSize(generated, 7.5);
  page.drawText(generated, { x: width - margin - generatedWidth, y: top - 10, size: 7.5, font: regular, color: COLORS.muted });
  const ruleY = top - 59;
  drawRule(page, margin, ruleY, width - margin, ruleY, COLORS.line, 0.85);
  return ruleY - 14;
}

function drawSummary(page, summary, x, y, width, regular, bold) {
  if (!summary?.length) return y;
  const metrics = summary.slice(0, 8).map(item => Array.isArray(item) ? item : [item.label, item.value]);
  const columns = Math.min(4, metrics.length);
  const gap = 8;
  const boxWidth = (width - gap * (columns - 1)) / columns;
  const rows = Math.ceil(metrics.length / columns);
  page.drawText("REPORT SUMMARY", { x, y, size: 7, font: bold, color: COLORS.muted, characterSpacing: 0.8 });
  y -= 8;
  for (let index = 0; index < metrics.length; index += 1) {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const bx = x + col * (boxWidth + gap);
    const by = y - row * 33 - 26;
    page.drawRectangle({ x: bx, y: by, width: boxWidth, height: 29, color: COLORS.pale, borderColor: COLORS.line, borderWidth: 0.5 });
    page.drawText(pdfText(metrics[index][0]), { x: bx + 7, y: by + 17, size: 6.8, font: regular, color: COLORS.muted, maxWidth: boxWidth - 12 });
    page.drawText(pdfText(metrics[index][1]), { x: bx + 7, y: by + 5, size: 9, font: bold, color: COLORS.navy, maxWidth: boxWidth - 12 });
  }
  return y - rows * 33 - 4;
}

function drawChart(page, chart, x, y, width, height, regular, bold) {
  page.drawRectangle({ x, y: y - height, width, height, color: rgb(1, 1, 1), borderColor: COLORS.line, borderWidth: 0.55 });
  page.drawText(pdfText(chart.title || "Report chart"), { x: x + 8, y: y - 13, size: 8, font: bold, color: COLORS.navy, maxWidth: width - 16 });
  const groups = (chart.groups || []).slice(0, 12);
  if (!groups.length) {
    page.drawText("No chart data available", { x: x + 8, y: y - 31, size: 7, font: regular, color: COLORS.muted });
    return;
  }
  const plotLeft = x + 14;
  const plotRight = x + width - 8;
  const plotTop = y - 24;
  const plotBottom = y - height + 25;
  const plotHeight = plotTop - plotBottom;
  const seriesCount = Math.max(1, ...groups.map(group => group.values?.length || 0));
  const maxValue = Math.max(1, chart.maxValue || 0, ...groups.flatMap(group => (group.values || []).map(value => Number(value.value) || 0)));
  for (let tick = 0; tick <= 2; tick += 1) {
    const gy = plotBottom + plotHeight * tick / 2;
    drawRule(page, plotLeft, gy, plotRight, gy, COLORS.line, 0.35);
  }
  const groupWidth = (plotRight - plotLeft) / groups.length;
  const barWidth = Math.max(2.5, Math.min(11, groupWidth / (seriesCount + 1)));
  groups.forEach((group, index) => {
    const values = group.values || [];
    const usedWidth = values.length * barWidth + Math.max(0, values.length - 1) * 2;
    const start = plotLeft + index * groupWidth + (groupWidth - usedWidth) / 2;
    values.forEach((value, seriesIndex) => {
      const barHeight = Math.max(0, Number(value.value) || 0) / maxValue * (plotHeight - 2);
      page.drawRectangle({ x: start + seriesIndex * (barWidth + 2), y: plotBottom, width: barWidth, height: barHeight, color: hexColor(value.color) });
    });
    const label = pdfText(group.label || "").slice(0, groups.length > 7 ? 7 : 12);
    const labelWidth = regular.widthOfTextAtSize(label, 5.6);
    page.drawText(label, { x: plotLeft + index * groupWidth + (groupWidth - labelWidth) / 2, y: y - height + 14, size: 5.6, font: regular, color: COLORS.muted });
  });
  const legendY = y - 21;
  let legendX = x + 8;
  for (const series of chart.series || []) {
    const label = pdfText(series.label);
    page.drawRectangle({ x: legendX, y: legendY, width: 5, height: 5, color: hexColor(series.color) });
    legendX += 8;
    page.drawText(label, { x: legendX, y: legendY - 1, size: 5.7, font: regular, color: COLORS.muted });
    legendX += regular.widthOfTextAtSize(label, 5.7) + 9;
  }
}

function drawCharts(page, charts, x, y, width, regular, bold) {
  if (!charts?.length) return y;
  const gap = 10;
  const chartWidth = charts.length === 1 ? width : (width - gap) / 2;
  const height = 100;
  charts.slice(0, 2).forEach((chart, index) => drawChart(page, chart, x + index * (chartWidth + gap), y, chartWidth, height, regular, bold));
  return y - height - 10;
}

function drawTableHeader(page, columns, x, y, regular, bold) {
  const lineHeight = 9;
  const lines = columns.map(column => wrapText(column.header, bold, 7.2, column.width - CELL_PADDING * 2));
  const height = Math.max(21, Math.max(...lines.map(item => item.length)) * lineHeight + 8);
  let colX = x;
  page.drawRectangle({ x, y: y - height, width: columns.reduce((sum, item) => sum + item.width, 0), height, color: COLORS.header });
  columns.forEach((column, index) => {
    lines[index].forEach((line, lineIndex) => page.drawText(line, { x: colX + CELL_PADDING, y: y - 7 - lineIndex * lineHeight, size: 7.2, font: bold, color: COLORS.navy, maxWidth: column.width - CELL_PADDING * 2 }));
    colX += column.width;
  });
  drawRule(page, x, y - height, colX, y - height, COLORS.line, 0.8);
  return y - height;
}

function drawRowFragment(page, cells, columns, x, top, offset, count, rowIndex, regular, repeated) {
  const lines = cells.map((cell, index) => cell.slice(offset, offset + count));
  if (repeated) lines[0] = [`${lines[0]?.[0] || ""} (continued)`, ...(lines[0] || []).slice(1)];
  const maxLines = Math.max(1, ...lines.map(item => item.length));
  const height = maxLines * ROW_LINE_HEIGHT + CELL_PADDING * 2;
  const tableWidth = columns.reduce((sum, column) => sum + column.width, 0);
  page.drawRectangle({ x, y: top - height, width: tableWidth, height, color: rowIndex % 2 ? rgb(0.985, 0.99, 0.995) : rgb(1, 1, 1) });
  let colX = x;
  columns.forEach((column, index) => {
    lines[index].forEach((line, lineIndex) => {
      const textWidth = column.font.widthOfTextAtSize(line, column.fontSize);
      const alignedX = column.align === "right" ? colX + column.width - CELL_PADDING - textWidth : column.align === "center" ? colX + (column.width - textWidth) / 2 : colX + CELL_PADDING;
      page.drawText(line, { x: alignedX, y: top - CELL_PADDING - ROW_FONT_SIZE - lineIndex * ROW_LINE_HEIGHT, size: column.fontSize, font: column.font, color: COLORS.ink, maxWidth: Math.max(1, column.width - CELL_PADDING * 2) });
    });
    colX += column.width;
  });
  drawRule(page, x, top - height, x + tableWidth, top - height, COLORS.line, 0.4);
  return height;
}

export async function createReportPdf({ title, subtitle = "", columns = [], rows = [], generatedAt = new Date(), orientation = "landscape", summary = [], charts = [], logoBytes = null }) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = logoBytes?.length ? await pdf.embedPng(logoBytes).catch(() => null) : null;
  const pageSize = orientation === "portrait" ? [595.28, 841.89] : [841.89, 595.28];
  const [pageWidth, pageHeight] = pageSize;
  const tableWidth = pageWidth - MARGIN * 2;
  const normalizedColumns = normalizeColumns(columns, tableWidth, regular);
  const footerTop = FOOTER_HEIGHT;
  const pages = [];
  let page;
  let y;
  let pageHasRows = false;
  const makePage = (firstPage = false) => {
    page = pdf.addPage(pageSize);
    pages.push(page);
    y = drawReportHeader(page, { title, subtitle, generatedAt, logo, regular, bold, margin: MARGIN, width: pageWidth, height: pageHeight });
    if (firstPage) {
      y = drawSummary(page, summary, MARGIN, y, tableWidth, regular, bold);
      y = drawCharts(page, charts, MARGIN, y, tableWidth, regular, bold);
    }
    y = drawTableHeader(page, normalizedColumns, MARGIN, y, regular, bold);
    pageHasRows = false;
  };
  makePage(true);
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] || [];
    const cellLines = normalizedColumns.map((column, index) => wrapText(typeof column.value === "function" ? column.value(row) : row[index], regular, column.fontSize, column.width - CELL_PADDING * 2));
    const rowLineCount = Math.max(1, ...cellLines.map(item => item.length));
    const availableLines = Math.max(1, Math.floor((y - footerTop - CELL_PADDING * 2) / ROW_LINE_HEIGHT));
    if (rowLineCount <= availableLines) {
      const rowHeight = rowLineCount * ROW_LINE_HEIGHT + CELL_PADDING * 2;
      if (y - rowHeight < footerTop) { makePage(false); }
      y -= drawRowFragment(page, cellLines, normalizedColumns, MARGIN, y, 0, rowLineCount, rowIndex, regular, false);
      pageHasRows = true;
      continue;
    }
    if (pageHasRows) makePage(false);
    let offset = 0;
    let continued = false;
    while (offset < rowLineCount) {
      const capacity = Math.max(1, Math.floor((y - footerTop - CELL_PADDING * 2) / ROW_LINE_HEIGHT));
      const chunk = Math.min(capacity, rowLineCount - offset);
      y -= drawRowFragment(page, cellLines, normalizedColumns, MARGIN, y, offset, chunk, rowIndex, regular, continued);
      pageHasRows = true;
      offset += chunk;
      if (offset < rowLineCount) { makePage(false); continued = true; }
    }
  }
  const regularDate = generatedAt.toLocaleDateString("en-IN", { dateStyle: "medium" });
  pages.forEach((item, index) => {
    drawRule(item, MARGIN, FOOTER_HEIGHT, pageWidth - MARGIN, FOOTER_HEIGHT, COLORS.line, 0.6);
    item.drawText(`ProJenius | ${regularDate}`, { x: MARGIN, y: 20, size: 7, font: regular, color: COLORS.muted });
    const label = `Page ${index + 1} of ${pages.length}`;
    item.drawText(label, { x: pageWidth - MARGIN - regular.widthOfTextAtSize(label, 7), y: 20, size: 7, font: regular, color: COLORS.muted });
  });
  return pdf.save({ useObjectStreams: false });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
