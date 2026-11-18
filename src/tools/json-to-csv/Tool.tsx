import { FileSpreadsheet } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonToCsvTool() {
  return <TextToolShell config={config} icon={FileSpreadsheet} colorClass="bg-role-dev" loadEngine={() => import("./engine")} actionLabel="Convert to CSV" specs={{ input: "JSON", output: "CSV", maxSize: "1 MB" }} />;
}