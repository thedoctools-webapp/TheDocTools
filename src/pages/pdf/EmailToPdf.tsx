import { useState } from "react";
import { Mail } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import DownloadResult from "@/components/DownloadResult";

const EmailToPdf = () => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleGenerate = async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const page = doc.addPage([595, 842]);
    let y = 800;
    const draw = (label: string, value: string) => {
      page.drawText(`${label}: `, { x: 50, y, size: 10, font: bold, color: rgb(0.3, 0.3, 0.3) });
      page.drawText(value, { x: 50 + bold.widthOfTextAtSize(`${label}: `, 10), y, size: 10, font, color: rgb(0.1, 0.1, 0.1) });
      y -= 18;
    };
    draw("From", from);
    draw("To", to);
    draw("Date", date);
    draw("Subject", subject);
    y -= 10;
    page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
    y -= 20;
    const lines = body.split("\n");
    for (const line of lines) {
      if (y < 50) { const np = doc.addPage([595, 842]); y = 800; }
      page.drawText(line.substring(0, 80), { x: 50, y, size: 10, font, color: rgb(0.1, 0.1, 0.1) });
      y -= 14;
    }
    setResult(await doc.save());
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
