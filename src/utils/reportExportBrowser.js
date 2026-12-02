import logoUrl from "../assets/images/branding/projenius-logo.png?url";
import { createReportPdf, downloadBlob } from "./pdfExport.js";

export async function downloadReportPdf(options, filename) {
  let logoBytes = null;
  try {
    const response = await fetch(logoUrl);
    if (response.ok) logoBytes = new Uint8Array(await response.arrayBuffer());
  } catch {
    // Preserve PDF export if the logo asset is temporarily unavailable.
  }
  const bytes = await createReportPdf({ ...options, logoBytes });
  downloadBlob(new Blob([bytes], { type: "application/pdf" }), filename);
}
