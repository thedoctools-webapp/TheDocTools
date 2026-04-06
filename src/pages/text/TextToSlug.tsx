import { Link } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextToSlug = () => (
  <DevToolLayout
    title="Text to Slug Generator"
    description="Convert text into URL-friendly slug format"
    icon={Link}
    colorClass="bg-tool-dev-web"
    href="/text-to-slug"
    inputLabel="Input Text"
    outputLabel="URL Slug"
    inputPlaceholder="Enter text to slugify..."
    actionLabel="Generate Slug"
    process={(input) => input.toLowerCase().trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")}
    liveProcess
  />
);

export default TextToSlug;
