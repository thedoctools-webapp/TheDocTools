import { useId, useRef } from "react";
import { PenTool, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ToolShell from "../shell/ToolShell";
import { usePdfPageCount } from "../shared/PagePicker";
import config from "./tool.config";
import type { SignOptions, SignaturePosition, SignatureStyle, SignerInput } from "./engine";

const POSITIONS: { value: SignaturePosition; label: string }[] = [
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom center" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
];

function SignaturePad({ value, onChange }: { value?: string; onChange: (image: string | undefined) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const changed = useRef(false);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    return { x: ((event.clientX - bounds.left) / bounds.width) * canvas.width, y: ((event.clientY - bounds.top) / bounds.height) * canvas.height };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const at = point(event);
    if (!canvas || !context || !at) return;
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();
    context.moveTo(at.x, at.y);
    drawing.current = true;
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const at = point(event);
    if (!context || !at) return;
    context.lineWidth = 4;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111111";
    context.lineTo(at.x, at.y);
    context.stroke();
    changed.current = true;
  };

  const finish = () => {
    const canvas = canvasRef.current;
    if (!drawing.current || !canvas) return;
    drawing.current = false;
    if (changed.current) onChange(canvas.toDataURL("image/png"));
    changed.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    changed.current = false;
    onChange(undefined);
  };

  return (
    <div className="space-y-2">
      <div className="rounded-md border-2 border-dashed bg-background">
        <canvas
          ref={canvasRef}
          width={600}
          height={180}
          aria-label={value ? "Signature drawing area, signature added" : "Signature drawing area"}
          className="block min-h-24 w-full cursor-crosshair touch-none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
      </div>
      <Button type="button" variant="outline" className="min-h-11" onClick={clear}>Clear drawing</Button>
    </div>
  );
}

function SignOptions({ file, options, setOptions }: { file: File; options: SignOptions; setOptions: (value: SignOptions) => void }) {
  const pages = usePdfPageCount(file);
  const ids = useId();
  const signers = options.signers;
  const update = (index: number, patch: Partial<SignerInput>) => setOptions({
    signers: signers.map((signer, signerIndex) => signerIndex === index ? { ...signer, ...patch } : signer),
  });
  const remove = (index: number) => setOptions({ signers: signers.filter((_, signerIndex) => signerIndex !== index) });
  const add = () => setOptions({ signers: [...signers, { name: "", page: pages && pages > 0 ? pages : 1, position: "bottom-left", style: "drawn" }] });

  return (
    <div className="space-y-5">
      {pages === null && <p className="text-sm text-muted-foreground" role="status">Reading PDF pages...</p>}
      {pages === 0 && <p className="text-sm text-destructive" role="alert">The PDF pages could not be read. The file may be damaged or password protected.</p>}
      <ol className="space-y-4" aria-label="Signers">
        {signers.map((signer, index) => {
          const nameId = `${ids}-signer-${index}-name`;
          const typedId = `${ids}-signer-${index}-typed`;
          return (
            <li key={`${ids}-${index}`} className="space-y-4 rounded-md border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-auto text-sm font-semibold">Signer {index + 1}</h3>
                {signers.length > 1 && (
                  <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove signer ${index + 1}`} onClick={() => remove(index)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor={nameId}>Name on signing record</Label>
                <Input id={nameId} autoComplete="name" value={signer.name} maxLength={120} onChange={(event) => update(index, { name: event.target.value })} placeholder="Full name" className="min-h-11" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`${ids}-signer-${index}-page`}>Page</Label>
                  <select id={`${ids}-signer-${index}-page`} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={signer.page} onChange={(event) => update(index, { page: Number(event.target.value) })}>
                    {Array.from({ length: Math.max(1, pages ?? 1) }, (_, pageIndex) => <option key={pageIndex} value={pageIndex + 1}>Page {pageIndex + 1}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${ids}-signer-${index}-position`}>Position</Label>
                  <select id={`${ids}-signer-${index}-position`} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={signer.position} onChange={(event) => update(index, { position: event.target.value as SignaturePosition })}>
                    {POSITIONS.map((position) => <option key={position.value} value={position.value}>{position.label}</option>)}
                  </select>
                </div>
              </div>
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Visible mark</legend>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Signature style for signer ${index + 1}`}>
                  {(["drawn", "typed"] as SignatureStyle[]).map((style) => (
                    <Button key={style} type="button" variant={signer.style === style ? "default" : "outline"} aria-pressed={signer.style === style} className="min-h-11" onClick={() => update(index, { style, signatureImage: undefined })}>
                      {style === "drawn" ? "Draw signature" : "Type signature"}
                    </Button>
                  ))}
                </div>
                {signer.style === "drawn" ? (
                  <SignaturePad value={signer.signatureImage} onChange={(signatureImage) => update(index, { signatureImage })} />
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor={typedId}>Typed signature</Label>
                    <Input id={typedId} value={signer.typedSignature ?? ""} maxLength={80} onChange={(event) => update(index, { typedSignature: event.target.value })} placeholder="Type the name to display" className="min-h-11" />
                  </div>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="outline" className="min-h-11" disabled={signers.length >= 5} onClick={add}>
        <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add signer
      </Button>
      <div className="space-y-1 rounded-md border border-warning-border bg-warning-subtle p-4" role="note">
        <p className="text-sm font-semibold text-foreground">Visible signature marks only</p>
        <p className="text-sm text-muted-foreground">This does not create a cryptographic digital signature, verify anyone’s identity, or prove legal validity. A disclosure page is added to the PDF. Existing signed PDFs are not edited.</p>
      </div>
    </div>
  );
}

export default function SignPdfTool() {
  return (
    <ToolShell<SignOptions>
      config={config}
      icon={PenTool}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      defaultOptions={{ signers: [{ name: "", page: 1, position: "bottom-right", style: "drawn" }] }}
      reorderable={false}
      actionLabel={() => "Add signature marks"}
      renderOptions={(options, setOptions, files) => files[0] ? <SignOptions file={files[0]} options={options} setOptions={setOptions} /> : null}
    />
  );
}