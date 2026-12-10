import { useState } from "react";
import { Mail } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";
import { wrapText } from "@/lib/wrapText";

const EmailToPdf = () => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleGenerate = async () => {
    try {
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const left = 50, right = 545, top = 800, bottom = 50;
      let page = doc.addPage([595, 842]);
      let y = top;
      // Every line continues on a new page when the current one is full; nothing is drawn over or cut short.
      const line = (text: string, x: number, f: typeof font, gap: number, color = rgb(0.1, 0.1, 0.1)) => {
        if (y < bottom) { page = doc.addPage([595, 842]); y = top; }
        if (text) page.drawText(text, { x, y, size: 10, font: f, color });
        y -= gap;
      };
      const field = (label: string, value: string) => {
        const head = `${label}: `, indent = left + bold.widthOfTextAtSize(head, 10);
        const lines = wrapText(value, right - indent, (t) => font.widthOfTextAtSize(t, 10));
        lines.forEach((text, i) => {
          if (y < bottom) { page = doc.addPage([595, 842]); y = top; }
          if (i === 0) page.drawText(head, { x: left, y, size: 10, font: bold, color: rgb(0.3, 0.3, 0.3) });
          line(text, indent, font, i === lines.length - 1 ? 18 : 13);
        });
      };
      field("From", from);
      field("To", to);
      field("Date", date);
      field("Subject", subject);
      y -= 10;
      page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
      y -= 20;
      for (const text of wrapText(body, right - left, (t) => font.widthOfTextAtSize(t, 10))) line(text, left, font, 14);
      setResult(await doc.save());
    } catch {
      // The built-in PDF font holds Western European letters only.
      toast.error("This email contains letters or symbols the PDF font cannot draw, such as non-Latin scripts or emoji. Remove them and try again.");
    }
  };

  return (
    <ToolPageLayout title="Convert Email to PDF" description="Convert email content into a formatted PDF document" icon={Mail} colorClass="bg-role-document">
      {!result ? (
        <div className="space-y-4 py-6 max-w-lg mx-auto">
          <div><Label>From</Label><Input value={from} onChange={e => setFrom(e.target.value)} placeholder="sender@example.com" className="mt-1" /></div>
          <div><Label>To</Label><Input value={to} onChange={e => setTo(e.target.value)} placeholder="recipient@example.com" className="mt-1" /></div>
          <div><Label>Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} className="mt-1" /></div>
          <div><Label>Subject</Label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject line" className="mt-1" /></div>
          <div><Label>Body</Label><Textarea value={body} onChange={e => setBody(e.target.value)} rows={8} placeholder="Paste email body here..." className="mt-1" /></div>
          <Button onClick={handleGenerate} size="lg" className="w-full" disabled={!subject && !body}>Generate PDF</Button>
        </div>
      ) : (
        <DownloadResult fileData={result} fileName="email.pdf" onReset={() => setResult(null)} />
      )}
    </ToolPageLayout>
  );
};

export default EmailToPdf;
