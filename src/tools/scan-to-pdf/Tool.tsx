import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import ToolShell from "../shell/ToolShell";
import type { EngineContext, EngineResult, FileInput } from "../types";
import config from "./tool.config";

function CameraCapture({ files, addFiles }: { files: File[]; addFiles: (list: FileList | File[]) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    const video = videoRef.current;
    setCameraReady(false);
    video.srcObject = stream;
    video.onloadedmetadata = () => setCameraReady(video.videoWidth > 0 && video.videoHeight > 0);
    void video.play().catch(() => {
      setNotice("The camera could not start. Choose photos instead.");
      setStream(null);
    });
    return () => {
      video.onloadedmetadata = null;
      stream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      setCameraReady(false);
    };
  }, [stream]);

  const openCamera = async () => {
    setNotice("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setNotice("Camera access is unavailable here. Choose photos instead.");
      return;
    }
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } }));
    } catch {
      setNotice("Camera access was unavailable. Choose photos instead.");
    }
  };

  const capturePage = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth < 1 || video.videoHeight < 1) return;
    const canvas = window.document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setNotice("A page could not be captured. Try choosing a photo instead.");
      return;
    }
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) {
      setNotice("A page could not be captured. Try choosing a photo instead.");
      return;
    }
    addFiles([new File([blob], `scan-${files.length + 1}.jpg`, { type: "image/jpeg", lastModified: Date.now() })]);
    setNotice(`Page ${files.length + 1} added.`);
  };

  return (
    <section aria-labelledby="scan-capture-title" className="space-y-3">
      <h2 id="scan-capture-title" className="font-medium text-foreground">Capture or choose pages</h2>
      <div className="flex flex-wrap gap-2">
        {stream ? (
          <>
            <Button type="button" className="min-h-11" disabled={!cameraReady} onClick={() => void capturePage()}><Camera aria-hidden="true" /> Capture page</Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setStream(null)}><CameraOff aria-hidden="true" /> Close camera</Button>
          </>
        ) : (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void openCamera()}><Camera aria-hidden="true" /> Open camera</Button>
        )}
        <Button type="button" variant="outline" className="min-h-11" onClick={() => uploadRef.current?.click()}><ImagePlus aria-hidden="true" /> Choose photos</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => captureRef.current?.click()}>Take a photo</Button>
        <input ref={uploadRef} type="file" className="sr-only" tabIndex={-1} accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple aria-label="Choose photos of document pages" onChange={(event) => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }} />
        <input ref={captureRef} type="file" className="sr-only" tabIndex={-1} accept=".jpg,.jpeg,.png,image/jpeg,image/png" capture="environment" aria-label="Take a photo of a document page" onChange={(event) => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }} />
      </div>
      {stream && <video ref={videoRef} className="max-h-[28rem] w-full rounded-md border border-border bg-muted object-contain" autoPlay playsInline muted aria-label="Live document camera preview" />}
      {(notice || files.length > 0) && <p className="text-sm text-muted-foreground" role="status">{notice || `${files.length} ${files.length === 1 ? "page" : "pages"} selected.`}</p>}
    </section>
  );
}

export default function ScanToPdfTool() {
  return (
    <ToolShell<Record<string, never>>
      config={config}
      icon={Camera}
      loadEngine={() => import("./engine") as Promise<{ run: (input: FileInput[], options: Record<string, never>, ctx: EngineContext) => Promise<EngineResult> }>}
      defaultOptions={{}}
      actionLabel={(count) => `Create PDF from ${count} ${count === 1 ? "page" : "pages"}`}
      renderInputHeader={(files, addFiles) => <CameraCapture files={files} addFiles={addFiles} />}
    />
  );
}