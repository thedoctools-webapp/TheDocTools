import { useState } from "react";
import { Calculator as CalcIcon, Delete } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const Calculator = () => {
  const [display, setDisplay] = useState("0");
  const [history, setHistory] = useState<string[]>([]);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [pendingOperator, setPendingOperator] = useState<string | null>(null);
  const [storedValue, setStoredValue] = useState<number | null>(null);

  const inputDigit = (digit: string) => {
    if (waitingForOperand) {
      setDisplay(digit);
      setWaitingForOperand(false);
    } else {
      setDisplay(display === "0" ? digit : display + digit);
    }
  };

  const inputDecimal = () => {
    if (waitingForOperand) {
      setDisplay("0.");
      setWaitingForOperand(false);
    } else if (!display.includes(".")) {
      setDisplay(display + ".");
    }
  };

  const clear = () => {
    setDisplay("0");
    setStoredValue(null);
    setPendingOperator(null);
    setWaitingForOperand(false);
  };

  const performOperation = (nextOperator: string) => {
    const inputValue = parseFloat(display);

    if (storedValue === null) {
      setStoredValue(inputValue);
    } else if (pendingOperator) {
      const currentValue = storedValue || 0;
      let result = 0;

      switch (pendingOperator) {
        case "+": result = currentValue + inputValue; break;
        case "-": result = currentValue - inputValue; break;
        case "×": result = currentValue * inputValue; break;
        case "÷": result = inputValue !== 0 ? currentValue / inputValue : 0; break;
      }

      const expression = `${currentValue} ${pendingOperator} ${inputValue} = ${result}`;
      setHistory((prev) => [expression, ...prev.slice(0, 9)]);
      setDisplay(String(result));
      setStoredValue(result);
    }

    setWaitingForOperand(true);
    setPendingOperator(nextOperator === "=" ? null : nextOperator);
    if (nextOperator === "=") setStoredValue(null);
  };

  const buttons = [
    ["C", "±", "%", "÷"],
    ["7", "8", "9", "×"],
    ["4", "5", "6", "-"],
    ["1", "2", "3", "+"],
    ["0", ".", "⌫", "="],
  ];

  const handleClick = (btn: string) => {
    if (btn >= "0" && btn <= "9") inputDigit(btn);
    else if (btn === ".") inputDecimal();
    else if (btn === "C") clear();
    else if (btn === "⌫") setDisplay(display.length > 1 ? display.slice(0, -1) : "0");
    else if (btn === "±") setDisplay(String(-parseFloat(display)));
    else if (btn === "%") setDisplay(String(parseFloat(display) / 100));
    else performOperation(btn);
  };

  return (
    <UtilityToolLayout
      title="Calculator"
      description="Arithmetic operations with history"
      icon={CalcIcon}
      colorClass="bg-orange-500"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="mb-4 rounded-lg bg-muted p-4 text-right">
            <p className="text-3xl font-mono font-bold text-foreground truncate">{display}</p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {buttons.flat().map((btn) => (
              <Button
                key={btn}
                variant={["÷", "×", "-", "+", "="].includes(btn) ? "default" : "outline"}
                className={cn("h-14 text-xl font-semibold", btn === "0" && "col-span-1")}
                onClick={() => handleClick(btn)}
              >
                {btn === "⌫" ? <Delete className="h-5 w-5" /> : btn}
              </Button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <h3 className="mb-3 font-semibold text-foreground">History</h3>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No calculations yet</p>
          ) : (
            <div className="space-y-2">
              {history.map((item, i) => (
                <p key={i} className="rounded bg-muted px-3 py-2 font-mono text-sm">{item}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default Calculator;
