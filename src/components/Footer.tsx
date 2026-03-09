import { FileText } from "lucide-react";
import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="bg-[#1a1a1a] text-white pt-16 pb-8">
    <div className="container max-w-6xl">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-16">
        <div>
          <Link to="/" className="flex items-center gap-1.5 mb-6">
            <span className="font-display text-xl font-bold">
              I<span className="text-red-500">❤️</span>PDF
            </span>
          </Link>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-gray-300">ILOVEPDF</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><a href="/" className="hover:text-white transition-colors">Home</a></li>
            <li><a href="/pricing" className="hover:text-white transition-colors">Pricing</a></li>
            <li><a href="/security" className="hover:text-white transition-colors">Security</a></li>
            <li><a href="/tools" className="hover:text-white transition-colors">Tools</a></li>
            <li><a href="/faq" className="hover:text-white transition-colors">FAQ</a></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-gray-300">PRODUCT</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><a href="/desktop" className="hover:text-white transition-colors">iLovePDF Desktop</a></li>
            <li><a href="/mobile" className="hover:text-white transition-colors">iLovePDF Mobile</a></li>
            <li><a href="/mac" className="hover:text-white transition-colors">Mac App</a></li>
            <li><a href="/windows" className="hover:text-white transition-colors">Windows App</a></li>
            <li><a href="/developers" className="hover:text-white transition-colors">Developers</a></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-gray-300">SOLUTIONS</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><a href="/business" className="hover:text-white transition-colors">Business</a></li>
            <li><a href="/education" className="hover:text-white transition-colors">Education</a></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-bold mb-4 text-sm text-gray-300">COMPANY</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><a href="/about" className="hover:text-white transition-colors">Our Story</a></li>
            <li><a href="/blog" className="hover:text-white transition-colors">Blog</a></li>
            <li><a href="/press" className="hover:text-white transition-colors">Press</a></li>
            <li><a href="/legal" className="hover:text-white transition-colors">Legal & Privacy</a></li>
            <li><a href="/contact" className="hover:text-white transition-colors">Contact</a></li>
          </ul>
        </div>
      </div>
      
      <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-gray-800 text-sm text-gray-400">
        <div className="mb-4 md:mb-0">
          © iLovePDF {new Date().getFullYear()} ® - Your PDF Editor
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
