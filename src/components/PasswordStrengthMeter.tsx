import { cn } from "@/lib/utils";

interface PasswordStrengthMeterProps {
  password: string;
}

const calcStrength = (pw: string) => {
  if (!pw) return { score: 0, label: "", entropy: 0 };
  let poolSize = 0;
  if (/[a-z]/.test(pw)) poolSize += 26;
  if (/[A-Z]/.test(pw)) poolSize += 26;
  if (/[0-9]/.test(pw)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) poolSize += 32;
  const entropy = pw.length * Math.log2(poolSize || 1);
  const score = entropy < 28 ? 1 : entropy < 36 ? 2 : entropy < 60 ? 3 : 4;
  const labels = ["", "Weak", "Fair", "Strong", "Very Strong"];
  return { score, label: labels[score], entropy: Math.round(entropy) };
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
        <span className="text-[10px] font-mono text-muted-foreground">{entropy} bits entropy</span>
      </div>
    </div>
  );
};

export default PasswordStrengthMeter;
