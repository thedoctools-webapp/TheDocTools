import { useState } from "react";
import { Ruler } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { toast } from "sonner";

type PageInfo = { num: number; width: number; height: number; format: string };

const detectFormat = (w: number, h: number): string => {
  const sizes: [string, number, number][] = [
    ["A4", 595, 842], ["A3", 842, 1191], ["A5", 420, 595],
    ["Letter", 612, 792], ["Legal", 612, 1008], ["Tabloid", 792, 1224],
  ];
  for (const [name, sw, sh] of sizes) {
    if ((Math.abs(w - sw) < 5 && Math.abs(h - sh) < 5) || (Math.abs(w - sh) < 5 && Math.abs(h - sw) < 5)) return name;
  }
  return "Custom";
};

const PdfPageSizeChecker = () => {
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [fileName, setFileName] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const infos: PageInfo[] = doc.getPages().map((p, i) => {
        const { width, height } = p.getSize();
        return { num: i + 1, width: Math.round(width), height: Math.round(height), format: detectFormat(width, height) };
      });
      setPages(infos);
      setFileName(f.name);
    } catch { toast.error("Failed to read PDF."); }
  };

  return (
    <ToolPageLayout title="PDF Page Size Checker" description="Check dimensions and format of each page" icon={Ruler} colorClass="bg-role-document">
      {pages.length === 0 && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {pages.length > 0 && (
        <div className="space-y-4 py-6">
          <p className="text-center text-sm text-muted-foreground">{fileName} — {pages.length} pages</p>
          <div className="rounded-xl border bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="p-3 text-left">Page</th><th className="p-3 text-left">Width (pt)</th><th className="p-3 text-left">Height (pt)</th><th className="p-3 text-left">Format</th></tr></thead>
              <tbody>{pages.map(p => (
                <tr key={p.num} className="border-b last:border-0">
                  <td className="p-3 font-mono">{p.num}</td><td className="p-3">{p.width}</td><td className="p-3">{p.height}</td><td className="p-3 font-semibold text-primary">{p.format}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="text-center"><button onClick={() => { setPages([]); setFileName(""); }} className="text-sm text-primary underline">Check another PDF</button></div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfPageSizeChecker;
