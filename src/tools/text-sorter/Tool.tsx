import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { TextSortOrder } from "./engine";
import config from "./tool.config";

const ORDERS: { value: TextSortOrder; label: string }[] = [
  { value: "az", label: "A to Z" },
  { value: "za", label: "Z to A" },
  { value: "num", label: "Numeric" },
];

export default function TextSorterTool() {
  return (
    <TextToolShell<{ order: TextSortOrder }>
      config={config}
      icon={ArrowUpDown}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ order: "az" }}
      actionLabel={(options) => `Sort ${ORDERS.find((order) => order.value === options.order)?.label ?? "A to Z"}`}
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sorting order">
          {ORDERS.map((order) => (
            <Button key={order.value} type="button" size="sm" variant={options.order === order.value ? "default" : "outline"} aria-pressed={options.order === order.value} onClick={() => setOptions({ order: order.value })}>{order.label}</Button>
          ))}
        </div>
      )}
      specs={{ input: "Text lines", output: "Sorted text", maxSize: "1 MB" }}
    />
  );
}