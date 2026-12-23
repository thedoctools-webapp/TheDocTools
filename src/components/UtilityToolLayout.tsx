import { ArrowLeft, LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import Header from "./Header";
import Footer from "./Footer";
import SEOHead from "./SEOHead";
import { toolHead } from "@/seo/toolHead";

interface UtilityToolLayoutProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  children: React.ReactNode;
}

const UtilityToolLayout = ({ title, description, icon: Icon, colorClass, children }: UtilityToolLayoutProps) => {
  const { pathname } = useLocation();
  const head = toolHead(pathname, title, description);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={head.title} description={head.description} canonical={head.canonical} jsonLd={head.jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <div className="container min-w-0 max-w-4xl py-6 sm:py-10">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to all tools
          </Link>
          <div className="mb-8 flex items-center gap-4">
            <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-xl", colorClass)}>
              <Icon className="h-7 w-7 text-primary-foreground" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-0.5 text-muted-foreground">{description}</p>
            </div>
          </div>
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default UtilityToolLayout;
