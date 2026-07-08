import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/random-number-generator")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Hash, colorClass: "bg-role-productivity" }} />;
