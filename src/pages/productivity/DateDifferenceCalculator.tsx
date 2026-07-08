import { Clock } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/date-difference-calculator")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: Clock, colorClass: "bg-role-productivity" }} />;
