import { useState, useRef, useEffect, useCallback } from "react";
import { PenTool, Plus, Trash2 } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { dataUrlToBytes } from "@/lib/dataUrl";

type Stage = "upload" | "signers" | "sign" | "processing" | "done";
type Corner = "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-left";
interface Signer { id: string; name: string; page: number; corner: Corner; signature?: string; signedAt?: string }

const MAX_SIGNERS = 5;
const CORNERS: { value: Corner; label: string }[] = [
  { value: "bottom-right", label: "Bottom right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom center" },
  { value: "top-right", label: "Top right" },
  { value: "top-left", label: "Top left" },
];
const uid = () => Math.random().toString(36).slice(2, 10);
/** Standard PDF fonts only cover Latin-1; replace anything else so saving never fails. */
const safe = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");

async function sha256Hex(bytes: Uint8Array) {
  const h = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Pure transform: stamps each signer's signature, name and date, then appends a summary page. */
export async function applySignatures(bytes: Uint8Array, signers: Signer[]): Promise<Uint8Array> {
  const fingerprint = await sha256Hex(bytes);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const slotCount = new Map<string, number>();
  const W = 150, M = 40;

  for (const s of signers) {
    if (!s.signature) continue;
    const pageIdx = Math.min(Math.max(s.page, 1), pages.length) - 1;
    const page = pages[pageIdx];
    const { width, height } = page.getSize();
    const img = await doc.embedPng(dataUrlToBytes(s.signature));
    const h = (img.height / img.width) * W;
    const key = `${pageIdx}:${s.corner}`;
    const slot = slotCount.get(key) ?? 0;
    slotCount.set(key, slot + 1);
    const block = h + 26;
    const x = s.corner.endsWith("left") ? M : s.corner === "bottom-center" ? (width - W) / 2 : width - W - M;
    const top = s.corner.startsWith("top");
    const y = top ? height - M - block * (slot + 1) + 26 : M + block * slot + 26;
    page.drawImage(img, { x, y, width: W, height: h });
    page.drawLine({ start: { x, y: y - 2 }, end: { x: x + W, y: y - 2 }, thickness: 0.5, color: rgb(0.3, 0.3, 0.3) });
    page.drawText(safe(s.name), { x, y: y - 13, size: 8, font: bold, color: rgb(0.15, 0.15, 0.15) });
    page.drawText(safe(new Date(s.signedAt!).toLocaleString()), { x, y: y - 23, size: 7, font, color: rgb(0.35, 0.35, 0.35) });
  }

  const sum = doc.addPage([595, 842]);
  let y = 780;
  sum.drawText("Signing summary", { x: 50, y, size: 18, font: bold });
  y -= 24;
  sum.drawText("Signed in the browser with DocTools. The file was never uploaded.", { x: 50, y, size: 9, font, color: rgb(0.35, 0.35, 0.35) });
  y -= 30;
  signers.forEach((s, i) => {
    sum.drawText(`${i + 1}. ${safe(s.name)}`, { x: 50, y, size: 11, font: bold });
    sum.drawText(`Page ${s.page} | ${new Date(s.signedAt!).toISOString()}`, { x: 70, y: y - 14, size: 9, font });
    y -= 36;
  });
  y -= 10;
  sum.drawText("Original file SHA-256 fingerprint:", { x: 50, y, size: 9, font: bold });
  sum.drawText(fingerprint.slice(0, 32), { x: 50, y: y - 13, size: 8, font });
  sum.drawText(fingerprint.slice(32), { x: 50, y: y - 24, size: 8, font });
  return await doc.save();
}

const SignaturePad = ({ onChange }: { onChange: (dataUrl: string | null) => void }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current!; const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ref.current!.getContext("2d")!; const p = pos(e);
    ref.current!.setPointerCapture(e.pointerId);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing.current = true;
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = ref.current!.getContext("2d")!; const p = pos(e);
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111";
    ctx.lineTo(p.x, p.y); ctx.stroke(); dirty.current = true;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (dirty.current) onChange(ref.current!.toDataURL("image/png"));
  };
  const clear = () => {
    const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    dirty.current = false; onChange(null);
  };
  return (
    <div className="space-y-2">
      <div className="rounded-lg border-2 border-dashed bg-background">
        <canvas
          ref={ref} width={600} height={220} aria-label="Signature drawing area"
          className="w-full cursor-crosshair touch-none"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
        />
      </div>
      <Button variant="outline" size="sm" className="min-h-[44px]" onClick={clear}>Clear</Button>
    </div>
  );
};

const SignPdf = () => {
  const { run } = useToolRun("sign-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [signers, setSigners] = useState<Signer[]>([]);
  const [current, setCurrent] = useState(0);
  const [pending, setPending] = useState<string | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const doc = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { ignoreEncryption: true });
      const n = doc.getPageCount();
      setPageCount(n);
      setSigners([{ id: uid(), name: "", page: n, corner: "bottom-right" }]);
      setFile(f); setStage("signers");
    } catch { toast.error("This PDF could not be opened."); }
  };

  const update = (id: string, patch: Partial<Signer>) => setSigners((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const startSigning = () => {
    if (signers.some((s) => !s.name.trim())) { toast.error("Add a name for every signer."); return; }
    setCurrent(0); setPending(null); setStage("sign");
  };

  const finish = useCallback(async (all: Signer[]) => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(50);
      return await applySignatures(bytes, all);
    }, { bytesIn: file.size, errorToast: "Failed to apply signatures. Please try again." });
    if (out) { setResult(out); setStage("done"); } else { setStage("signers"); }
  }, [file, run]);

  const confirmSignature = () => {
    if (!pending) { toast.error("Draw a signature first."); return; }
    const next = signers.map((s, i) => (i === current ? { ...s, signature: pending, signedAt: new Date().toISOString() } : s));
    setSigners(next); setPending(null);
    if (current + 1 < next.length) setCurrent(current + 1);
    else void finish(next);
  };

  useEffect(() => { setPending(null); }, [current]);

  const handleReset = () => { setFile(null); setResult(null); setSigners([]); setStage("upload"); };
  const signer = signers[current];

  return (
    <ToolPageShell title="Sign PDF" description="Sign a PDF yourself or with up to 5 people" icon={PenTool} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}

      {stage === "signers" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{file?.name}</strong> | {pageCount} page{pageCount === 1 ? "" : "s"}. Add who signs, in order.
          </p>
          <ol className="space-y-3">
            {signers.map((s, i) => (
              <li key={s.id} className="rounded-xl border bg-card p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">#{i + 1}</span>
                  <Input aria-label={`Signer ${i + 1} name`} placeholder="Full name" value={s.name} onChange={(e) => update(s.id, { name: e.target.value })} className="min-h-[44px]" />
                  {signers.length > 1 && (
                    <Button variant="ghost" size="icon" aria-label={`Remove signer ${i + 1}`} className="min-h-[44px] min-w-[44px]" onClick={() => setSigners((x) => x.filter((y) => y.id !== s.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <label className="space-y-1">
                    <span className="text-muted-foreground">Page</span>
                    <select className="w-full min-h-[44px] rounded-md border bg-background px-2" value={s.page} onChange={(e) => update(s.id, { page: Number(e.target.value) })}>
                      {Array.from({ length: pageCount }, (_, n) => <option key={n} value={n + 1}>Page {n + 1}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-foreground">Position</span>
                    <select className="w-full min-h-[44px] rounded-md border bg-background px-2" value={s.corner} onChange={(e) => update(s.id, { corner: e.target.value as Corner })}>
                      {CORNERS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="min-h-[44px]" disabled={signers.length >= MAX_SIGNERS}
              onClick={() => setSigners((x) => [...x, { id: uid(), name: "", page: pageCount, corner: "bottom-left" }])}>
              <Plus className="mr-1 h-4 w-4" /> Add signer
            </Button>
            <Button className="min-h-[44px]" onClick={startSigning}>Start signing</Button>
          </div>
        </div>
      )}

      {stage === "sign" && signer && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              Signer {current + 1} of {signers.length}: <strong className="text-foreground">{signer.name}</strong> | page {signer.page}
            </p>
            <SignaturePad key={signer.id} onChange={setPending} />
          </div>
          <div className="flex justify-center gap-3">
            <Button variant="outline" className="min-h-[44px]" onClick={() => setStage("signers")}>Back</Button>
            <Button size="lg" className="min-h-[44px]" onClick={confirmSignature}>
              {current + 1 < signers.length ? "Sign and pass to next" : "Finish and create PDF"}
            </Button>
          </div>
        </div>
      )}

      {stage === "processing" && <ProcessingView progress={progress} message="Applying signatures..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`signed_${file?.name}`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default SignPdf;
