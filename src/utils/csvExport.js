export function csvCell(value) {
  let cell = String(value ?? "");
  if (/^[\t\r ]*[=+\-@]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}

export function createCsvBlob({ headers, rows, metadata = [] }) {
  const content = [
    ...metadata.map(([label, value]) => [label, value]),
    ...(metadata.length ? [[]] : []),
    headers,
    ...rows
  ].map(row => row.map(csvCell).join(",")).join("\r\n");
  return new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
}
