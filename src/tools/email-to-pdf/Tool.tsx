import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ToolShell from "../shell/ToolShell";
import { SheetControls } from "../shared/SheetControls";
import { ConversionNotice } from "../shared/ConversionNotice";
import { workerEngine } from "../shared/engineWorker";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import { DEFAULT_SHEET } from "../shared/textPdf";
import config from "./tool.config";
import { composeEml, type Options } from "./engine";

const FIELDS = [["from", "From", "sender@example.com"], ["to", "To", "recipient@example.com"], ["cc", "Cc (optional)", ""], ["date", "Date", "4 May 2026, 09:30"], ["subject", "Subject", "Subject line"]] as const;
const EMPTY = { from: "", to: "", cc: "", date: "", subject: "", body: "" };

/** A typed email is handed to the tool as an .eml file made in the page, so it follows the same path as a saved one. */
function TypeEmail({ addFiles }: { addFiles: (list: File[]) => void }) {
  const [mail, setMail] = useState(EMPTY);
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-foreground">Or type the email here</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([key, label, hint]) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={`mail-${key}`}>{label}</Label>
            <Input id={`mail-${key}`} className="min-h-11" placeholder={hint} value={mail[key]} onChange={(event) => setMail({ ...mail, [key]: event.target.value })} />
          </div>
        ))}
      </div>
      <div className="space-y-1">
        <Label htmlFor="mail-body">Message</Label>
        <Textarea id="mail-body" rows={6} value={mail.body} onChange={(event) => setMail({ ...mail, body: event.target.value })} />
      </div>
      <Button type="button" variant="outline" className="min-h-11" disabled={mail.subject.trim() === "" && mail.body.trim() === ""} onClick={() => { addFiles([new File([composeEml(mail)], "email.eml", { type: "message/rfc822" })]); setMail(EMPTY); }}>Use this email</Button>
    </fieldset>
  );
}

const EmailToPdfTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Mail}
    colorClass="bg-role-document"
    loadEngine={workerEngine<Options>("email-to-pdf", () => import("./engine"))}
    notice={<ConversionNotice
      keeps="subject, sender, recipients and date as written, attachment names, and the message with its headings, lists, bold, italic, colours, tables with borders as grids, and PNG or JPG pictures the email carries inside itself."
      differs="attached files are named but not included, pictures that live on the web are never fetched, and the message is set in one column with the PDF fonts, so it does not look as it does in a mail program."
    />}
    defaultOptions={{ ...DEFAULT_SHEET, body: "formatted", links: true }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    renderInputHeader={(files, addFiles) => (files.length === 0 ? <TypeEmail addFiles={addFiles} /> : null)}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Message text" value={o.body} choices={[["formatted", "Formatted, when the email has it"], ["plain", "Plain text, when the email has it"]]} onChange={(body) => set({ ...o, body })} />
        <CheckOption label="Print link addresses after the linked words" checked={o.links} onChange={(links) => set({ ...o, links })} />
        <SheetControls o={o} set={set} id="etp" />
      </div>
    )}
  />
);

export default EmailToPdfTool;
