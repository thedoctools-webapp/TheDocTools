export const hexToRgb = (hex: string) => {
  const m = hex.replace("#", "").match(/.{1,2}/g);
  if (!m) return { r: 0, g: 0, b: 0 };
  return { r: parseInt(m[0], 16), g: parseInt(m[1], 16), b: parseInt(m[2], 16) };
};
export const rgbToHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (hex: string, target: { r: number; g: number; b: number }, p: number) => {
  const c = hexToRgb(hex);
  return rgbToHex(c.r + (target.r - c.r) * p, c.g + (target.g - c.g) * p, c.b + (target.b - c.b) * p);
};
export const rgbToHsl = (r: number, g: number, b: number) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) { case r: h = ((g - b) / d + (g < b ? 6 : 0)); break; case g: h = (b - r) / d + 2; break; case b: h = (r - g) / d + 4; break; }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
};
export const hslToRgb = (h: number, s: number, l: number) => {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
};
export const hslToHex = (h: number, s: number, l: number) => { const { r, g, b } = hslToRgb(h, s, l); return rgbToHex(r, g, b); };
export const hexToHsl = (hex: string) => { const { r, g, b } = hexToRgb(hex); return rgbToHsl(r, g, b); };
export const luminance = (hex: string) => {
  const { r, g, b } = hexToRgb(hex);
  const a = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
};
export const contrastRatio = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
