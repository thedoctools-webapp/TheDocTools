import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, FileText, Zap, Lock, Code, BookOpen, HelpCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useState } from "react";

const categories = [
  {
    title: "Getting Started",
    description: "Learn the basics of using iLovePDF",
    icon: BookOpen,
    links: [
      { name: "Quick Start Guide", href: "#" },
      { name: "Uploading Files", href: "#" },
      { name: "Processing PDFs", href: "#" },
      { name: "Downloading Results", href: "#" },
    ],
  },
  {
    title: "PDF Tools",
    description: "Detailed guides for each tool",
    icon: FileText,
    links: [
      { name: "Merge PDF", href: "/merge-pdf" },
      { name: "Split PDF", href: "/split-pdf" },
      { name: "Compress PDF", href: "/compress-pdf" },
      { name: "View All Tools →", href: "/#tools" },
    ],
  },
  {
    title: "Performance",
    description: "Optimize your workflow",
    icon: Zap,
    links: [
      { name: "Batch Processing", href: "#" },
      { name: "File Size Limits", href: "#" },
      { name: "Processing Speed", href: "#" },
      { name: "Browser Compatibility", href: "#" },
    ],
  },
  {
    title: "Security",
    description: "How we protect your data",
    icon: Lock,
    links: [
      { name: "Data Encryption", href: "#" },
      { name: "File Retention", href: "#" },
      { name: "Privacy Policy", href: "#" },
      { name: "GDPR Compliance", href: "#" },
    ],
  },
  {
    title: "API Reference",
    description: "Integrate with your apps",
    icon: Code,
    links: [
      { name: "Authentication", href: "#" },
      { name: "Endpoints", href: "#" },
      { name: "Rate Limits", href: "#" },
      { name: "Code Examples", href: "#" },
    ],
  },
  {
    title: "FAQ",
    description: "Common questions answered",
    icon: HelpCircle,
    links: [
      { name: "Pricing Questions", href: "/pricing" },
      { name: "Account Issues", href: "#" },
      { name: "Technical Support", href: "#" },
      { name: "Contact Us", href: "#" },
    ],
  },
];

const Docs = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCategories = categories.filter(
    (cat) =>
      cat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cat.links.some((link) =>
        link.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">
              Documentation
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Everything you need to know about using iLovePDF
            </p>
            <div className="relative mt-8 max-w-md mx-auto">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search documentation..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCategories.map((category, index) => (
              <motion.div
                key={category.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="h-full hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-primary/10 p-2">
                        <category.icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{category.title}</CardTitle>
                        <CardDescription>{category.description}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {category.links.map((link) => (
                        <li key={link.name}>
                          <Link
                            to={link.href}
                            className="text-sm text-muted-foreground hover:text-primary transition-colors"
                          >
                            {link.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Docs;
