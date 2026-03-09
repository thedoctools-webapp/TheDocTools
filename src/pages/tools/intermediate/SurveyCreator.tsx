import { useState } from "react";
import { ClipboardList, Plus, Trash2, Eye, BarChart3 } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

interface Question {
  id: string;
  text: string;
  options: string[];
}

interface Survey {
  id: string;
  title: string;
  questions: Question[];
  responses: Record<string, Record<string, string>>;
  createdAt: string;
}

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

const SurveyCreator = () => {
  const [surveys, setSurveys] = useLocalStorage<Survey[]>("survey-creator", []);
  const [isCreating, setIsCreating] = useState(false);
  const [takingSurvey, setTakingSurvey] = useState<Survey | null>(null);
  const [viewingResults, setViewingResults] = useState<Survey | null>(null);

  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [newQuestion, setNewQuestion] = useState("");
  const [newOptions, setNewOptions] = useState(["", "", "", ""]);

  const [responses, setResponses] = useState<Record<string, string>>({});

  const resetForm = () => {
    setTitle("");
    setQuestions([]);
    setNewQuestion("");
    setNewOptions(["", "", "", ""]);
    setIsCreating(false);
  };

  const addQuestion = () => {
    if (!newQuestion.trim() || newOptions.filter((o) => o.trim()).length < 2) return;
    setQuestions((prev) => [...prev, {
      id: Date.now().toString(),
      text: newQuestion,
      options: newOptions.filter((o) => o.trim()),
    }]);
    setNewQuestion("");
    setNewOptions(["", "", "", ""]);
  };

  const removeQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const saveSurvey = () => {
    if (!title.trim() || questions.length === 0) return;
    setSurveys((prev) => [{
      id: Date.now().toString(),
      title, questions, responses: {},
      createdAt: new Date().toISOString(),
    }, ...prev]);
    resetForm();
  };

  const deleteSurvey = (id: string) => {
    setSurveys((prev) => prev.filter((s) => s.id !== id));
  };

  const submitResponse = () => {
    if (!takingSurvey || Object.keys(responses).length !== takingSurvey.questions.length) return;
    const responseId = Date.now().toString();
    setSurveys((prev) => prev.map((s) => 
      s.id === takingSurvey.id 
        ? { ...s, responses: { ...s.responses, [responseId]: responses } }
        : s
    ));
    setTakingSurvey(null);
    setResponses({});
  };

  if (isCreating) {
    return (
      <UtilityToolLayout title="Survey Creator" description="Create surveys and view results" icon={ClipboardList} colorClass="bg-teal-500">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Create Survey</h2>
            <Button variant="ghost" onClick={resetForm}>Cancel</Button>
          </div>

          <div className="rounded-xl border bg-card p-6 space-y-4">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Survey title" />

            <div className="border-t pt-4 space-y-4">
              <h3 className="font-semibold">Add Question</h3>
              <Input value={newQuestion} onChange={(e) => setNewQuestion(e.target.value)} placeholder="Question text" />
              <div className="grid grid-cols-2 gap-2">
                {newOptions.map((opt, i) => (
                  <Input key={i} value={opt} onChange={(e) => setNewOptions((prev) => prev.map((o, j) => j === i ? e.target.value : o))} placeholder={`Option ${i + 1}`} />
                ))}
              </div>
              <Button variant="outline" onClick={addQuestion}><Plus className="h-4 w-4" /> Add Question</Button>
            </div>

            {questions.length > 0 && (
              <div className="border-t pt-4 space-y-3">
                <h3 className="font-semibold">Questions ({questions.length})</h3>
                {questions.map((q, i) => (
                  <div key={q.id} className="flex items-start justify-between rounded bg-muted p-3">
                    <div>
                      <p className="font-medium">{i + 1}. {q.text}</p>
                      <p className="text-sm text-muted-foreground">{q.options.join(", ")}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeQuestion(q.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            )}

            <Button onClick={saveSurvey} className="w-full" disabled={!title.trim() || questions.length === 0}>Create Survey</Button>
          </div>
        </div>
      </UtilityToolLayout>
    );
  }

  if (takingSurvey) {
    return (
      <UtilityToolLayout title="Survey Creator" description="Create surveys and view results" icon={ClipboardList} colorClass="bg-teal-500">
        <div className="max-w-2xl mx-auto space-y-6">
          <Button variant="ghost" onClick={() => { setTakingSurvey(null); setResponses({}); }}>← Back</Button>
          <h2 className="text-2xl font-bold">{takingSurvey.title}</h2>

          <div className="space-y-6">
            {takingSurvey.questions.map((q, i) => (
              <div key={q.id} className="rounded-xl border bg-card p-6">
                <p className="font-semibold mb-4">{i + 1}. {q.text}</p>
                <RadioGroup value={responses[q.id] || ""} onValueChange={(v) => setResponses((prev) => ({ ...prev, [q.id]: v }))}>
                  {q.options.map((opt) => (
                    <div key={opt} className="flex items-center space-x-2">
                      <RadioGroupItem value={opt} id={`${q.id}-${opt}`} />
                      <Label htmlFor={`${q.id}-${opt}`}>{opt}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            ))}
          </div>

          <Button onClick={submitResponse} className="w-full" disabled={Object.keys(responses).length !== takingSurvey.questions.length}>
            Submit Response
          </Button>
        </div>
      </UtilityToolLayout>
    );
  }

  if (viewingResults) {
    const getQuestionData = (q: Question) => {
      const counts: Record<string, number> = {};
      q.options.forEach((o) => counts[o] = 0);
      Object.values(viewingResults.responses).forEach((r) => {
        if (r[q.id]) counts[r[q.id]]++;
      });
      return Object.entries(counts).map(([name, value]) => ({ name, value }));
    };

    return (
      <UtilityToolLayout title="Survey Creator" description="Create surveys and view results" icon={ClipboardList} colorClass="bg-teal-500">
        <div className="max-w-3xl mx-auto space-y-6">
          <Button variant="ghost" onClick={() => setViewingResults(null)}>← Back</Button>
          <h2 className="text-2xl font-bold">{viewingResults.title} - Results</h2>
          <p className="text-muted-foreground">{Object.keys(viewingResults.responses).length} responses</p>

          {viewingResults.questions.map((q, i) => (
            <div key={q.id} className="rounded-xl border bg-card p-6">
              <h3 className="font-semibold mb-4">{i + 1}. {q.text}</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={getQuestionData(q)} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                    {getQuestionData(q).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ))}
        </div>
      </UtilityToolLayout>
    );
  }

  return (
    <UtilityToolLayout title="Survey Creator" description="Create surveys and view results" icon={ClipboardList} colorClass="bg-teal-500">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">Your Surveys</h2>
          <Button onClick={() => setIsCreating(true)}><Plus className="h-4 w-4" /> Create Survey</Button>
        </div>

        {surveys.length === 0 ? (
          <div className="text-center py-12 rounded-xl border bg-card">
            <ClipboardList className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No surveys yet. Create your first one!</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {surveys.map((survey) => (
              <div key={survey.id} className="rounded-xl border bg-card p-6">
                <h3 className="text-lg font-semibold mb-2">{survey.title}</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {survey.questions.length} questions • {Object.keys(survey.responses).length} responses
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setTakingSurvey(survey)}>
                    <Eye className="h-4 w-4" /> Take
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setViewingResults(survey)}>
                    <BarChart3 className="h-4 w-4" /> Results
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteSurvey(survey.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UtilityToolLayout>
  );
};

export default SurveyCreator;
