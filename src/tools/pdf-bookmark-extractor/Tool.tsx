import { Bookmark } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { BookmarkOptions } from "./engine";

const PdfBookmarkExtractorTool = () => (
  <ToolShell<BookmarkOptions>
    config={config}
    icon={Bookmark}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "List bookmarks"}
  />
);

export default PdfBookmarkExtractorTool;
