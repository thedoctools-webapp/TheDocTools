import { useState } from "react";
import { HelpCircle, Check, X, RotateCcw, Trophy } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const questions = [
  { q: "What is the capital of France?", options: ["London", "Berlin", "Paris", "Madrid"], answer: 2 },
  { q: "Which planet is known as the Red Planet?", options: ["Venus", "Mars", "Jupiter", "Saturn"], answer: 1 },
  { q: "What is the largest mammal?", options: ["Elephant", "Blue Whale", "Giraffe", "Hippopotamus"], answer: 1 },
  { q: "Who painted the Mona Lisa?", options: ["Van Gogh", "Picasso", "Da Vinci", "Michelangelo"], answer: 2 },
  { q: "What is the chemical symbol for gold?", options: ["Ag", "Fe", "Au", "Cu"], answer: 2 },
  { q: "Which ocean is the largest?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], answer: 3 },
  { q: "What year did World War II end?", options: ["1943", "1944", "1945", "1946"], answer: 2 },
  { q: "What is the hardest natural substance?", options: ["Gold", "Iron", "Diamond", "Platinum"], answer: 2 },
  { q: "Which country has the most people?", options: ["USA", "India", "China", "Russia"], answer: 2 },
  { q: "How many continents are there?", options: ["5", "6", "7", "8"], answer: 2 },
];

type Stage = "intro" | "quiz" | "results";

const QuizTool = () => {
  const [stage, setStage] = useState<Stage>("intro");
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);

  const startQuiz = () => {
    setStage("quiz");
    setCurrentQuestion(0);
    setScore(0);
    setAnswers([]);
    setSelectedAnswer(null);
    setShowAnswer(false);
  };

  const selectAnswer = (index: number) => {
    if (showAnswer) return;
    setSelectedAnswer(index);
  };

  const submitAnswer = () => {
    if (selectedAnswer === null) return;
    setShowAnswer(true);
    const isCorrect = selectedAnswer === questions[currentQuestion].answer;
    if (isCorrect) setScore((s) => s + 1);
    setAnswers((prev) => [...prev, selectedAnswer]);
  };

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion((c) => c + 1);
      setSelectedAnswer(null);
      setShowAnswer(false);
    } else {
      setStage("results");
    }
  };

  const question = questions[currentQuestion];
  const progress = ((currentQuestion + 1) / questions.length) * 100;

  return (
    <UtilityToolLayout
      title="Quiz Tool"
      description="Test your knowledge with fun trivia questions"
      icon={HelpCircle}
      colorClass="bg-violet-500"
    >
      {stage === "intro" && (
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="rounded-xl border bg-card p-8">
            <HelpCircle className="h-16 w-16 mx-auto text-primary mb-4" />
            <h2 className="text-2xl font-bold mb-2">General Knowledge Quiz</h2>
            <p className="text-muted-foreground mb-6">
              Test your knowledge with {questions.length} questions. See how many you can get right!
            </p>
            <Button size="lg" onClick={startQuiz}>Start Quiz</Button>
          </div>
        </div>
      )}

      {stage === "quiz" && (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Question {currentQuestion + 1} of {questions.length}</span>
            <span>Score: {score}</span>
          </div>
          <Progress value={progress} className="h-2" />

          <div className="rounded-xl border bg-card p-6">
            <h2 className="text-xl font-semibold mb-6">{question.q}</h2>
            <div className="space-y-3">
              {question.options.map((option, i) => {
                const isSelected = selectedAnswer === i;
                const isCorrect = i === question.answer;
                const showCorrect = showAnswer && isCorrect;
                const showWrong = showAnswer && isSelected && !isCorrect;

                return (
                  <button
                    key={i}
                    onClick={() => selectAnswer(i)}
                    disabled={showAnswer}
                    className={cn(
                      "w-full text-left rounded-lg border p-4 transition-all flex items-center justify-between",
                      !showAnswer && isSelected && "border-primary bg-primary/10",
                      !showAnswer && !isSelected && "hover:border-muted-foreground",
                      showCorrect && "border-green-500 bg-green-500/10",
                      showWrong && "border-red-500 bg-red-500/10"
                    )}
                  >
                    <span>{option}</span>
                    {showCorrect && <Check className="h-5 w-5 text-green-500" />}
                    {showWrong && <X className="h-5 w-5 text-red-500" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              {!showAnswer ? (
                <Button onClick={submitAnswer} disabled={selectedAnswer === null}>
                  Submit Answer
                </Button>
              ) : (
                <Button onClick={nextQuestion}>
                  {currentQuestion < questions.length - 1 ? "Next Question" : "See Results"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {stage === "results" && (
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="rounded-xl border bg-card p-8">
            <Trophy className={cn("h-16 w-16 mx-auto mb-4", score >= 7 ? "text-yellow-500" : score >= 5 ? "text-gray-400" : "text-orange-600")} />
            <h2 className="text-2xl font-bold mb-2">Quiz Complete!</h2>
            <p className="text-5xl font-bold text-primary my-6">
              {score} / {questions.length}
            </p>
            <p className="text-muted-foreground mb-6">
              {score >= 8 ? "Excellent! You're a genius!" : score >= 6 ? "Great job! Well done!" : score >= 4 ? "Good effort! Keep learning!" : "Keep practicing!"}
            </p>
            <Button onClick={startQuiz}>
              <RotateCcw className="h-4 w-4 mr-2" /> Try Again
            </Button>
          </div>

          <div className="rounded-xl border bg-card p-4 text-left">
            <h3 className="font-semibold mb-3">Review Answers</h3>
            <div className="space-y-2 text-sm">
              {questions.map((q, i) => (
                <div key={i} className="flex items-start gap-2">
                  {answers[i] === q.answer ? (
                    <Check className="h-4 w-4 text-green-500 mt-0.5" />
                  ) : (
                    <X className="h-4 w-4 text-red-500 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium">{q.q}</p>
                    <p className="text-muted-foreground">Correct: {q.options[q.answer]}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default QuizTool;
