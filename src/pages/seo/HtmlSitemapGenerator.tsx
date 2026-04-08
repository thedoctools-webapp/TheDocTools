import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const HtmlSitemapGenerator = () => (
  <DevToolLayout title="HTML Sitemap Generator" description="Generate HTML sitemap from a list of URLs" icon={Globe} colorClass="bg-tool-dev-web" href="/html-sitemap-generator"
    inputLabel="URLs (one per line)" outputLabel="HTML Sitemap" inputPlaceholder="https://example.com\nhttps://example.com/about\nhttps://example.com/contact" actionLabel="Generate"
    outputLanguage="html"
    process={(input) => {
      const urls = input.split("\n").map(u => u.trim()).filter(Boolean);
      let html = `<!DOCTYPE html>\n<html>\n<head><title>Sitemap</title></head>\n<body>\n<h1>Sitemap</h1>\n<ul>\n`;
      urls.forEach(u => { html += `  <li><a href="${u}">${u}</a></li>\n`; });
      html += `</ul>\n</body>\n</html>`;
      return html;
    }} />
);
export default HtmlSitemapGenerator;
