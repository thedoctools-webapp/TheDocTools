import { Link } from "react-router-dom";
import FooterToolsMenu from "./FooterToolsMenu";

const Footer = () => (
  <footer>
    <FooterToolsMenu />
    <div className="bg-card border-t pt-10 pb-8">
      <div className="container max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          <div>
            <Link to="/" className="flex items-center gap-1.5 mb-6">
              <span className="font-display text-xl font-bold text-foreground">
                Doc<span className="text-primary">Tools</span>
              </span>
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every tool you need to work with PDFs and images in one place. Completely free, completely online.
            </p>
          </div>

          <div>
            <h4 className="font-bold mb-4 text-xs uppercase tracking-wider text-muted-foreground">Platform</h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li><Link to="/" className="hover:text-foreground transition-colors">Home</Link></li>
              <li><Link to="/pricing" className="hover:text-foreground transition-colors">Pricing</Link></li>
              <li><Link to="/#tools" className="hover:text-foreground transition-colors">All Tools</Link></li>
              <li><Link to="/docs" className="hover:text-foreground transition-colors">Documentation</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-4 text-xs uppercase tracking-wider text-muted-foreground">Account</h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li><Link to="/login" className="hover:text-foreground transition-colors">Login</Link></li>
              <li><Link to="/register" className="hover:text-foreground transition-colors">Register</Link></li>
              <li><Link to="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-4 text-xs uppercase tracking-wider text-muted-foreground">Company</h4>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li><Link to="/blog" className="hover:text-foreground transition-colors">Blog</Link></li>
              <li><a href="#" className="hover:text-foreground transition-colors">About Us</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-foreground transition-colors">Terms of Service</a></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t text-sm text-muted-foreground">
          <div className="mb-4 md:mb-0">
            © DocTools {new Date().getFullYear()} — Your PDF & File Tools Platform
          </div>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;