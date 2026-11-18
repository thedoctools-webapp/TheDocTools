import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonToXmlTool() {
  return <TextToolShell config={config} icon={Code} colorClass="bg-role-dev" loadEngine={() => import("./engine")} actionLabel="Convert to XML" specs={{ input: "JSON", output: "XML", maxSize: "1 MB" }} />;
}