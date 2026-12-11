// Browser side of the watermark: the text is drawn alone on an empty canvas and only its coverage is read back,
// so the picture's own pixels never pass through a canvas.
import type { TextMask } from "./engine";

export const textMask: TextMask = (width, height, plan) => {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d canvas");
  ctx.fillStyle = "#000";
  ctx.font = `600 ${plan.fontPx}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const turn = (plan.angle * Math.PI) / 180;
  if (!plan.repeat) {
    ctx.translate(plan.x, plan.y);
    ctx.rotate(turn);
    ctx.fillText(plan.text, 0, 0);
  } else {
    // A grid wide enough to cover the picture at any angle, every second row shifted by half a step.
    const stepX = ctx.measureText(plan.text).width + plan.fontPx * 2, stepY = plan.fontPx * 3, reach = Math.hypot(width, height) / 2 + stepX;
    ctx.translate(width / 2, height / 2);
    ctx.rotate(turn);
    for (let row = -Math.ceil(reach / stepY); row * stepY <= reach; row++) {
      const shift = row % 2 === 0 ? 0 : stepX / 2;
      for (let col = -Math.ceil(reach / stepX); col * stepX <= reach; col++) ctx.fillText(plan.text, col * stepX + shift, row * stepY);
    }
  }
  const data = ctx.getImageData(0, 0, width, height).data, mask = new Uint8ClampedArray(width * height);
  for (let p = 0, i = 3; p < mask.length; p++, i += 4) mask[p] = data[i];
  return mask;
};
