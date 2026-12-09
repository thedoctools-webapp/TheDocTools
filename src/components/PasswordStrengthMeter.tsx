import { cn } from "@/lib/utils";
import { estimatePasswordStrength } from "@/tools/shared/passwordStrength";

interface PasswordStrengthMeterProps {
  password: string;
}

const calcStrength = (pw: string) => {
  if (!pw) return { score: 0, label: "", entropy: 0 };
  const { score, level, bits } = estimatePasswordStrength(pw);
  return { score, label: level, entropy: bits };
};

const PasswordStrengthMeter = ({ password }: PasswordStrengthMeterProps) => {
  const { score, label, entropy } = calcStrength(password);
  if (!password) return null;

  const colors = ["", "bg-destructive", "bg-warning", "bg-primary", "bg-accent"];
  const textColors = ["", "text-destructive", "text-warning", "text-primary", "text-accent"];

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= score ? colors[score] : "bg-muted")} />
        ))}
      </div>
      <div className="flex justify-between items-center">
        <span className={cn("text-xs font-medium", textColors[score])}>{label}</span>
        <span className="text-[10px] font-mono text-muted-foreground">about {entropy} bits</span>
      </div>
    </div>
  );
};

export default PasswordStrengthMeter;
