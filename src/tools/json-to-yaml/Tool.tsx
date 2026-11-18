import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonToYamlTool() {
  return <TextToolShell config={config} icon={Code} colorClass="bg-role-dev" loadEngine={() => import("./engine")} actionLabel="Convert to YAML" specs={{ input: "JSON", output: "YAML", maxSize: "1 MB" }} />;
}