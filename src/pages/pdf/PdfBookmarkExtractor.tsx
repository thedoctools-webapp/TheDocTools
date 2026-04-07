import { useState } from "react";
import { Bookmark } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

type BookmarkItem = { title: string; children: BookmarkItem[] };

const flattenOutline = (items: any[]): BookmarkItem[] =>
  items.map(item => ({ title: item.title, children: item.items ? flattenOutline(item.items) : [] }));

const PdfBookmarkExtractor = () => {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [fileName, setFileName] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const outline = await doc.getOutline();
      if (!outline || outline.length === 0) {
        toast.info("No bookmarks found in this PDF.");
        return;
      }
      setBookmarks(flattenOutline(outline));
      setFileName(f.name);
    } catch { toast.error("Failed to read PDF."); }
  };

  const handleExport = () => {
    const lines: string[] = [];
    const walk = (items: BookmarkItem[], depth = 0) => {
      items.forEach(item => { lines.push("  ".repeat(depth) + item.title); walk(item.children, depth + 1); });
    };
    walk(bookmarks);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "bookmarks.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  const renderTree = (items: BookmarkItem[], depth = 0): React.ReactNode =>
    items.map((item, i) => (
      <div key={i} style={{ paddingLeft: depth * 16 }} className="py-1">
        <span className="text-sm text-foreground">{item.title}</span>
        {item.children.length > 0 && renderTree(item.children, depth + 1)}
      </div>
    ));

  return (
    <ToolPageLayout title="PDF Bookmark Extractor" description="Extract and export the bookmark/outline structure" icon={Bookmark} colorClass="bg-tool-bookmark">
      {bookmarks.length === 0 && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll extract the bookmark tree" />}
      {bookmarks.length > 0 && (
        <div className="space-y-4 py-6">
          <p className="text-center text-sm text-muted-foreground">{fileName} — {bookmarks.length} top-level bookmarks</p>
          <div className="rounded-xl border bg-card p-4 max-h-96 overflow-y-auto">{renderTree(bookmarks)}</div>
          <div className="flex justify-center gap-4">
            <Button onClick={handleExport}>Export as TXT</Button>
            <Button variant="outline" onClick={() => { setBookmarks([]); setFileName(""); }}>Check another</Button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfBookmarkExtractor;
