// R15 | Smart Suspense fallback. Picks a shape-matched skeleton so lazy
// route transitions feel like the real page loading, not a generic blank
// shell. Tool routes get the tool-page silhouette; everything else keeps
// the standard full-page skeleton.
import { useLocation } from "react-router-dom";
import PageSkeleton from "@/components/PageSkeleton";
import ToolPageSkeleton from "@/components/ToolPageSkeleton";

// Routes that should keep the generic page skeleton | dashboards, auth, and
// marketing pages don't share the tool layout silhouette.
const NON_TOOL_PREFIXES = [
  "/dashboard",
  "/admin",
  "/login",
  "/register",
  "/auth",
  "/profile",
  "/pricing",
  "/blog",
  "/docs",
  "/community",
  "/forum",
  "/trust",
  "/dpa",
  "/developers",
  "/embed",
  "/workspace",
  "/history",
  "/tools",
  "/search",
];

const RouteSkeleton = () => {
  const { pathname } = useLocation();
  const isRoot = pathname === "/" || pathname === "";
  const isNonTool = NON_TOOL_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isRoot || isNonTool) return <PageSkeleton />;
  return <ToolPageSkeleton />;
};

export default RouteSkeleton;
