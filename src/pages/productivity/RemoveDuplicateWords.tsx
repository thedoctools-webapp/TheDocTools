import { Copy } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/remove-duplicate-words")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Copy, colorClass: "bg-role-productivity" }} />;
