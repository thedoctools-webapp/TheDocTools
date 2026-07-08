import { KeyRound } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
import { getAllProductivityConfigs } from "@/lib/productivityEngine";
const cfg = getAllProductivityConfigs().find(c => c.href === "/random-password-list")!;
export default () => <ProductivityToolPage config={{ ...cfg, icon: KeyRound, colorClass: "bg-role-productivity" }} />;
