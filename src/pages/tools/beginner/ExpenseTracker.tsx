import { useState } from "react";
import { Wallet, Plus, Trash2, TrendingUp, TrendingDown } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  date: string;
}

const categories = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Health", "Salary", "Other"];
const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#6b7280"];

const ExpenseTracker = () => {
  const [transactions, setTransactions] = useLocalStorage<Transaction[]>("expense-tracker", []);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("Other");

  const addTransaction = () => {
    if (!description.trim() || !amount) return;
    const newTransaction: Transaction = {
      id: Date.now().toString(),
      description: description.trim(),
      amount: parseFloat(amount),
      type,
      category,
      date: new Date().toISOString(),
    };
    setTransactions((prev) => [newTransaction, ...prev]);
    setDescription("");
    setAmount("");
  };

  const deleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const income = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const expenses = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const balance = income - expenses;

  const expensesByCategory = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {} as Record<string, number>);

  const chartData = Object.entries(expensesByCategory).map(([name, value]) => ({ name, value }));

  return (
    <UtilityToolLayout
      title="Expense Tracker"
      description="Track income and expenses with visualizations"
      icon={Wallet}
      colorClass="bg-teal-500"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground">Balance</p>
              <p className={cn("text-2xl font-bold", balance >= 0 ? "text-green-500" : "text-red-500")}>
                ${balance.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                <TrendingUp className="h-3 w-3 text-green-500" /> Income
              </p>
              <p className="text-2xl font-bold text-green-500">${income.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                <TrendingDown className="h-3 w-3 text-red-500" /> Expenses
              </p>
              <p className="text-2xl font-bold text-red-500">${expenses.toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4 space-y-4">
            <h3 className="font-semibold">Add Transaction</h3>
            <div className="flex gap-2">
              <Button variant={type === "expense" ? "default" : "outline"} size="sm" onClick={() => setType("expense")}>
                Expense
              </Button>
              <Button variant={type === "income" ? "default" : "outline"} size="sm" onClick={() => setType("income")}>
                Income
              </Button>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g., Groceries" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount ($)</Label>
                <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button className="w-full" onClick={addTransaction}>
              <Plus className="h-4 w-4" /> Add Transaction
            </Button>
          </div>

          <div className="rounded-xl border bg-card p-4 max-h-80 overflow-y-auto">
            <h3 className="font-semibold mb-3">Recent Transactions</h3>
            {transactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No transactions yet</p>
            ) : (
              <div className="space-y-2">
                {transactions.slice(0, 10).map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded bg-muted p-3">
                    <div>
                      <p className="font-medium">{t.description}</p>
                      <p className="text-xs text-muted-foreground">{t.category}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("font-semibold", t.type === "income" ? "text-green-500" : "text-red-500")}>
                        {t.type === "income" ? "+" : "-"}${t.amount.toFixed(2)}
                      </span>
                      <Button size="icon" variant="ghost" onClick={() => deleteTransaction(t.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold mb-4">Expenses by Category</h3>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No expense data to display</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                  {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default ExpenseTracker;
