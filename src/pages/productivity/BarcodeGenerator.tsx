import { Zap } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/barcode-generator")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Zap, colorClass: "bg-role-productivity" }} />;
