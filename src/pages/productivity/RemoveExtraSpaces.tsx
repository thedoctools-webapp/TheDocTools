import { Eraser } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/remove-extra-spaces")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Eraser, colorClass: "bg-role-productivity" }} />;
