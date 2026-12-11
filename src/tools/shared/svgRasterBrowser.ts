// Browser side of svgRaster. The SVG is shown through an <img>, which never runs scripts in it and never
// loads pictures or fonts it links from other sites.
import { InvalidImageInput, type Raster } from "./pixelImage";
import type { SvgRasterizer } from "./svgRaster";

export const rasterizeSvg: SvgRasterizer = async (svg, natural, width, height) => {
  // A copy for drawing only: the root gets an explicit pixel size (and a viewBox when it had none) so every
  // browser draws it sharp at the asked size. The user's file itself is never changed.
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.getElementsByTagName("parsererror").length || doc.documentElement.localName !== "svg") throw new InvalidImageInput("The SVG has a mistake in its markup and cannot be drawn.");
  const root = doc.documentElement;
  if (!natural.viewBox) root.setAttribute("viewBox", `0 0 ${natural.width} ${natural.height}`);
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const picture = new Image();
    await new Promise<void>((done, fail) => { picture.onload = () => done(); picture.onerror = () => fail(new Error("svg could not be drawn")); picture.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("no 2d canvas");
    ctx.drawImage(picture, 0, 0, width, height);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data } satisfies Raster;
  } finally { URL.revokeObjectURL(url); }
};
