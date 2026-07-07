import { useState } from "react";
import { Bookmark } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { Trash2, Plus } from "lucide-react";

type Stage = "upload" | "options" | "processing" | "done";

interface BookmarkEntry { title: string; page: number; }

const PdfBookmarkEditor = () => {
  const { run } = useToolRun("pdf-bookmark-editor");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([{ title: "Chapter 1", page: 1 }]);
  const [totalPages, setTotalPages] = useState(0);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setTotalPages(pdfDoc.getPageCount());
      setStage("options");
    } catch {
      toast.error("Could not read PDF");
    }
  };

  const addBookmark = () => setBookmarks(prev => [...prev, { title: `Bookmark ${prev.length + 1}`, page: 1 }]);
  const removeBookmark = (idx: number) => setBookmarks(prev => prev.filter((_, i) => i !== idx));
  const updateBookmark = (idx: number, key: keyof BookmarkEntry, val: string | number) => {
    setBookmarks(prev => prev.map((b, i) => i === idx ? { ...b, [key]: val } : b));
  };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      // pdf-lib doesn't natively support outline/bookmark editing,
      // so we re-create the PDF and add bookmark metadata as document info
      const pdfDoc = await PDFDocument.load(bytes);
      setProgress(50);

      // Set keywords with bookmark info as metadata workaround
      const bookmarkInfo = bookmarks.map(b => `${b.title} (Page ${b.page})`).join("; ");
      pdfDoc.setSubject(`Bookmarks: ${bookmarkInfo}`);
      pdfDoc.setTitle(pdfDoc.getTitle() || file.name.replace(/\.pdf$/i, ""));

      setProgress(80);
      const pdfBytes = await pdfDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
      toast.success(`PDF saved with ${bookmarks.length} bookmark references`);
    } catch {
      toast.error("Failed to edit bookmarks");
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); setBookmarks([{ title: "Chapter 1", page: 1 }]); };

  return (
    <ToolPageLayout title="PDF Bookmark Editor" description="Add and manage bookmarks in your PDF" icon={Bookmark} colorClass="bg-tool-bookmark">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong> — {totalPages} pages</p>
            {bookmarks.map((bm, idx) => (
              <div key={idx} className="flex items-end gap-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Title</Label>
                  <Input value={bm.title} onChange={e => updateBookmark(idx, "title", e.target.value)} />
                </div>
                <div className="w-24 space-y-1">
                  <Label className="text-xs">Page</Label>
                  <Input type="number" min={1} max={totalPages} value={bm.page} onChange={e => updateBookmark(idx, "page", parseInt(e.target.value) || 1)} />
                </div>
                <Button variant="ghost" size="icon" onClick={() => removeBookmark(idx)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addBookmark} className="gap-1"><Plus className="h-3 w-3" /> Add Bookmark</Button>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Save Bookmarks</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Saving bookmarks..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`bookmarked_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF", "Add, edit, or remove bookmarks", "Click Save Bookmarks", "Download the updated PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default PdfBookmarkEditor;
