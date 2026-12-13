import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Email to PDF",
  slug: "email-to-pdf",
  category: "Convert to PDF",
  description: "Put a saved or typed email on PDF pages",
  tier: "free",
  keywords: ["email", "eml", "pdf", "convert", "message", "mail", "archive"],
  faq: [
    { q: "Which emails can I add?", a: "Email to PDF reads .eml files, which Apple Mail, Thunderbird, Gmail (Download message) and the new Outlook can save. An Outlook .msg file is not read; save the email as .eml, or type it in." },
    { q: "What does the PDF contain?", a: "The subject, sender, recipients, date as written in the email, the names of any attachments, and the message with its headings, lists, bold, italic, colours and tables with borders as grids." },
    { q: "Are attachments and pictures included?", a: "Email to PDF lists attachments by name but does not include them. PNG and JPG pictures the email carries inside itself and shows in its text are placed. Pictures that live on the web are never fetched, so tracking pictures are not contacted; the result says how many pictures were left out." },
    { q: "Formatted or plain text?", a: "Many emails carry the message twice, formatted and as plain text. Formatted keeps headings, lists, bold and italic. Plain text keeps the line breaks as the sender typed them. If the email has only one of them, that one is used." },
    { q: "Can I type an email instead?", a: "Yes. Fill in the sender, recipient, date, subject and message, and press Use this email." },
    { q: "Why was my email refused?", a: "The PDF fonts hold Latin, Greek and Cyrillic letters with every accent, Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese and Korean, common symbols and emoji in one colour. Arabic and Hebrew paragraphs are set from the right. Other writing, such as Thai, Bengali or Tamil, cannot be drawn yet: Email to PDF names such characters, and you can choose to print a ? in their place. Urdu is set in a Naskh typeface, not Nastaliq." },
    { q: "Is my email uploaded?", a: "No. Email to PDF works in your browser and the email never leaves your device." },
  ],
  howToSteps: ["Add an .eml file or type the email in", "Choose formatted or plain message text, the paper and the text size", "Press Convert to PDF and download the file"],
  related: ["html-to-pdf", "word-to-pdf", "merge-pdf", "protect-pdf"],
  privacy: "local",
  input: { accept: ".eml,message/rfc822", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "application/pdf", fileName: "email.pdf" },
};

export default config;
