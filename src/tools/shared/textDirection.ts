// Which way a piece of text is written. Pure, so readers and writers of every format share one answer.
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
/** True when the text holds Arabic-script or Hebrew letters. */
export const hasRtl = (text: string) => RTL.test(text);
/** True when the first letter of the text is written right to left, which makes the whole paragraph right to left. */
export function startsRtl(text: string): boolean {
  for (const ch of text) {
    if (RTL.test(ch)) return true;
    if (/\p{L}/u.test(ch)) return false;
  }
  return false;
}
/** True when most letters of the text are written right to left. */
export function mostlyRtl(text: string): boolean {
  let rtl = 0, other = 0;
  for (const ch of text) { if (RTL.test(ch)) rtl++; else if (/\p{L}/u.test(ch)) other++; }
  return rtl > other;
}
