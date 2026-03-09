import { useState } from "react";
import { Vote, Plus, Trash2, BarChart3, Check } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface PollOption {
  id: string;
  text: string;
  votes: number;
}

interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  createdAt: string;
  votedOption: string | null;
}

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

const PollVoting = () => {
  const [polls, setPolls] = useLocalStorage<Poll[]>("poll-voting", []);
  const [isCreating, setIsCreating] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", ""]);

  const resetForm = () => {
    setQuestion("");
    setOptions(["", "", ""]);
    setIsCreating(false);
  };

  const addOption = () => {
    if (options.length < 6) setOptions((prev) => [...prev, ""]);
  };

  const updateOption = (index: number, value: string) => {
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));
  };

  const removeOption = (index: number) => {
    if (options.length > 2) setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const createPoll = () => {
    const validOptions = options.filter((o) => o.trim());
    if (!question.trim() || validOptions.length < 2) return;

    setPolls((prev) => [{
      id: Date.now().toString(),
      question,
      options: validOptions.map((text, i) => ({ id: `opt-${i}`, text, votes: 0 })),
      createdAt: new Date().toISOString(),
      votedOption: null,
    }, ...prev]);
    resetForm();
  };

  const vote = (pollId: string, optionId: string) => {
    setPolls((prev) => prev.map((p) => {
      if (p.id !== pollId || p.votedOption) return p;
      return {
        ...p,
        options: p.options.map((o) => o.id === optionId ? { ...o, votes: o.votes + 1 } : o),
        votedOption: optionId,
      };
    }));
  };

  const deletePoll = (id: string) => {
    setPolls((prev) => prev.filter((p) => p.id !== id));
  };

  const getTotalVotes = (poll: Poll) => poll.options.reduce((sum, o) => sum + o.votes, 0);

  return (
    <UtilityToolLayout
      title="Poll / Voting"
      description="Create polls and vote with live results"
      icon={Vote}
      colorClass="bg-purple-500"
    >
      {isCreating ? (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Create Poll</h2>
            <Button variant="ghost" onClick={resetForm}>Cancel</Button>
          </div>

          <div className="rounded-xl border bg-card p-6 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Question</label>
              <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you want to ask?" />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Options</label>
              {options.map((opt, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={opt} onChange={(e) => updateOption(i, e.target.value)} placeholder={`Option ${i + 1}`} />
                  {options.length > 2 && (
                    <Button variant="ghost" size="icon" onClick={() => removeOption(i)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              {options.length < 6 && (
                <Button variant="outline" size="sm" onClick={addOption}>
                  <Plus className="h-4 w-4" /> Add Option
                </Button>
              )}
            </div>

            <Button onClick={createPoll} className="w-full">Create Poll</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Polls</h2>
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="h-4 w-4" /> Create Poll
            </Button>
          </div>

          {polls.length === 0 ? (
            <div className="text-center py-12 rounded-xl border bg-card">
              <Vote className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No polls yet. Create your first poll!</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {polls.map((poll) => {
                const totalVotes = getTotalVotes(poll);
                const chartData = poll.options.map((o) => ({ name: o.text, votes: o.votes }));

                return (
                  <div key={poll.id} className="rounded-xl border bg-card p-6">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-semibold">{poll.question}</h3>
                      <Button variant="ghost" size="icon" onClick={() => deletePoll(poll.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {poll.votedOption ? (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          {poll.options.map((opt, i) => {
                            const percentage = totalVotes > 0 ? (opt.votes / totalVotes) * 100 : 0;
                            const isVoted = poll.votedOption === opt.id;

                            return (
                              <div key={opt.id} className="relative">
                                <div className="flex items-center justify-between mb-1">
                                  <span className={cn("flex items-center gap-1", isVoted && "font-semibold")}>
                                    {isVoted && <Check className="h-4 w-4 text-green-500" />}
                                    {opt.text}
                                  </span>
                                  <span className="text-sm text-muted-foreground">{opt.votes} votes ({percentage.toFixed(0)}%)</span>
                                </div>
                                <div className="h-2 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{ width: `${percentage}%`, backgroundColor: COLORS[i % COLORS.length] }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <ResponsiveContainer width="100%" height={120}>
                          <BarChart data={chartData} layout="vertical">
                            <XAxis type="number" hide />
                            <YAxis dataKey="name" type="category" hide />
                            <Tooltip />
                            <Bar dataKey="votes" radius={[0, 4, 4, 0]}>
                              {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>

                        <p className="text-sm text-muted-foreground text-center">{totalVotes} total votes</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {poll.options.map((opt, i) => (
                          <button
                            key={opt.id}
                            onClick={() => vote(poll.id, opt.id)}
                            className="w-full text-left rounded-lg border p-3 hover:border-primary hover:bg-primary/5 transition-colors flex items-center gap-3"
                          >
                            <div className="h-4 w-4 rounded-full border-2" style={{ borderColor: COLORS[i % COLORS.length] }} />
                            {opt.text}
                          </button>
                        ))}
                        <p className="text-sm text-muted-foreground text-center mt-2">Click to vote</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default PollVoting;
