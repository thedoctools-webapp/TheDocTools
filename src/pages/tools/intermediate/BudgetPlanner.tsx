import { useState } from "react";
import { PiggyBank, Plus, Trash2, AlertTriangle, TrendingUp } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface BudgetCategory {
  id: string;
  name: string;
  limit: number;
  spent: number;
  color: string;
}

const defaultCategories: BudgetCategory[] = [
  { id: "1", name: "Food & Dining", limit: 500, spent: 0, color: "#10b981" },
  { id: "2", name: "Transportation", limit: 200, spent: 0, color: "#3b82f6" },
  { id: "3", name: "Shopping", limit: 300, spent: 0, color: "#f59e0b" },
  { id: "4", name: "Entertainment", limit: 150, spent: 0, color: "#8b5cf6" },
  { id: "5", name: "Bills & Utilities", limit: 400, spent: 0, color: "#ef4444" },
];

const BudgetPlanner = () => {
  const [categories, setCategories] = useLocalStorage<BudgetCategory[]>("budget-planner", defaultCategories);
  const [monthlyIncome, setMonthlyIncome] = useLocalStorage("budget-income", 3000);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [spendAmount, setSpendAmount] = useState("");
  const [spendCategory, setSpendCategory] = useState("");

  const totalBudget = categories.reduce((sum, c) => sum + c.limit, 0);
  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0);
  const remaining = monthlyIncome - totalSpent;

  const addCategory = () => {
    if (!newName.trim() || !newLimit) return;
    const colors = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#ec4899", "#06b6d4"];
    setCategories((prev) => [...prev, {
      id: Date.now().toString(),
      name: newName,
      limit: parseFloat(newLimit),
      spent: 0,
      color: colors[prev.length % colors.length],
    }]);
    setNewName("");
    setNewLimit("");
    setIsAdding(false);
  };

  const deleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const addExpense = () => {
    if (!spendAmount || !spendCategory) return;
    setCategories((prev) => prev.map((c) => 
      c.id === spendCategory ? { ...c, spent: c.spent + parseFloat(spendAmount) } : c
    ));
    setSpendAmount("");
    setSpendCategory("");
  };

  const resetMonth = () => {
    setCategories((prev) => prev.map((c) => ({ ...c, spent: 0 })));
  };

  const chartData = categories.map((c) => ({
    name: c.name,
    spent: c.spent,
    limit: c.limit,
    color: c.color,
  }));

  return (
    <UtilityToolLayout
      title="Budget Planner"
      description="Monthly budgeting with category limits"
      icon={PiggyBank}
      colorClass="bg-green-500"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="rounded-xl border bg-card p-4 text-center">
            <p className="text-sm text-muted-foreground">Monthly Income</p>
            <Input
              type="number"
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(parseFloat(e.target.value) || 0)}
              className="text-center text-xl font-bold border-none bg-transparent mt-1"
            />
          </div>
          <div className="rounded-xl border bg-card p-4 text-center">
            <p className="text-sm text-muted-foreground">Total Budget</p>
            <p className="text-2xl font-bold">${totalBudget}</p>
          </div>
          <div className="rounded-xl border bg-card p-4 text-center">
            <p className="text-sm text-muted-foreground">Total Spent</p>
            <p className="text-2xl font-bold text-orange-500">${totalSpent.toFixed(2)}</p>
          </div>
          <div className="rounded-xl border bg-card p-4 text-center">
            <p className="text-sm text-muted-foreground">Remaining</p>
            <p className={cn("text-2xl font-bold", remaining >= 0 ? "text-green-500" : "text-red-500")}>${remaining.toFixed(2)}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Budget Categories</h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={resetMonth}>Reset Month</Button>
                <Button size="sm" onClick={() => setIsAdding(true)}><Plus className="h-4 w-4" /> Add</Button>
              </div>
            </div>

            {isAdding && (
              <div className="rounded-xl border bg-card p-4 flex gap-2">
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Category name" />
                <Input type="number" value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="Limit" className="w-24" />
                <Button onClick={addCategory}>Add</Button>
                <Button variant="ghost" onClick={() => setIsAdding(false)}>Cancel</Button>
              </div>
            )}

            <div className="space-y-3">
              {categories.map((category) => {
                const percentage = (category.spent / category.limit) * 100;
                const isOverBudget = category.spent > category.limit;

                return (
                  <div key={category.id} className="rounded-xl border bg-card p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
                        <span className="font-medium">{category.name}</span>
                        {isOverBudget && <AlertTriangle className="h-4 w-4 text-red-500" />}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => deleteCategory(category.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <Progress value={Math.min(percentage, 100)} className="h-2 mb-2" />
                    <div className="flex justify-between text-sm">
                      <span className={cn(isOverBudget ? "text-red-500" : "text-muted-foreground")}>
                        ${category.spent.toFixed(2)} spent
                      </span>
                      <span className="text-muted-foreground">${category.limit} limit</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border bg-card p-4">
              <h3 className="font-semibold mb-4">Add Expense</h3>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Amount</Label>
                  <Input type="number" value={spendAmount} onChange={(e) => setSpendAmount(e.target.value)} placeholder="0.00" />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <select
                    value={spendCategory}
                    onChange={(e) => setSpendCategory(e.target.value)}
                    className="w-full rounded-md border bg-background px-3 py-2"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <Button onClick={addExpense} className="w-full">Add Expense</Button>
              </div>
            </div>

            <div className="rounded-xl border bg-card p-4">
              <h3 className="font-semibold mb-4">Spending Overview</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
                  <Bar dataKey="spent" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default BudgetPlanner;
