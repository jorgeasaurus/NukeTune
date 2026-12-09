/**
 * Browser file-download helpers for CSV and JSON exports.
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function downloadCsv(content: string, filename: string): void {
  downloadFile(content, filename, "text/csv;charset=utf-8;");
}

export function downloadJson(content: string, filename: string): void {
  downloadFile(content, filename, "application/json;charset=utf-8;");
}
