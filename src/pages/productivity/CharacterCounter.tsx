import { AlignLeft } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/character-counter")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: AlignLeft, colorClass: "bg-role-productivity" }} />;
