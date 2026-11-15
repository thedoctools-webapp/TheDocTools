// Pure page geometry shared by tools that work "as the viewer shows the page".
// PDFs can store a page turned (/Rotate 90, 180, 270), so the visible top is not always the stored top.

export interface Box { x: number; y: number; width: number; height: number }
export interface Sides { top: number; right: number; bottom: number; left: number }

export const MM = 72 / 25.4; // points per millimetre

/** 0, 90, 180 or 270. */
export function normRotation(deg: number): 0 | 90 | 180 | 270 {
  return ((((Math.round(deg / 90) * 90) % 360) + 360) % 360) as 0 | 90 | 180 | 270;
}

/** Width and height as the viewer shows the page. */
export function visualSize(box: Box, rotation: number) {
  const r = normRotation(rotation);
  return r === 90 || r === 270 ? { width: box.height, height: box.width } : { width: box.width, height: box.height };
}

/** Maps a point measured from the visible page's lower-left corner into PDF page space. */
export function viewerPointToPdf(box: Box, rotation: number, x: number, y: number) {
  const r = normRotation(rotation);
  const point = r === 90
    ? { x: box.width - y, y: x }
    : r === 180
      ? { x: box.width - x, y: box.height - y }
      : r === 270
        ? { x: y, y: box.height - x }
        : { x, y };
  return { x: box.x + point.x, y: box.y + point.y };
}

/** Maps margins given as the viewer sees the page to the stored page's sides. */
export function visualSidesToStored(s: Sides, rotation: number): Sides {
  switch (normRotation(rotation)) {
    case 90: return { top: s.right, right: s.bottom, bottom: s.left, left: s.top };
    case 180: return { top: s.bottom, right: s.left, bottom: s.top, left: s.right };
    case 270: return { top: s.left, right: s.top, bottom: s.right, left: s.bottom };
    default: return s;
  }
}
