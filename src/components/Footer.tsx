import { Link } from "react-router-dom";
import { allTools } from "@/lib/toolCategories";

const categoryLinks = [
  { label: "PDF Tools", href: "/#tools" },
  { label: "Image Tools", href: "/#tools" },
  { label: "Developer Tools", href: "/#tools" },
  { label: "Generators", href: "/#tools" },
  { label: "Converters", href: "/#tools" },
  { label: "Calculators", href: "/#tools" },
];

const Footer = () => {
  const popular = allTools.filter((t) => t.isPopular).slice(0, 6);

  return (
    <footer className="border-t bg-card">
      <div className="container max-w-6xl pt-16 pb-10">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
          <div>
            <h4 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Categories
            </h4>
            <ul className="space-y-2.5 text-sm">
              {categoryLinks.map((c) => (
                <li key={c.label}>
                  <Link to={c.href} className="text-muted-foreground hover:text-foreground transition-colors">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Popular tools
            </h4>
            <ul className="space-y-2.5 text-sm">
              {popular.map((t) => (
                <li key={t.href}>
                  <Link to={t.href} className="text-muted-foreground hover:text-foreground transition-colors">
                    {t.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Company
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/blog" className="text-muted-foreground hover:text-foreground transition-colors">About</Link></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Terms of Service</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-foreground transition-colors">Contact</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t pt-6 text-center text-xs text-muted-foreground/70">
          © {new Date().getFullYear()} DocTools | 380+ free tools to work with files instantly
        </div>
      </div>
    </footer>
  );
};

export default Footer;
