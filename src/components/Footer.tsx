import { FileText } from "lucide-react";
import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="border-t bg-secondary/30 py-12">
    <div className="container flex flex-col items-center gap-4 text-center">
      <Link to="/" className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <FileText className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-display text-lg font-bold text-foreground">
          PDF<span className="text-primary">forge</span>
        </span>
      </Link>
      <p className="text-sm text-muted-foreground">
        © {new Date().getFullYear()} PDFforge. All rights reserved. Your files are processed securely and deleted automatically.
      </p>
    </div>
  </footer>
);

export default Footer;
