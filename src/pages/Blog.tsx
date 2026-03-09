import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useState } from "react";

const categories = ["All", "Tutorials", "Product Updates", "Tips & Tricks", "Industry News"];

const posts = [
  {
    title: "10 Ways to Reduce PDF File Size Without Losing Quality",
    description:
      "Learn professional techniques to compress your PDF files while maintaining crisp text and images.",
    category: "Tutorials",
    date: "Mar 5, 2024",
    readTime: "5 min read",
    image: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=400&h=250&fit=crop",
  },
  {
    title: "New Feature: Batch Processing for Pro Users",
    description:
      "Process multiple PDFs at once with our new batch processing feature. Available for Pro subscribers.",
    category: "Product Updates",
    date: "Mar 1, 2024",
    readTime: "3 min read",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=250&fit=crop",
  },
  {
    title: "PDF Security Best Practices for 2024",
    description:
      "Protect your sensitive documents with these essential security tips and our built-in encryption tools.",
    category: "Tips & Tricks",
    date: "Feb 28, 2024",
    readTime: "7 min read",
    image: "https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=400&h=250&fit=crop",
  },
  {
    title: "The Future of Digital Documents: AI and PDFs",
    description:
      "How artificial intelligence is transforming the way we work with PDF documents.",
    category: "Industry News",
    date: "Feb 25, 2024",
    readTime: "6 min read",
    image: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400&h=250&fit=crop",
  },
  {
    title: "Converting PDFs to Editable Word Documents",
    description:
      "A step-by-step guide to converting your PDF files to fully editable Word documents.",
    category: "Tutorials",
    date: "Feb 20, 2024",
    readTime: "4 min read",
    image: "https://images.unsplash.com/photo-1542435503-956c469947f6?w=400&h=250&fit=crop",
  },
  {
    title: "OCR Technology Explained: Making Scanned PDFs Searchable",
    description:
      "Understand how OCR works and how to use it to make your scanned documents searchable.",
    category: "Tips & Tricks",
    date: "Feb 15, 2024",
    readTime: "5 min read",
    image: "https://images.unsplash.com/photo-1532619675605-1ede6c2ed2b0?w=400&h=250&fit=crop",
  },
];

const Blog = () => {
  const [activeCategory, setActiveCategory] = useState("All");

  const filteredPosts =
    activeCategory === "All"
      ? posts
      : posts.filter((post) => post.category === activeCategory);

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
              Blog
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Tips, tutorials, and updates from the iLovePDF team
            </p>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {categories.map((category) => (
              <Button
                key={category}
                variant={activeCategory === category ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </Button>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post, index) => (
              <motion.div
                key={post.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link to="#">
                  <Card className="h-full overflow-hidden hover:shadow-lg transition-all group">
                    <div className="aspect-video overflow-hidden">
                      <img
                        src={post.image}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <CardHeader>
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="secondary">{post.category}</Badge>
                        <span className="text-xs text-muted-foreground">{post.date}</span>
                      </div>
                      <CardTitle className="line-clamp-2 group-hover:text-primary transition-colors">
                        {post.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CardDescription className="line-clamp-2">
                        {post.description}
                      </CardDescription>
                      <p className="text-xs text-muted-foreground mt-3">{post.readTime}</p>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Blog;
