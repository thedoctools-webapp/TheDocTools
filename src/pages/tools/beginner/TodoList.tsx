import { useState } from "react";
import { CheckSquare, Plus, Trash2, Edit2, Check, X } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Todo {
  id: string;
  text: string;
  completed: boolean;
}

const TodoList = () => {
  const [todos, setTodos] = useLocalStorage<Todo[]>("todo-list-items", []);
  const [newTodo, setNewTodo] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");

  const addTodo = () => {
    if (!newTodo.trim()) return;
    setTodos((prev) => [...prev, { id: Date.now().toString(), text: newTodo.trim(), completed: false }]);
    setNewTodo("");
  };

  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const deleteTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const startEdit = (todo: Todo) => {
    setEditingId(todo.id);
    setEditText(todo.text);
  };

  const saveEdit = () => {
    if (!editText.trim() || !editingId) return;
    setTodos((prev) => prev.map((t) => (t.id === editingId ? { ...t, text: editText.trim() } : t)));
    setEditingId(null);
  };

  const filteredTodos = todos.filter((t) => {
    if (filter === "active") return !t.completed;
    if (filter === "completed") return t.completed;
    return true;
  });

  return (
    <UtilityToolLayout
      title="Todo List"
      description="Add, delete, edit, mark complete tasks"
      icon={CheckSquare}
      colorClass="bg-blue-500"
    >
      <div className="space-y-6">
        <div className="flex gap-2">
          <Input
            placeholder="Add a new task..."
            value={newTodo}
            onChange={(e) => setNewTodo(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTodo()}
          />
          <Button onClick={addTodo}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>

        <div className="flex gap-2">
          {(["all", "active", "completed"] as const).map((f) => (
            <Button key={f} variant={filter === f ? "default" : "outline"} size="sm" onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Button>
          ))}
        </div>

        <div className="space-y-2">
          {filteredTodos.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">No tasks yet. Add one above!</p>
          )}
          {filteredTodos.map((todo) => (
            <div key={todo.id} className="flex items-center gap-3 rounded-lg border bg-card p-3">
              <button onClick={() => toggleTodo(todo.id)} className={cn("h-5 w-5 rounded border transition-colors", todo.completed ? "bg-primary border-primary" : "border-muted-foreground")}>
                {todo.completed && <Check className="h-4 w-4 text-primary-foreground mx-auto" />}
              </button>
              {editingId === todo.id ? (
                <>
                  <Input value={editText} onChange={(e) => setEditText(e.target.value)} className="flex-1" autoFocus />
                  <Button size="icon" variant="ghost" onClick={saveEdit}><Check className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditingId(null)}><X className="h-4 w-4" /></Button>
                </>
              ) : (
                <>
                  <span className={cn("flex-1", todo.completed && "line-through text-muted-foreground")}>{todo.text}</span>
                  <Button size="icon" variant="ghost" onClick={() => startEdit(todo)}><Edit2 className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => deleteTodo(todo.id)}><Trash2 className="h-4 w-4" /></Button>
                </>
              )}
            </div>
          ))}
        </div>

        <p className="text-sm text-muted-foreground">
          {todos.filter((t) => !t.completed).length} tasks remaining
        </p>
      </div>
    </UtilityToolLayout>
  );
};

export default TodoList;
