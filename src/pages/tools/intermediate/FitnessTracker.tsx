import { useState } from "react";
import { Dumbbell, Plus, Trash2, Calendar, TrendingUp } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weight: number;
}

interface Workout {
  id: string;
  date: string;
  type: string;
  exercises: Exercise[];
  duration: number;
  calories: number;
}

const workoutTypes = ["Strength", "Cardio", "HIIT", "Yoga", "Flexibility", "CrossFit"];

const FitnessTracker = () => {
  const [workouts, setWorkouts] = useLocalStorage<Workout[]>("fitness-tracker", []);
  const [isAdding, setIsAdding] = useState(false);

  const [type, setType] = useState("Strength");
  const [duration, setDuration] = useState("");
  const [calories, setCalories] = useState("");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exerciseName, setExerciseName] = useState("");
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");

  const resetForm = () => {
    setType("Strength");
    setDuration("");
    setCalories("");
    setExercises([]);
    setIsAdding(false);
  };

  const addExercise = () => {
    if (!exerciseName.trim()) return;
    setExercises((prev) => [...prev, {
      id: Date.now().toString(),
      name: exerciseName,
      sets: parseInt(sets) || 3,
      reps: parseInt(reps) || 10,
      weight: parseInt(weight) || 0,
    }]);
    setExerciseName("");
    setSets("");
    setReps("");
    setWeight("");
  };

  const removeExercise = (id: string) => {
    setExercises((prev) => prev.filter((e) => e.id !== id));
  };

  const saveWorkout = () => {
    const newWorkout: Workout = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      type,
      exercises,
      duration: parseInt(duration) || 30,
      calories: parseInt(calories) || 200,
    };
    setWorkouts((prev) => [newWorkout, ...prev]);
    resetForm();
  };

  const deleteWorkout = (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

  const weeklyData = () => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split("T")[0];
    });

    return last7Days.map((date) => {
      const dayWorkouts = workouts.filter((w) => w.date.split("T")[0] === date);
      return {
        day: new Date(date).toLocaleDateString("en-US", { weekday: "short" }),
        calories: dayWorkouts.reduce((sum, w) => sum + w.calories, 0),
        duration: dayWorkouts.reduce((sum, w) => sum + w.duration, 0),
      };
    });
  };

  const totalStats = {
    workouts: workouts.length,
    calories: workouts.reduce((sum, w) => sum + w.calories, 0),
    duration: workouts.reduce((sum, w) => sum + w.duration, 0),
  };

  return (
    <UtilityToolLayout
      title="Fitness Tracker"
      description="Track workouts, sets, reps, and calories"
      icon={Dumbbell}
      colorClass="bg-red-500"
    >
      {isAdding ? (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Log Workout</h2>
            <Button variant="ghost" onClick={resetForm}>Cancel</Button>
          </div>

          <div className="rounded-xl border bg-card p-6 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{workoutTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Duration (min)" />
              <Input type="number" value={calories} onChange={(e) => setCalories(e.target.value)} placeholder="Calories" />
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold mb-3">Exercises</h3>
              <div className="grid grid-cols-4 gap-2 mb-3">
                <Input value={exerciseName} onChange={(e) => setExerciseName(e.target.value)} placeholder="Exercise name" />
                <Input type="number" value={sets} onChange={(e) => setSets(e.target.value)} placeholder="Sets" />
                <Input type="number" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="Reps" />
                <Input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Weight (lb)" />
              </div>
              <Button variant="outline" size="sm" onClick={addExercise}><Plus className="h-4 w-4" /> Add Exercise</Button>

              {exercises.length > 0 && (
                <div className="mt-4 space-y-2">
                  {exercises.map((ex) => (
                    <div key={ex.id} className="flex items-center justify-between rounded bg-muted p-3">
                      <span className="font-medium">{ex.name}</span>
                      <span className="text-sm text-muted-foreground">{ex.sets} × {ex.reps} @ {ex.weight}lb</span>
                      <Button variant="ghost" size="icon" onClick={() => removeExercise(ex.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button onClick={saveWorkout} className="w-full">Save Workout</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Your Fitness Dashboard</h2>
            <Button onClick={() => setIsAdding(true)}><Plus className="h-4 w-4" /> Log Workout</Button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border bg-card p-4 text-center">
              <Dumbbell className="h-6 w-6 mx-auto text-primary mb-2" />
              <p className="text-2xl font-bold">{totalStats.workouts}</p>
              <p className="text-sm text-muted-foreground">Total Workouts</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <TrendingUp className="h-6 w-6 mx-auto text-orange-500 mb-2" />
              <p className="text-2xl font-bold">{totalStats.calories}</p>
              <p className="text-sm text-muted-foreground">Calories Burned</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <Calendar className="h-6 w-6 mx-auto text-green-500 mb-2" />
              <p className="text-2xl font-bold">{totalStats.duration}</p>
              <p className="text-sm text-muted-foreground">Total Minutes</p>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold mb-4">Weekly Activity</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeklyData()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="calories" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border bg-card">
            <h3 className="font-semibold p-4 border-b">Recent Workouts</h3>
            {workouts.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">No workouts logged yet</p>
            ) : (
              <div className="divide-y">
                {workouts.slice(0, 5).map((workout) => (
                  <div key={workout.id} className="flex items-center justify-between p-4">
                    <div>
                      <p className="font-semibold">{workout.type}</p>
                      <p className="text-sm text-muted-foreground">
                        {workout.exercises.length} exercises • {workout.duration} min • {workout.calories} cal
                      </p>
                      <p className="text-xs text-muted-foreground">{new Date(workout.date).toLocaleDateString()}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => deleteWorkout(workout.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default FitnessTracker;
