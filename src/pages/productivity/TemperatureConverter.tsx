import { Repeat } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/temperature-converter")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Repeat, colorClass: "bg-role-productivity" }} />;
