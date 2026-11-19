import { Landmark } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { MAX_LOAN_TERM_YEARS, type LoanOptions } from "./engine";

export default function LoanCalculatorTool() {
  return (
    <TextToolShell<LoanOptions>
      config={config}
      icon={Landmark}
      colorClass="bg-role-productivity"
      specs={{ input: "Loan, rate, and term", output: "Monthly payment estimate" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ principal: "250000", annualRate: "6.5", years: "30" }}
      actionLabel="Calculate loan payment"
      safetyNoticeTone="info"
      safetyNotice="Estimate only. Actual payments may differ due to taxes, fees, insurance, and lender terms."
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="loan-principal">Loan Amount ($)</Label>
            <Input id="loan-principal" type="number" inputMode="decimal" min="0" value={options.principal} onChange={(event) => setOptions({ ...options, principal: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loan-rate">Annual Interest Rate (%)</Label>
            <Input id="loan-rate" type="number" inputMode="decimal" min="0" value={options.annualRate} onChange={(event) => setOptions({ ...options, annualRate: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loan-years">Loan Term (Years, max {MAX_LOAN_TERM_YEARS})</Label>
            <Input id="loan-years" type="number" inputMode="decimal" min="0" max={MAX_LOAN_TERM_YEARS} step="any" value={options.years} onChange={(event) => setOptions({ ...options, years: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}