import { Link } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function SlugifyTextTool() {
  return (
    <TextToolShell
      config={config}
      icon={Link}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Slugify"
      specs={{ input: "Text", output: "URL-friendly slugs", maxSize: "1 MB" }}
    />
  );
}