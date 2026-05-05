import { Link } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const slugify = (text: string): string => text
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9\s-]/g, "")
  .trim()
  .replace(/\s+/g, "-")
  .replace(/-+/g, "-");

const SlugifyText = () => (
  <DevToolLayout
    title="Slugify Text"
    description="Convert text into URL-safe slugs"
    icon={Link}
    colorClass="bg-tool-dev-web"
    href="/slugify-text"
    inputLabel="Text"
    outputLabel="Slug"
    inputPlaceholder="Hello World! This is a Test"
    actionLabel="Slugify"
    process={(t) => t.split("\n").map(slugify).join("\n")}
    liveProcess
  />
);

export default SlugifyText;
