import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="bg-card border-t pt-16 pb-8">
    <div className="container max-w-6xl">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-16">
        <div>
          <Link to="/" className="flex items-center gap-1.5 mb-6">
            <span className="font-display text-xl font-bold text-foreground">
              I<span className="text-primary">❤️</span>PDF
            </span>
          </Link>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-muted-foreground">ILOVEPDF</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link to="/" className="hover:text-foreground transition-colors">Home</Link></li>
            <li><Link to="/pricing" className="hover:text-foreground transition-colors">Pricing</Link></li>
            <li><Link to="/#tools" className="hover:text-foreground transition-colors">Tools</Link></li>
            <li><Link to="/docs" className="hover:text-foreground transition-colors">Documentation</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-muted-foreground">POPULAR TOOLS</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link to="/merge-pdf" className="hover:text-foreground transition-colors">Merge PDF</Link></li>
            <li><Link to="/compress-pdf" className="hover:text-foreground transition-colors">Compress PDF</Link></li>
            <li><Link to="/pdf-to-word" className="hover:text-foreground transition-colors">PDF to Word</Link></li>
            <li><Link to="/split-pdf" className="hover:text-foreground transition-colors">Split PDF</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-muted-foreground">ACCOUNT</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link to="/login" className="hover:text-foreground transition-colors">Login</Link></li>
            <li><Link to="/register" className="hover:text-foreground transition-colors">Register</Link></li>
            <li><Link to="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-muted-foreground">COMPANY</h4>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li><Link to="/blog" className="hover:text-foreground transition-colors">Blog</Link></li>
            <li><a href="#" className="hover:text-foreground transition-colors">About Us</a></li>
            <li><a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a></li>
            <li><a href="#" className="hover:text-foreground transition-colors">Contact</a></li>
          </ul>
        </div>
      </div>
      
      <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t text-sm text-muted-foreground">
        <div className="mb-4 md:mb-0">
          © iLovePDF {new Date().getFullYear()} ® - Your PDF Editor
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
