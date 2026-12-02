import templateUrl from "../../assets/documents/employee-id-template.pdf?url";

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The employee photo could not be opened."));
    image.src = url;
  });
}

async function createCircularPhoto(photoUrl) {
  if (!photoUrl) throw new Error("Upload or capture a profile photo before downloading the ID card.");
  const photo = await loadImage(photoUrl);
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 384;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The employee photo could not be prepared for the ID card.");
  const cropSize = Math.min(photo.naturalWidth, photo.naturalHeight);
  const sourceX = (photo.naturalWidth - cropSize) / 2;
  // Portraits often include extra space below the face, so bias the square crop upward.
  const sourceY = Math.max(0, Math.min(photo.naturalHeight - cropSize, (photo.naturalHeight - cropSize) * 0.2));
  context.save();
  context.beginPath();
  context.arc(canvas.width / 2, canvas.height / 2, canvas.width / 2, 0, Math.PI * 2);
  context.clip();
  context.drawImage(photo, sourceX, sourceY, cropSize, cropSize, 0, 0, canvas.width, canvas.height);
  context.restore();
  const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("The employee photo could not be prepared for the ID card.")), "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function downloadEmployeeCard({ employee, photoUrl, requireJoiningDate = true }) {
  const photoPngBytes = await createCircularPhoto(photoUrl);
  const templateResponse = await fetch(templateUrl, { cache: "force-cache" });
  if (!templateResponse.ok) throw new Error("The official ID card template could not be loaded.");
  const { buildEmployeeCardPdf } = await import("./employeeIdCardPdf.js");
  const pdfBytes = await buildEmployeeCardPdf({ employee, photoPngBytes, templateBytes: await templateResponse.arrayBuffer(), requireJoiningDate });
  const url = URL.createObjectURL(new Blob([pdfBytes], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${employee.id.toLowerCase()}-id-card.pdf`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
