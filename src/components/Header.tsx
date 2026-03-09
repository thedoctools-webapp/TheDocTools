import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { DarkModeToggle } from "./DarkModeToggle";

const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-1.5">
          <span className="font-display text-xl font-bold text-foreground">
            I<span className="text-primary">❤️</span>PDF
          </span>
        </Link>
        
        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 md:flex">
          <a href="/#tools" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            PDF TOOLS
          </a>
          <Link to="/pricing" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            PRICING
          </Link>
          <Link to="/docs" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            DOCS
          </Link>
          <Link to="/blog" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            BLOG
          </Link>
        </nav>
        
        {/* Desktop Buttons */}
        <div className="hidden items-center gap-2 md:flex">
          <ThemeSwitcher />
          <DarkModeToggle />
          <Button variant="ghost" size="sm" asChild>
            <Link to="/login">Login</Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/register">Register</Link>
          </Button>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeSwitcher />
          <DarkModeToggle />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      
      {/* Mobile Navigation Menu */}
      <div className={cn(
        "absolute left-0 right-0 top-16 bg-background/95 backdrop-blur-md border-b transition-all duration-200 md:hidden",
        mobileMenuOpen ? "opacity-100 visible" : "opacity-0 invisible"
      )}>
        <div className="container py-4">
          <nav className="flex flex-col gap-4">
            <a 
              href="/#tools" 
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              PDF TOOLS
            </a>
            <Link 
              to="/pricing" 
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              PRICING
            </Link>
            <Link 
              to="/docs" 
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              DOCS
            </Link>
            <Link 
              to="/blog" 
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              BLOG
            </Link>
            <div className="flex flex-col gap-2 pt-2 border-t">
              <Button variant="ghost" size="sm" asChild>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Register</Link>
              </Button>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
