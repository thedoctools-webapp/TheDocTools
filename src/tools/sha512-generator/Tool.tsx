import { Fingerprint } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Sha512GeneratorTool() {
  return <TextToolShell config={config} icon={Fingerprint} colorClass="bg-role-security" loadEngine={() => import("./engine")} actionLabel="Generate SHA-512" />;
}