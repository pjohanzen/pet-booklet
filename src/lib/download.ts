export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: `${mimeType};charset=utf-8` })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari starts reading the file after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
