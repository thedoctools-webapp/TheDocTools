import { useState } from "react";
import { Target, Plus, Trash2, Flame } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Habit {
  id: string;
  name: string;
  completedDates: string[];
}

const HabitTracker = () => {
  const [habits, setHabits] = useLocalStorage<Habit[]>("habit-tracker", []);
  const [newHabit, setNewHabit] = useState("");

  const today = new Date();
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - i));
    return date;
  });

  const formatDate = (date: Date) => date.toISOString().split("T")[0];
  const formatDayName = (date: Date) => date.toLocaleDateString("en-US", { weekday: "short" });
  const formatDayNum = (date: Date) => date.getDate();

  const addHabit = () => {
    if (!newHabit.trim()) return;
    setHabits((prev) => [...prev, { id: Date.now().toString(), name: newHabit.trim(), completedDates: [] }]);
    setNewHabit("");
  };

  const deleteHabit = (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const toggleHabit = (habitId: string, date: Date) => {
    const dateStr = formatDate(date);
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const completed = h.completedDates.includes(dateStr);
        return {
          ...h,
          completedDates: completed
            ? h.completedDates.filter((d) => d !== dateStr)
            : [...h.completedDates, dateStr],
        };
      })
    );
  };

  const getStreak = (habit: Habit) => {
    let streak = 0;
    const checkDate = new Date(today);
    while (true) {
      if (habit.completedDates.includes(formatDate(checkDate))) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  };

  const getCompletionRate = (habit: Habit) => {
    const completed = weekDays.filter((d) => habit.completedDates.includes(formatDate(d))).length;
    return Math.round((completed / 7) * 100);
  };

  return (
    <UtilityToolLayout
      title="Habit Tracker"
      description="Track daily habits and build streaks"
      icon={Target}
      colorClass="bg-amber-500"
    >
      <div className="space-y-6">
        <div className="flex gap-2">
          <Input
            placeholder="Add a new habit..."
            value={newHabit}
            onChange={(e) => setNewHabit(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addHabit()}
          />
          <Button onClick={addHabit}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>

        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="grid grid-cols-[1fr,repeat(7,48px),60px,40px] gap-2 p-4 border-b bg-muted/50 items-center">
            <div className="font-semibold">Habit</div>
            {weekDays.map((day) => (
              <div key={day.toISOString()} className="text-center">
                <div className="text-xs text-muted-foreground">{formatDayName(day)}</div>
                <div className={cn("text-sm font-medium", formatDate(day) === formatDate(today) && "text-primary")}>
                  {formatDayNum(day)}
                </div>
              </div>
            ))}
            <div className="text-center text-xs font-medium">Rate</div>
            <div />
          </div>

          {habits.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">No habits yet. Add one to get started!</p>
          ) : (
            habits.map((habit) => (
              <div
                key={habit.id}
                className="grid grid-cols-[1fr,repeat(7,48px),60px,40px] gap-2 p-4 border-b last:border-b-0 items-center"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">{habit.name}</span>
                  {getStreak(habit) > 0 && (
                    <span className="flex items-center gap-1 text-xs text-orange-500">
                      <Flame className="h-3 w-3" /> {getStreak(habit)}
                    </span>
                  )}
                </div>
                {weekDays.map((day) => {
                  const isCompleted = habit.completedDates.includes(formatDate(day));
                  const isToday = formatDate(day) === formatDate(today);
                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => toggleHabit(habit.id, day)}
                      className={cn(
                        "h-10 w-10 mx-auto rounded-lg border-2 transition-all",
                        isCompleted
                          ? "bg-primary border-primary"
                          : "border-muted hover:border-muted-foreground",
                        isToday && !isCompleted && "border-primary/50"
                      )}
                    />
                  );
                })}
                <div className="text-center">
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      getCompletionRate(habit) >= 70
                        ? "text-green-500"
                        : getCompletionRate(habit) >= 40
                        ? "text-yellow-500"
                        : "text-muted-foreground"
                    )}
                  >
                    {getCompletionRate(habit)}%
                  </span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteHabit(habit.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        {habits.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground">Total Habits</p>
              <p className="text-2xl font-bold">{habits.length}</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground">Completed Today</p>
              <p className="text-2xl font-bold text-green-500">
                {habits.filter((h) => h.completedDates.includes(formatDate(today))).length}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-sm text-muted-foreground">Best Streak</p>
              <p className="text-2xl font-bold text-orange-500 flex items-center justify-center gap-1">
                <Flame className="h-5 w-5" />
                {Math.max(...habits.map(getStreak), 0)}
              </p>
            </div>
          </div>
        )}
      </div>
    </UtilityToolLayout>
  );
};

export default HabitTracker;
