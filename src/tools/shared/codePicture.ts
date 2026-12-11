// Pure SVG writers for QR codes and barcodes. Everything drawn is whole squares,
// so the picture stays sharp at any size; typed text only ever enters as escaped text.

/** Text that is safe between SVG tags or inside a quoted attribute. */
export function xmlText(text: string): string {
  return text.replace(/[&<>"']/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;"));
}

export interface MatrixPicture { modules: number; margin: number; pixels: number; dark: string; light: string }

/** A square grid of dark and light squares. `dark` and `light` must already be CSS colours from `cssColor`. */
export function matrixSvg(isDark: (x: number, y: number) => boolean, p: MatrixPicture): string {
  const total = p.modules + p.margin * 2;
  const runs: string[] = [];
  for (let y = 0; y < p.modules; y++) {
    for (let x = 0; x < p.modules; x++) {
      if (!isDark(x, y)) continue;
      let end = x + 1;
      while (end < p.modules && isDark(end, y)) end++;
      runs.push(`M${x + p.margin} ${y + p.margin}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${p.pixels}" height="${p.pixels}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">\n  <title>QR code</title>\n  <rect width="${total}" height="${total}" fill="${p.light}"/>\n  <path d="${runs.join("")}" fill="${p.dark}"/>\n</svg>`;
}

export interface BarPicture { moduleWidth: number; barHeight: number; quiet: number; text?: string }

const TEXT_SIZE = 16, TEXT_GAP = 4, EDGE = 10;

/** Black bars on white from a string of 1 (bar) and 0 (space), with a clear zone on both sides and optional text below. */
export function barsSvg(bits: string, p: BarPicture): string {
  const width = (bits.length + p.quiet * 2) * p.moduleWidth;
  const height = EDGE + p.barHeight + (p.text ? TEXT_GAP + TEXT_SIZE : 0) + EDGE;
  const runs: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== "1") continue;
    let end = i + 1;
    while (end < bits.length && bits[end] === "1") end++;
    runs.push(`M${(i + p.quiet) * p.moduleWidth} ${EDGE}h${(end - i) * p.moduleWidth}v${p.barHeight}h-${(end - i) * p.moduleWidth}z`);
    i = end;
  }
  const text = p.text ? `\n  <text x="${width / 2}" y="${EDGE + p.barHeight + TEXT_GAP + TEXT_SIZE - 3}" text-anchor="middle" font-family="monospace" font-size="${TEXT_SIZE}" fill="#000000" xml:space="preserve">${xmlText(p.text)}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">\n  <title>Barcode</title>\n  <rect width="${width}" height="${height}" fill="#ffffff"/>\n  <path d="${runs.join("")}" fill="#000000"/>${text}\n</svg>`;
}
