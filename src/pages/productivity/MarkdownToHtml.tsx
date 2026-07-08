import { Code } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/markdown-to-html")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Code, colorClass: "bg-role-productivity" }} />;
