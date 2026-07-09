// Homepage teaser for the Canvas workspace | pushes the flagship surface without JS cost.
import { Link } from "react-router-dom";
import { Upload, FileText, Image as ImageIcon, Type, Table2, ArrowRight, ShieldCheck } from "lucide-react";

const kinds = [
  { icon: FileText, label: "PDFs" },
  { icon: ImageIcon, label: "Images" },
  { icon: Type, label: "Text" },
  { icon: Table2, label: "Sheets" },
];

const CanvasTeaser = () => (
  <section className="border-y bg-gradient-to-b from-background to-muted/20 py-16 sm:py-20">
    <div className="container">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <div>
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success" />
            <span className="text-foreground">New</span>
            <span className="text-muted-foreground">| Canvas workspace</span>
          </div>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Your documents, tabbed and always ready.
          </h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">
            Drop PDFs, images, text or spreadsheets into Canvas. Each file opens in a tab that persists across visits | tools appear on the side based on what you have open. Nothing uploads. Ever.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/workspace"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <Upload className="h-4 w-4" /> Open Canvas
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              Files stay in your browser
            </span>
          </div>
        </div>

        <Link
          to="/workspace"
          aria-label="Open the Canvas workspace"
          className="group relative block rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
        >
          <div className="flex items-center gap-1.5 border-b pb-3">
            {kinds.map((k, i) => (
              <div
                key={k.label}
                className={
                  "flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs " +
                  (i === 0 ? "bg-background border-primary/40 shadow-sm" : "bg-muted/30 border-transparent")
                }
              >
                <k.icon className="h-3 w-3 text-muted-foreground" />
                <span>{k.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="col-span-2 aspect-[4/3] rounded-lg border-2 border-dashed bg-muted/20 flex items-center justify-center text-center p-4">
              <div>
                <Upload className="mx-auto h-6 w-6 text-primary/70" />
                <p className="mt-2 text-xs text-muted-foreground">Drop a file to start</p>
              </div>
            </div>
            <div className="space-y-2">
              {["Merge", "Compress", "Split", "OCR"].map((a) => (
                <div key={a} className="rounded-md bg-muted/30 border border-transparent px-2.5 py-1.5 text-xs group-hover:border-primary/30 transition-colors">
                  {a}
                </div>
              ))}
            </div>
          </div>
        </Link>
      </div>
    </div>
  </section>
);

export default CanvasTeaser;
