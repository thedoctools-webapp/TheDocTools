import { describe, expect, it } from "vitest";
import { viewerPointToPdf, visualSize } from "./pageGeometry";

describe("viewerPointToPdf", () => {
  const crop = { x: 50, y: 60, width: 200, height: 100 };

  it("maps visible coordinates through the crop offset without rotation", () => {
    expect(viewerPointToPdf(crop, 0, 10, 20)).toEqual({ x: 60, y: 80 });
  });

  it("maps visible coordinates through a 90 degree turn", () => {
    expect(visualSize(crop, 90)).toEqual({ width: 100, height: 200 });
    expect(viewerPointToPdf(crop, 90, 10, 20)).toEqual({ x: 230, y: 70 });
  });

  it("maps visible coordinates through 180 and 270 degree turns", () => {
    expect(viewerPointToPdf(crop, 180, 10, 20)).toEqual({ x: 240, y: 140 });
    expect(viewerPointToPdf(crop, 270, 10, 20)).toEqual({ x: 70, y: 140 });
  });
});