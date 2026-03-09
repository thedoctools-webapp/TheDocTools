import { useState } from "react";
import { Quote, RefreshCw, Copy, Check } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const quotes = [
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Innovation distinguishes between a leader and a follower.", author: "Steve Jobs" },
  { text: "Stay hungry, stay foolish.", author: "Steve Jobs" },
  { text: "Life is what happens when you're busy making other plans.", author: "John Lennon" },
  { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
  { text: "It is during our darkest moments that we must focus to see the light.", author: "Aristotle" },
  { text: "The only impossible journey is the one you never begin.", author: "Tony Robbins" },
  { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
  { text: "Your time is limited, don't waste it living someone else's life.", author: "Steve Jobs" },
  { text: "The only limit to our realization of tomorrow is our doubts of today.", author: "Franklin D. Roosevelt" },
  { text: "Do what you can, with what you have, where you are.", author: "Theodore Roosevelt" },
  { text: "Everything you've ever wanted is on the other side of fear.", author: "George Addair" },
  { text: "Happiness is not something ready made. It comes from your own actions.", author: "Dalai Lama" },
];

const QuoteGenerator = () => {
  const [currentQuote, setCurrentQuote] = useState(quotes[Math.floor(Math.random() * quotes.length)]);
  const [copied, setCopied] = useState(false);

  const getRandomQuote = () => {
    let newQuote = quotes[Math.floor(Math.random() * quotes.length)];
    while (newQuote.text === currentQuote.text && quotes.length > 1) {
      newQuote = quotes[Math.floor(Math.random() * quotes.length)];
    }
    setCurrentQuote(newQuote);
    setCopied(false);
  };

  const copyQuote = async () => {
    await navigator.clipboard.writeText(`"${currentQuote.text}" — ${currentQuote.author}`);
    setCopied(true);
    toast.success("Quote copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <UtilityToolLayout
      title="Quote Generator"
      description="Random inspirational quotes to brighten your day"
      icon={Quote}
      colorClass="bg-purple-500"
    >
      <div className="flex flex-col items-center gap-8">
        <div className="rounded-2xl border bg-card p-8 shadow-sm max-w-2xl text-center">
          <Quote className="h-10 w-10 text-primary mx-auto mb-4 opacity-50" />
          <p className="text-2xl font-medium text-foreground leading-relaxed mb-4">
            "{currentQuote.text}"
          </p>
          <p className="text-lg text-muted-foreground">— {currentQuote.author}</p>
        </div>

        <div className="flex gap-4">
          <Button variant="outline" onClick={copyQuote}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied!" : "Copy"}
          </Button>
          <Button onClick={getRandomQuote}>
            <RefreshCw className="h-4 w-4" /> New Quote
          </Button>
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default QuoteGenerator;
