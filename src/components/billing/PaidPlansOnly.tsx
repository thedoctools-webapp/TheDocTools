import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { PAID_PLANS_FALLBACK, PAID_PLANS_VISIBLE } from "@/lib/paidPlans";

/** Renders a paid-plan page only while paid plans are switched on. */
export default function PaidPlansOnly({ children }: { children: ReactNode }) {
  if (!PAID_PLANS_VISIBLE) return <Navigate to={PAID_PLANS_FALLBACK} replace />;
  return <>{children}</>;
}
