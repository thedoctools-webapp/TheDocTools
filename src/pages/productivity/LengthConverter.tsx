import { Ruler } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/length-converter")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Ruler, colorClass: "bg-role-productivity" }} />;
