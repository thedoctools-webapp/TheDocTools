import { ArrowUpDown } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/text-sorter")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: ArrowUpDown, colorClass: "bg-role-productivity" }} />;
