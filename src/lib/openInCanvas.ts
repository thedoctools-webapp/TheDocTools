// Helper to push a tool result into the Canvas workspace.
// Wraps a Blob or Uint8Array in a File and delegates to canvasStore.
import { hydrate, openFiles } from "@/workspace/canvasStore";

export interface CanvasPayload {
  name: string;
  blob: Blob;
}

export async function openInCanvas(payloads: CanvasPayload[]) {
  await hydrate();
  const files = payloads.map(
    (p) => new File([p.blob], p.name, { type: p.blob.type || "application/octet-stream" })
  );
  await openFiles(files);
}

export function bytesToBlob(data: Uint8Array, mime = "application/pdf") {
  return new Blob([data as unknown as ArrayBuffer], { type: mime });
}
