import { Palette } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/color-palette-generator")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Palette, colorClass: "bg-role-productivity" }} />;
