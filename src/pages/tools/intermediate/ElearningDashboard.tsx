import { useState } from "react";
import { GraduationCap, Play, CheckCircle, Clock, BookOpen } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Lesson {
  id: string;
  title: string;
  duration: number;
  completed: boolean;
}

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  color: string;
  lessons: Lesson[];
}

const initialCourses: Course[] = [
  {
    id: "1", title: "React Fundamentals", description: "Learn the basics of React", category: "Programming", color: "from-blue-500 to-cyan-500",
    lessons: [
      { id: "1-1", title: "Introduction to React", duration: 15, completed: false },
      { id: "1-2", title: "Components & Props", duration: 20, completed: false },
      { id: "1-3", title: "State & Lifecycle", duration: 25, completed: false },
      { id: "1-4", title: "Handling Events", duration: 18, completed: false },
      { id: "1-5", title: "Conditional Rendering", duration: 12, completed: false },
    ],
  },
  {
    id: "2", title: "TypeScript Essentials", description: "Master TypeScript basics", category: "Programming", color: "from-purple-500 to-pink-500",
    lessons: [
      { id: "2-1", title: "Types & Interfaces", duration: 20, completed: false },
      { id: "2-2", title: "Functions & Generics", duration: 25, completed: false },
      { id: "2-3", title: "Classes & Modules", duration: 22, completed: false },
      { id: "2-4", title: "Advanced Types", duration: 30, completed: false },
    ],
  },
  {
    id: "3", title: "UI/UX Design Basics", description: "Fundamentals of design", category: "Design", color: "from-orange-500 to-red-500",
    lessons: [
      { id: "3-1", title: "Design Principles", duration: 18, completed: false },
      { id: "3-2", title: "Color Theory", duration: 15, completed: false },
      { id: "3-3", title: "Typography", duration: 12, completed: false },
      { id: "3-4", title: "Layout & Spacing", duration: 20, completed: false },
      { id: "3-5", title: "User Research", duration: 25, completed: false },
    ],
  },
];

const ElearningDashboard = () => {
  const [courses, setCourses] = useLocalStorage<Course[]>("elearning-courses", initialCourses);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const toggleLesson = (courseId: string, lessonId: string) => {
    setCourses((prev) => prev.map((c) => 
      c.id === courseId 
        ? { ...c, lessons: c.lessons.map((l) => l.id === lessonId ? { ...l, completed: !l.completed } : l) }
        : c
    ));
    if (selectedCourse?.id === courseId) {
      setSelectedCourse((prev) => prev ? {
        ...prev,
        lessons: prev.lessons.map((l) => l.id === lessonId ? { ...l, completed: !l.completed } : l),
      } : null);
    }
  };

  const getCourseProgress = (course: Course) => {
    const completed = course.lessons.filter((l) => l.completed).length;
    return Math.round((completed / course.lessons.length) * 100);
  };

  const getTotalTime = (course: Course) => {
    return course.lessons.reduce((sum, l) => sum + l.duration, 0);
  };

  const totalProgress = Math.round(
    courses.reduce((sum, c) => sum + getCourseProgress(c), 0) / courses.length
  );

  if (selectedCourse) {
    return (
      <UtilityToolLayout title="E-learning Dashboard" description="Track your course progress" icon={GraduationCap} colorClass="bg-emerald-500">
        <div className="space-y-6">
          <Button variant="ghost" onClick={() => setSelectedCourse(null)}>← Back to Courses</Button>

          <div className={cn("rounded-2xl p-8 bg-gradient-to-r text-white", selectedCourse.color)}>
            <span className="text-sm opacity-80">{selectedCourse.category}</span>
            <h2 className="text-3xl font-bold mt-1">{selectedCourse.title}</h2>
            <p className="opacity-80 mt-2">{selectedCourse.description}</p>
            <div className="flex items-center gap-4 mt-4 text-sm">
              <span className="flex items-center gap-1"><BookOpen className="h-4 w-4" /> {selectedCourse.lessons.length} lessons</span>
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {getTotalTime(selectedCourse)} min</span>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1">
                <span>Progress</span>
                <span>{getCourseProgress(selectedCourse)}%</span>
              </div>
              <Progress value={getCourseProgress(selectedCourse)} className="h-2 bg-white/30" />
            </div>
          </div>

          <div className="rounded-xl border bg-card">
            <h3 className="font-semibold p-4 border-b">Lessons</h3>
            <div className="divide-y">
              {selectedCourse.lessons.map((lesson, i) => (
                <button
                  key={lesson.id}
                  onClick={() => toggleLesson(selectedCourse.id, lesson.id)}
                  className="w-full flex items-center gap-4 p-4 text-left hover:bg-muted/50 transition-colors"
                >
                  <div className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center",
                    lesson.completed ? "bg-green-500 text-white" : "bg-muted"
                  )}>
                    {lesson.completed ? <CheckCircle className="h-5 w-5" /> : <Play className="h-4 w-4" />}
                  </div>
                  <div className="flex-1">
                    <p className={cn("font-medium", lesson.completed && "line-through text-muted-foreground")}>
                      {i + 1}. {lesson.title}
                    </p>
                    <p className="text-sm text-muted-foreground">{lesson.duration} min</p>
                  </div>
                  {lesson.completed && <span className="text-xs text-green-500 font-medium">Completed</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </UtilityToolLayout>
    );
  }

  return (
    <UtilityToolLayout title="E-learning Dashboard" description="Track your course progress" icon={GraduationCap} colorClass="bg-emerald-500">
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border bg-card p-4 text-center">
            <GraduationCap className="h-6 w-6 mx-auto text-primary mb-2" />
            <p className="text-2xl font-bold">{courses.length}</p>
            <p className="text-sm text-muted-foreground">Courses</p>
          </div>
          <div className="rounded-xl border bg-card p-4 text-center">
            <BookOpen className="h-6 w-6 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold">{courses.reduce((sum, c) => sum + c.lessons.length, 0)}</p>
            <p className="text-sm text-muted-foreground">Lessons</p>
          </div>
          <div className="rounded-xl border bg-card p-4 text-center">
            <CheckCircle className="h-6 w-6 mx-auto text-green-500 mb-2" />
            <p className="text-2xl font-bold">{totalProgress}%</p>
            <p className="text-sm text-muted-foreground">Complete</p>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-4">My Courses</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <button
                key={course.id}
                onClick={() => setSelectedCourse(course)}
                className="text-left rounded-xl border bg-card overflow-hidden hover:border-primary transition-colors"
              >
                <div className={cn("h-24 bg-gradient-to-r p-4 flex flex-col justify-end text-white", course.color)}>
                  <span className="text-xs opacity-80">{course.category}</span>
                  <h3 className="font-semibold">{course.title}</h3>
                </div>
                <div className="p-4">
                  <p className="text-sm text-muted-foreground mb-3">{course.description}</p>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span>{course.lessons.filter((l) => l.completed).length}/{course.lessons.length} lessons</span>
                    <span className="font-semibold">{getCourseProgress(course)}%</span>
                  </div>
                  <Progress value={getCourseProgress(course)} className="h-2" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default ElearningDashboard;
