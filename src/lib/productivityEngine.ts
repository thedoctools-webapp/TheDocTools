import { LucideIcon } from "lucide-react";

// ── Input field definitions ──
export type InputType = "text" | "number" | "textarea" | "select" | "checkbox" | "slider" | "color";

export interface ToolInput {
  key: string;
  label: string;
  type: InputType;
  placeholder?: string;
  defaultValue?: string | number | boolean;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
}

export interface ToolConfig {
  name: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  category: string;
  inputs: ToolInput[];
  processLabel?: string;
  outputType: "text" | "html" | "color" | "download" | "custom";
  process: (inputs: Record<string, any>) => string | { html: string } | Promise<string | { html: string }>;
}

// ── Conversion data ──
const lengthUnits: Record<string, number> = { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 };
const weightUnits: Record<string, number> = { mg: 0.001, g: 1, kg: 1000, oz: 28.3495, lb: 453.592, ton: 907185 };
const areaUnits: Record<string, number> = { "mm²": 1e-6, "cm²": 1e-4, "m²": 1, "km²": 1e6, "in²": 6.4516e-4, "ft²": 0.092903, acre: 4046.86, ha: 10000 };
const speedUnits: Record<string, number> = { "m/s": 1, "km/h": 0.277778, mph: 0.44704, knot: 0.514444, "ft/s": 0.3048 };
const timeUnits: Record<string, number> = { ms: 0.001, s: 1, min: 60, hr: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 };
const dataUnits: Record<string, number> = { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 };

function convertUnits(value: number, from: string, to: string, units: Record<string, number>): string {
  if (!units[from] || !units[to]) return "Invalid unit";
  const base = value * units[from];
  return (base / units[to]).toLocaleString(undefined, { maximumFractionDigits: 10 });
}

const unitSelectOpts = (u: Record<string, number>) => Object.keys(u).map(k => ({ label: k, value: k }));

// ── Shared input sets for converters ──
function converterInputs(units: Record<string, number>, defaultFrom: string, defaultTo: string): ToolInput[] {
  return [
    { key: "value", label: "Value", type: "number", defaultValue: 1 },
    { key: "from", label: "From", type: "select", options: unitSelectOpts(units), defaultValue: defaultFrom },
    { key: "to", label: "To", type: "select", options: unitSelectOpts(units), defaultValue: defaultTo },
  ];
}

// ── Name lists ──
const firstNames = ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Hank", "Iris", "Jack", "Kara", "Leo", "Mia", "Noah", "Olivia", "Paul", "Quinn", "Rose", "Sam", "Tina"];
const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Davis", "Miller", "Wilson", "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin", "Garcia", "Clark"];

// ── Export all tool configs as a registry ──
export function getAllProductivityConfigs(): Omit<ToolConfig, "icon" | "colorClass">[] {
  return [
    // ── GENERATORS ──
    {
      name: "QR Code Generator", description: "Generate QR codes from text or URLs", href: "/qr-code-generator", category: "Generators",
      inputs: [
        { key: "text", label: "Text or URL", type: "text", placeholder: "https://example.com", defaultValue: "" },
      ],
      processLabel: "Generate QR Code", outputType: "custom",
      process: async (inp) => {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(inp.text || "hello", { width: 300, margin: 2 });
        return { html: `<div class="flex flex-col items-center gap-3"><img src="${url}" alt="QR Code" class="rounded-lg border" /><a href="${url}" download="qrcode.png" class="text-sm text-primary underline">Download PNG</a></div>` };
      },
    },
    {
      name: "Barcode Generator", description: "Generate barcodes from text or numbers", href: "/barcode-generator", category: "Generators",
      inputs: [
        { key: "text", label: "Text / Number", type: "text", placeholder: "123456789", defaultValue: "" },
        { key: "format", label: "Format", type: "select", options: [{ label: "CODE128", value: "CODE128" }, { label: "EAN13", value: "EAN13" }, { label: "UPC", value: "UPC" }, { label: "CODE39", value: "CODE39" }], defaultValue: "CODE128" },
      ],
      processLabel: "Generate Barcode", outputType: "custom",
      process: (inp) => {
        // Barcode via canvas
        return { html: `<div id="barcode-result" class="flex justify-center"><svg id="barcode-svg"></svg></div>` };
      },
    },
    {
      name: "Random Number Generator", description: "Generate random numbers within a range", href: "/random-number-generator", category: "Generators",
      inputs: [
        { key: "min", label: "Min", type: "number", defaultValue: 1 },
        { key: "max", label: "Max", type: "number", defaultValue: 100 },
        { key: "count", label: "Count", type: "number", defaultValue: 5, min: 1, max: 100 },
      ],
      processLabel: "Generate", outputType: "text",
      process: (inp) => {
        const min = Number(inp.min) || 0;
        const max = Number(inp.max) || 100;
        const count = Math.min(Number(inp.count) || 1, 100);
        return Array.from({ length: count }, () => Math.floor(Math.random() * (max - min + 1)) + min).join("\n");
      },
    },
    {
      name: "Random Name Generator", description: "Generate random full names", href: "/random-name-generator", category: "Generators",
      inputs: [{ key: "count", label: "Count", type: "number", defaultValue: 5, min: 1, max: 50 }],
      processLabel: "Generate Names", outputType: "text",
      process: (inp) => {
        const count = Math.min(Number(inp.count) || 5, 50);
        return Array.from({ length: count }, () => `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`).join("\n");
      },
    },
    {
      name: "Random Color Generator", description: "Generate random hex colors", href: "/random-color-generator", category: "Generators",
      inputs: [{ key: "count", label: "Count", type: "number", defaultValue: 6, min: 1, max: 20 }],
      processLabel: "Generate Colors", outputType: "custom",
      process: (inp) => {
        const count = Math.min(Number(inp.count) || 6, 20);
        const colors = Array.from({ length: count }, () => "#" + Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0"));
        const swatches = colors.map(c => `<div class="flex items-center gap-2"><div style="background:${c}" class="w-10 h-10 rounded border"></div><code class="text-sm font-mono">${c}</code></div>`).join("");
        return { html: `<div class="grid grid-cols-2 sm:grid-cols-3 gap-3">${swatches}</div>` };
      },
    },
    {
      name: "Random Password List", description: "Generate a list of secure passwords", href: "/random-password-list", category: "Generators",
      inputs: [
        { key: "count", label: "Count", type: "number", defaultValue: 10, min: 1, max: 50 },
        { key: "length", label: "Length", type: "number", defaultValue: 16, min: 4, max: 128 },
      ],
      processLabel: "Generate Passwords", outputType: "text",
      process: (inp) => {
        const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
        const count = Math.min(Number(inp.count) || 10, 50);
        const len = Math.min(Math.max(Number(inp.length) || 16, 4), 128);
        return Array.from({ length: count }, () => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("")).join("\n");
      },
    },
    {
      name: "Random Date Generator", description: "Generate random dates within a range", href: "/random-date-generator", category: "Generators",
      inputs: [
        { key: "startYear", label: "Start Year", type: "number", defaultValue: 2000 },
        { key: "endYear", label: "End Year", type: "number", defaultValue: 2025 },
        { key: "count", label: "Count", type: "number", defaultValue: 5, min: 1, max: 50 },
      ],
      processLabel: "Generate Dates", outputType: "text",
      process: (inp) => {
        const start = new Date(Number(inp.startYear) || 2000, 0, 1).getTime();
        const end = new Date(Number(inp.endYear) || 2025, 11, 31).getTime();
        const count = Math.min(Number(inp.count) || 5, 50);
        return Array.from({ length: count }, () => new Date(start + Math.random() * (end - start)).toISOString().split("T")[0]).join("\n");
      },
    },
    // ── CONVERTERS ──
    {
      name: "Unit Converter", description: "Convert between units of measurement", href: "/unit-converter", category: "Converters",
      inputs: [
        { key: "value", label: "Value", type: "number", defaultValue: 1 },
        { key: "category", label: "Category", type: "select", options: [{ label: "Length", value: "length" }, { label: "Weight", value: "weight" }, { label: "Area", value: "area" }, { label: "Speed", value: "speed" }, { label: "Time", value: "time" }, { label: "Data", value: "data" }], defaultValue: "length" },
        { key: "from", label: "From", type: "text", placeholder: "m" },
        { key: "to", label: "To", type: "text", placeholder: "ft" },
      ],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const maps: Record<string, Record<string, number>> = { length: lengthUnits, weight: weightUnits, area: areaUnits, speed: speedUnits, time: timeUnits, data: dataUnits };
        const units = maps[inp.category] || lengthUnits;
        return `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, units)} ${inp.to}`;
      },
    },
    {
      name: "Length Converter", description: "Convert between length units", href: "/length-converter", category: "Converters",
      inputs: converterInputs(lengthUnits, "m", "ft"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, lengthUnits)} ${inp.to}`,
    },
    {
      name: "Weight Converter", description: "Convert between weight units", href: "/weight-converter", category: "Converters",
      inputs: converterInputs(weightUnits, "kg", "lb"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, weightUnits)} ${inp.to}`,
    },
    {
      name: "Temperature Converter", description: "Convert between Celsius, Fahrenheit, and Kelvin", href: "/temperature-converter", category: "Converters",
      inputs: [
        { key: "value", label: "Value", type: "number", defaultValue: 100 },
        { key: "from", label: "From", type: "select", options: [{ label: "Celsius", value: "C" }, { label: "Fahrenheit", value: "F" }, { label: "Kelvin", value: "K" }], defaultValue: "C" },
        { key: "to", label: "To", type: "select", options: [{ label: "Celsius", value: "C" }, { label: "Fahrenheit", value: "F" }, { label: "Kelvin", value: "K" }], defaultValue: "F" },
      ],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const v = Number(inp.value);
        let celsius: number;
        if (inp.from === "C") celsius = v;
        else if (inp.from === "F") celsius = (v - 32) * 5 / 9;
        else celsius = v - 273.15;
        let result: number;
        if (inp.to === "C") result = celsius;
        else if (inp.to === "F") result = celsius * 9 / 5 + 32;
        else result = celsius + 273.15;
        return `${v}°${inp.from} = ${result.toFixed(2)}°${inp.to}`;
      },
    },
    {
      name: "Area Converter", description: "Convert between area units", href: "/area-converter", category: "Converters",
      inputs: converterInputs(areaUnits, "m²", "ft²"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, areaUnits)} ${inp.to}`,
    },
    {
      name: "Speed Converter", description: "Convert between speed units", href: "/speed-converter", category: "Converters",
      inputs: converterInputs(speedUnits, "km/h", "mph"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, speedUnits)} ${inp.to}`,
    },
    {
      name: "Time Converter", description: "Convert between time units", href: "/time-converter", category: "Converters",
      inputs: converterInputs(timeUnits, "hr", "min"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, timeUnits)} ${inp.to}`,
    },
    {
      name: "Data Storage Converter", description: "Convert between data storage units", href: "/data-storage-converter", category: "Converters",
      inputs: converterInputs(dataUnits, "MB", "GB"),
      processLabel: "Convert", outputType: "text",
      process: (inp) => `${inp.value} ${inp.from} = ${convertUnits(Number(inp.value), inp.from, inp.to, dataUnits)} ${inp.to}`,
    },
    {
      name: "Currency Converter", description: "Convert between currencies (demo rates)", href: "/currency-converter", category: "Converters",
      inputs: [
        { key: "value", label: "Amount", type: "number", defaultValue: 100 },
        { key: "from", label: "From", type: "select", options: [{ label: "USD", value: "USD" }, { label: "EUR", value: "EUR" }, { label: "GBP", value: "GBP" }, { label: "JPY", value: "JPY" }, { label: "INR", value: "INR" }, { label: "CAD", value: "CAD" }, { label: "AUD", value: "AUD" }], defaultValue: "USD" },
        { key: "to", label: "To", type: "select", options: [{ label: "USD", value: "USD" }, { label: "EUR", value: "EUR" }, { label: "GBP", value: "GBP" }, { label: "JPY", value: "JPY" }, { label: "INR", value: "INR" }, { label: "CAD", value: "CAD" }, { label: "AUD", value: "AUD" }], defaultValue: "EUR" },
      ],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const rates: Record<string, number> = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 149.5, INR: 83.1, CAD: 1.36, AUD: 1.53 };
        const usd = Number(inp.value) / (rates[inp.from] || 1);
        const result = usd * (rates[inp.to] || 1);
        return `${inp.value} ${inp.from} = ${result.toFixed(2)} ${inp.to}\n\n(Demo rates for illustration)`;
      },
    },
    // ── CALCULATORS ──
    {
      name: "Percentage Calculator", description: "Calculate percentages quickly", href: "/percentage-calculator", category: "Calculators",
      inputs: [
        { key: "number", label: "Number", type: "number", defaultValue: 200 },
        { key: "percentage", label: "Percentage (%)", type: "number", defaultValue: 15 },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const n = Number(inp.number);
        const p = Number(inp.percentage);
        return `${p}% of ${n} = ${(n * p / 100).toFixed(2)}\n${n} is ${((n / (n + p)) * 100).toFixed(2)}% of ${n + p}\nIncrease ${n} by ${p}% = ${(n * (1 + p / 100)).toFixed(2)}\nDecrease ${n} by ${p}% = ${(n * (1 - p / 100)).toFixed(2)}`;
      },
    },
    {
      name: "Age Calculator", description: "Calculate exact age from date of birth", href: "/age-calculator", category: "Calculators",
      inputs: [{ key: "dob", label: "Date of Birth (YYYY-MM-DD)", type: "text", placeholder: "1990-01-15", defaultValue: "" }],
      processLabel: "Calculate Age", outputType: "text",
      process: (inp) => {
        const dob = new Date(inp.dob);
        if (isNaN(dob.getTime())) return "Please enter a valid date (YYYY-MM-DD)";
        const now = new Date();
        let years = now.getFullYear() - dob.getFullYear();
        let months = now.getMonth() - dob.getMonth();
        let days = now.getDate() - dob.getDate();
        if (days < 0) { months--; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
        if (months < 0) { years--; months += 12; }
        const totalDays = Math.floor((now.getTime() - dob.getTime()) / 86400000);
        return `Age: ${years} years, ${months} months, ${days} days\nTotal days lived: ${totalDays.toLocaleString()}\nTotal weeks: ${Math.floor(totalDays / 7).toLocaleString()}\nNext birthday in: ${(() => { const next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate()); if (next < now) next.setFullYear(next.getFullYear() + 1); return Math.ceil((next.getTime() - now.getTime()) / 86400000); })()} days`;
      },
    },
    {
      name: "Date Difference Calculator", description: "Calculate days between two dates", href: "/date-difference-calculator", category: "Calculators",
      inputs: [
        { key: "start", label: "Start Date (YYYY-MM-DD)", type: "text", placeholder: "2024-01-01" },
        { key: "end", label: "End Date (YYYY-MM-DD)", type: "text", placeholder: "2025-12-31" },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const s = new Date(inp.start);
        const e = new Date(inp.end);
        if (isNaN(s.getTime()) || isNaN(e.getTime())) return "Enter valid dates";
        const diff = Math.abs(e.getTime() - s.getTime());
        const days = Math.floor(diff / 86400000);
        return `Difference: ${days} days\nWeeks: ${(days / 7).toFixed(1)}\nMonths: ${(days / 30.44).toFixed(1)}\nYears: ${(days / 365.25).toFixed(2)}`;
      },
    },
    {
      name: "Time Duration Calculator", description: "Add or subtract time durations", href: "/time-duration-calculator", category: "Calculators",
      inputs: [
        { key: "hours", label: "Hours", type: "number", defaultValue: 2 },
        { key: "minutes", label: "Minutes", type: "number", defaultValue: 30 },
        { key: "hours2", label: "+ Hours", type: "number", defaultValue: 1 },
        { key: "minutes2", label: "+ Minutes", type: "number", defaultValue: 45 },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const total = (Number(inp.hours) * 60 + Number(inp.minutes)) + (Number(inp.hours2) * 60 + Number(inp.minutes2));
        return `Total: ${Math.floor(total / 60)}h ${total % 60}m\nIn minutes: ${total}\nIn seconds: ${total * 60}\nIn hours: ${(total / 60).toFixed(2)}`;
      },
    },
    {
      name: "Loan Calculator", description: "Calculate monthly loan payments", href: "/loan-calculator", category: "Calculators",
      inputs: [
        { key: "principal", label: "Loan Amount ($)", type: "number", defaultValue: 250000 },
        { key: "rate", label: "Annual Interest Rate (%)", type: "number", defaultValue: 6.5 },
        { key: "years", label: "Loan Term (Years)", type: "number", defaultValue: 30 },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const P = Number(inp.principal);
        const r = Number(inp.rate) / 100 / 12;
        const n = Number(inp.years) * 12;
        if (r === 0) return `Monthly Payment: $${(P / n).toFixed(2)}\nTotal: $${P.toFixed(2)}`;
        const M = P * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        const total = M * n;
        return `Monthly Payment: $${M.toFixed(2)}\nTotal Payment: $${total.toFixed(2)}\nTotal Interest: $${(total - P).toFixed(2)}\nInterest/Principal Ratio: ${((total - P) / P * 100).toFixed(1)}%`;
      },
    },
    {
      name: "BMI Calculator", description: "Calculate Body Mass Index", href: "/bmi-calculator", category: "Calculators",
      inputs: [
        { key: "weight", label: "Weight (kg)", type: "number", defaultValue: 70 },
        { key: "height", label: "Height (cm)", type: "number", defaultValue: 175 },
      ],
      processLabel: "Calculate BMI", outputType: "text",
      process: (inp) => {
        const h = Number(inp.height) / 100;
        const w = Number(inp.weight);
        const bmi = w / (h * h);
        let cat = "Normal weight";
        if (bmi < 18.5) cat = "Underweight";
        else if (bmi >= 25 && bmi < 30) cat = "Overweight";
        else if (bmi >= 30) cat = "Obese";
        return `BMI: ${bmi.toFixed(1)}\nCategory: ${cat}\n\nHealthy range: 18.5 - 24.9\nYour weight: ${w} kg\nYour height: ${Number(inp.height)} cm`;
      },
    },
    {
      name: "Discount Calculator", description: "Calculate discounted price", href: "/discount-calculator", category: "Calculators",
      inputs: [
        { key: "price", label: "Original Price ($)", type: "number", defaultValue: 99.99 },
        { key: "discount", label: "Discount (%)", type: "number", defaultValue: 25 },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const p = Number(inp.price);
        const d = Number(inp.discount);
        const saved = p * d / 100;
        return `Original Price: $${p.toFixed(2)}\nDiscount: ${d}% (-$${saved.toFixed(2)})\nFinal Price: $${(p - saved).toFixed(2)}`;
      },
    },
    {
      name: "Tip Calculator", description: "Calculate tip and split bill", href: "/tip-calculator", category: "Calculators",
      inputs: [
        { key: "bill", label: "Bill Amount ($)", type: "number", defaultValue: 85 },
        { key: "tip", label: "Tip (%)", type: "number", defaultValue: 18 },
        { key: "people", label: "Split Between", type: "number", defaultValue: 2 },
      ],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const bill = Number(inp.bill);
        const tip = bill * Number(inp.tip) / 100;
        const total = bill + tip;
        const pp = total / Math.max(Number(inp.people), 1);
        return `Bill: $${bill.toFixed(2)}\nTip (${inp.tip}%): $${tip.toFixed(2)}\nTotal: $${total.toFixed(2)}\nPer person: $${pp.toFixed(2)}`;
      },
    },
    {
      name: "Scientific Calculator", description: "Evaluate mathematical expressions", href: "/scientific-calculator", category: "Calculators",
      inputs: [{ key: "expr", label: "Expression", type: "text", placeholder: "Math.sqrt(144) + Math.pow(2, 10)", defaultValue: "" }],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        try {
          const safe = inp.expr.replace(/[^0-9+\-*/().,%\s]|Math\.\w+/g, (m: string) => m.startsWith("Math.") ? m : "");
          const sanitized = inp.expr.replace(/\b(sin|cos|tan|sqrt|pow|log|abs|ceil|floor|round|PI|E|exp|min|max)\b/g, "Math.$1").replace(/Math\.Math\./g, "Math.");
          const result = new Function(`"use strict"; return (${sanitized})`)();
          return `Expression: ${inp.expr}\nResult: ${result}`;
        } catch { return "Invalid expression. Use JavaScript math syntax."; }
      },
    },
    {
      name: "Average Calculator", description: "Calculate mean, median, and mode", href: "/average-calculator", category: "Calculators",
      inputs: [{ key: "numbers", label: "Numbers (comma-separated)", type: "text", placeholder: "10, 20, 30, 40, 50", defaultValue: "" }],
      processLabel: "Calculate", outputType: "text",
      process: (inp) => {
        const nums = inp.numbers.split(",").map(Number).filter(n => !isNaN(n));
        if (!nums.length) return "Enter comma-separated numbers";
        const sum = nums.reduce((a: number, b: number) => a + b, 0);
        const mean = sum / nums.length;
        const sorted = [...nums].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        const freq: Record<number, number> = {};
        nums.forEach(n => freq[n] = (freq[n] || 0) + 1);
        const maxFreq = Math.max(...Object.values(freq));
        const modes = Object.keys(freq).filter(k => freq[Number(k)] === maxFreq);
        return `Count: ${nums.length}\nSum: ${sum}\nMean: ${mean.toFixed(4)}\nMedian: ${median}\nMode: ${modes.join(", ")}\nMin: ${sorted[0]}\nMax: ${sorted[sorted.length - 1]}\nRange: ${sorted[sorted.length - 1] - sorted[0]}`;
      },
    },
    // ── TEXT UTILITIES ──
    {
      name: "Character Counter", description: "Count characters, words, and lines", href: "/character-counter", category: "Text Utilities",
      inputs: [{ key: "text", label: "Text", type: "textarea", placeholder: "Type or paste text here..." }],
      processLabel: "Count", outputType: "text",
      process: (inp) => {
        const t = inp.text || "";
        const words = t.trim() ? t.trim().split(/\s+/).length : 0;
        const sentences = t.trim() ? t.split(/[.!?]+/).filter(Boolean).length : 0;
        const lines = t ? t.split("\n").length : 0;
        const paragraphs = t.trim() ? t.split(/\n\s*\n/).filter(Boolean).length : 0;
        return `Characters: ${t.length}\nCharacters (no spaces): ${t.replace(/\s/g, "").length}\nWords: ${words}\nSentences: ${sentences}\nLines: ${lines}\nParagraphs: ${paragraphs}\nReading time: ~${Math.ceil(words / 200)} min`;
      },
    },
    {
      name: "Sentence Counter", description: "Count sentences in your text", href: "/sentence-counter", category: "Text Utilities",
      inputs: [{ key: "text", label: "Text", type: "textarea", placeholder: "Paste text here..." }],
      processLabel: "Count", outputType: "text",
      process: (inp) => {
        const t = inp.text || "";
        const sentences = t.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const avgWords = sentences.length ? sentences.reduce((sum, s) => sum + s.trim().split(/\s+/).length, 0) / sentences.length : 0;
        return `Sentences: ${sentences.length}\nAverage words per sentence: ${avgWords.toFixed(1)}\nLongest sentence: ${Math.max(...sentences.map(s => s.trim().split(/\s+/).length), 0)} words\nShortest sentence: ${Math.min(...sentences.map(s => s.trim().split(/\s+/).length), 0)} words`;
      },
    },
    {
      name: "Text Sorter", description: "Sort lines alphabetically or numerically", href: "/text-sorter", category: "Text Utilities",
      inputs: [
        { key: "text", label: "Text (one item per line)", type: "textarea" },
        { key: "order", label: "Order", type: "select", options: [{ label: "A-Z", value: "az" }, { label: "Z-A", value: "za" }, { label: "Numeric", value: "num" }], defaultValue: "az" },
      ],
      processLabel: "Sort", outputType: "text",
      process: (inp) => {
        const lines = (inp.text || "").split("\n").filter(Boolean);
        if (inp.order === "za") return lines.sort((a, b) => b.localeCompare(a)).join("\n");
        if (inp.order === "num") return lines.sort((a, b) => parseFloat(a) - parseFloat(b)).join("\n");
        return lines.sort((a, b) => a.localeCompare(b)).join("\n");
      },
    },
    {
      name: "Remove Extra Spaces", description: "Clean up extra whitespace from text", href: "/remove-extra-spaces", category: "Text Utilities",
      inputs: [{ key: "text", label: "Text", type: "textarea" }],
      processLabel: "Clean", outputType: "text",
      process: (inp) => (inp.text || "").replace(/[ \t]+/g, " ").replace(/^ +| +$/gm, "").replace(/\n{3,}/g, "\n\n"),
    },
    {
      name: "Remove Duplicate Words", description: "Remove duplicate words from text", href: "/remove-duplicate-words", category: "Text Utilities",
      inputs: [{ key: "text", label: "Text", type: "textarea" }],
      processLabel: "Remove Duplicates", outputType: "text",
      process: (inp) => {
        const words = (inp.text || "").split(/\s+/);
        const seen = new Set<string>();
        const unique = words.filter(w => { const lower = w.toLowerCase(); if (seen.has(lower)) return false; seen.add(lower); return true; });
        return `${unique.join(" ")}\n\n--- Removed ${words.length - unique.length} duplicate words ---`;
      },
    },
    {
      name: "Text Repeater", description: "Repeat text multiple times", href: "/text-repeater", category: "Text Utilities",
      inputs: [
        { key: "text", label: "Text to Repeat", type: "text", placeholder: "Hello" },
        { key: "count", label: "Repeat Count", type: "number", defaultValue: 5, min: 1, max: 1000 },
        { key: "separator", label: "Separator", type: "select", options: [{ label: "New Line", value: "\n" }, { label: "Space", value: " " }, { label: "Comma", value: ", " }, { label: "None", value: "" }], defaultValue: "\n" },
      ],
      processLabel: "Repeat", outputType: "text",
      process: (inp) => Array(Math.min(Number(inp.count) || 1, 1000)).fill(inp.text || "").join(inp.separator),
    },
    {
      name: "Text to List Converter", description: "Convert text to a numbered or bulleted list", href: "/text-to-list", category: "Text Utilities",
      inputs: [
        { key: "text", label: "Text (one item per line)", type: "textarea" },
        { key: "style", label: "Style", type: "select", options: [{ label: "Numbered (1.)", value: "num" }, { label: "Bulleted (-)", value: "bullet" }, { label: "HTML <ul>", value: "html" }], defaultValue: "num" },
      ],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const lines = (inp.text || "").split("\n").filter(Boolean);
        if (inp.style === "num") return lines.map((l, i) => `${i + 1}. ${l}`).join("\n");
        if (inp.style === "bullet") return lines.map(l => `- ${l}`).join("\n");
        return `<ul>\n${lines.map(l => `  <li>${l}</li>`).join("\n")}\n</ul>`;
      },
    },
    {
      name: "List to Text Converter", description: "Convert lists to plain text", href: "/list-to-text", category: "Text Utilities",
      inputs: [{ key: "text", label: "List Text", type: "textarea" }],
      processLabel: "Convert", outputType: "text",
      process: (inp) => (inp.text || "").replace(/^[\s]*[-*•]\s*/gm, "").replace(/^[\s]*\d+[.)]\s*/gm, "").replace(/<\/?[uo]l>/gi, "").replace(/<li>/gi, "").replace(/<\/li>/gi, ""),
    },
    // ── MISC UTILITIES ──
    {
      name: "Gradient Generator", description: "Generate CSS gradient code", href: "/gradient-generator", category: "Misc Utilities",
      inputs: [
        { key: "color1", label: "Color 1", type: "color", defaultValue: "#667eea" },
        { key: "color2", label: "Color 2", type: "color", defaultValue: "#764ba2" },
        { key: "direction", label: "Direction", type: "select", options: [{ label: "Right", value: "to right" }, { label: "Left", value: "to left" }, { label: "Bottom", value: "to bottom" }, { label: "Top Right", value: "to top right" }, { label: "Radial", value: "radial" }], defaultValue: "to right" },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        const css = inp.direction === "radial"
          ? `radial-gradient(circle, ${inp.color1}, ${inp.color2})`
          : `linear-gradient(${inp.direction}, ${inp.color1}, ${inp.color2})`;
        return { html: `<div style="background:${css};height:120px;border-radius:12px;margin-bottom:12px"></div><code class="text-sm font-mono block p-3 bg-muted rounded">background: ${css};</code>` };
      },
    },
    {
      name: "CSS Shadow Generator", description: "Generate CSS box-shadow code", href: "/css-shadow-generator", category: "Misc Utilities",
      inputs: [
        { key: "x", label: "X Offset (px)", type: "number", defaultValue: 4 },
        { key: "y", label: "Y Offset (px)", type: "number", defaultValue: 4 },
        { key: "blur", label: "Blur (px)", type: "number", defaultValue: 10 },
        { key: "spread", label: "Spread (px)", type: "number", defaultValue: 0 },
        { key: "color", label: "Color", type: "color", defaultValue: "#00000033" },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        const shadow = `${inp.x}px ${inp.y}px ${inp.blur}px ${inp.spread}px ${inp.color}`;
        return { html: `<div style="box-shadow:${shadow};width:200px;height:200px;border-radius:12px;margin:40px auto;background:white;border:1px solid #eee"></div><code class="text-sm font-mono block p-3 bg-muted rounded mt-4">box-shadow: ${shadow};</code>` };
      },
    },
    {
      name: "Border Radius Generator", description: "Generate CSS border-radius values", href: "/border-radius-generator", category: "Misc Utilities",
      inputs: [
        { key: "tl", label: "Top-Left (px)", type: "number", defaultValue: 20 },
        { key: "tr", label: "Top-Right (px)", type: "number", defaultValue: 20 },
        { key: "br", label: "Bottom-Right (px)", type: "number", defaultValue: 20 },
        { key: "bl", label: "Bottom-Left (px)", type: "number", defaultValue: 20 },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        const br = `${inp.tl}px ${inp.tr}px ${inp.br}px ${inp.bl}px`;
        return { html: `<div style="border-radius:${br};width:200px;height:200px;margin:20px auto;background:hsl(var(--primary));opacity:0.7"></div><code class="text-sm font-mono block p-3 bg-muted rounded mt-4">border-radius: ${br};</code>` };
      },
    },
    {
      name: "Markdown to HTML", description: "Convert Markdown to HTML", href: "/markdown-to-html", category: "Misc Utilities",
      inputs: [{ key: "text", label: "Markdown", type: "textarea", placeholder: "# Hello\n\n**Bold** and *italic*" }],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const html = (inp.text || "")
          .replace(/^### (.+)$/gm, "<h3>$1</h3>")
          .replace(/^## (.+)$/gm, "<h2>$1</h2>")
          .replace(/^# (.+)$/gm, "<h1>$1</h1>")
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.+?)\*/g, "<em>$1</em>")
          .replace(/`(.+?)`/g, "<code>$1</code>")
          .replace(/^\- (.+)$/gm, "<li>$1</li>")
          .replace(/\n/g, "<br>");
        return html;
      },
    },
    {
      name: "HTML to Markdown", description: "Convert HTML to Markdown", href: "/html-to-markdown", category: "Misc Utilities",
      inputs: [{ key: "text", label: "HTML", type: "textarea", placeholder: "<h1>Hello</h1><p><strong>Bold</strong></p>" }],
      processLabel: "Convert", outputType: "text",
      process: (inp) => (inp.text || "")
        .replace(/<h1>(.*?)<\/h1>/gi, "# $1\n")
        .replace(/<h2>(.*?)<\/h2>/gi, "## $1\n")
        .replace(/<h3>(.*?)<\/h3>/gi, "### $1\n")
        .replace(/<strong>(.*?)<\/strong>/gi, "**$1**")
        .replace(/<b>(.*?)<\/b>/gi, "**$1**")
        .replace(/<em>(.*?)<\/em>/gi, "*$1*")
        .replace(/<i>(.*?)<\/i>/gi, "*$1*")
        .replace(/<code>(.*?)<\/code>/gi, "`$1`")
        .replace(/<li>(.*?)<\/li>/gi, "- $1\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<p>(.*?)<\/p>/gi, "$1\n\n")
        .replace(/<[^>]+>/g, ""),
    },
    {
      name: "Emoji Picker", description: "Browse and copy emojis", href: "/emoji-picker", category: "Misc Utilities",
      inputs: [{ key: "search", label: "Search Emoji", type: "text", placeholder: "smile, heart, star..." }],
      processLabel: "Search", outputType: "custom",
      process: (inp) => {
        const emojis = [
          { e: "😀", n: "smile" }, { e: "😂", n: "laugh" }, { e: "🥰", n: "love" }, { e: "😎", n: "cool" }, { e: "🤔", n: "think" },
          { e: "👍", n: "thumbs up" }, { e: "👎", n: "thumbs down" }, { e: "❤️", n: "heart" }, { e: "🔥", n: "fire" }, { e: "⭐", n: "star" },
          { e: "🎉", n: "party" }, { e: "💡", n: "idea" }, { e: "✅", n: "check" }, { e: "❌", n: "cross" }, { e: "⚡", n: "lightning" },
          { e: "🚀", n: "rocket" }, { e: "💻", n: "computer" }, { e: "📱", n: "phone" }, { e: "📧", n: "email" }, { e: "🎨", n: "art" },
          { e: "🌟", n: "glow star" }, { e: "💎", n: "diamond" }, { e: "🏆", n: "trophy" }, { e: "🎯", n: "target" }, { e: "📌", n: "pin" },
          { e: "🔑", n: "key" }, { e: "🛡️", n: "shield" }, { e: "⚙️", n: "gear" }, { e: "📊", n: "chart" }, { e: "📁", n: "folder" },
        ];
        const search = (inp.search || "").toLowerCase();
        const filtered = search ? emojis.filter(e => e.n.includes(search)) : emojis;
        const items = filtered.map(e => `<button onclick="navigator.clipboard.writeText('${e.e}')" class="text-3xl p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded cursor-pointer" title="${e.n}">${e.e}</button>`).join("");
        return { html: `<div class="grid grid-cols-6 sm:grid-cols-8 gap-1">${items || "No emojis found"}</div><p class="text-xs text-muted-foreground mt-2">Click any emoji to copy</p>` };
      },
    },
    {
      name: "Time Zone Converter", description: "Convert time between time zones", href: "/time-zone-converter", category: "Misc Utilities",
      inputs: [
        { key: "time", label: "Time (HH:MM)", type: "text", placeholder: "14:30", defaultValue: "12:00" },
        { key: "from", label: "From", type: "select", options: [
          { label: "UTC", value: "UTC" }, { label: "EST (UTC-5)", value: "-5" }, { label: "CST (UTC-6)", value: "-6" },
          { label: "MST (UTC-7)", value: "-7" }, { label: "PST (UTC-8)", value: "-8" }, { label: "IST (UTC+5:30)", value: "5.5" },
          { label: "CET (UTC+1)", value: "1" }, { label: "JST (UTC+9)", value: "9" }, { label: "AEST (UTC+10)", value: "10" },
        ], defaultValue: "UTC" },
        { key: "to", label: "To", type: "select", options: [
          { label: "UTC", value: "UTC" }, { label: "EST (UTC-5)", value: "-5" }, { label: "CST (UTC-6)", value: "-6" },
          { label: "MST (UTC-7)", value: "-7" }, { label: "PST (UTC-8)", value: "-8" }, { label: "IST (UTC+5:30)", value: "5.5" },
          { label: "CET (UTC+1)", value: "1" }, { label: "JST (UTC+9)", value: "9" }, { label: "AEST (UTC+10)", value: "10" },
        ], defaultValue: "-5" },
      ],
      processLabel: "Convert", outputType: "text",
      process: (inp) => {
        const [h, m] = (inp.time || "12:00").split(":").map(Number);
        const fromOffset = inp.from === "UTC" ? 0 : parseFloat(inp.from);
        const toOffset = inp.to === "UTC" ? 0 : parseFloat(inp.to);
        const utcMinutes = h * 60 + m - fromOffset * 60;
        const targetMinutes = utcMinutes + toOffset * 60;
        const normalizedMinutes = ((targetMinutes % 1440) + 1440) % 1440;
        const rh = Math.floor(normalizedMinutes / 60);
        const rm = Math.round(normalizedMinutes % 60);
        return `${inp.time} (UTC${fromOffset >= 0 ? "+" : ""}${fromOffset}) = ${String(rh).padStart(2, "0")}:${String(rm).padStart(2, "0")} (UTC${toOffset >= 0 ? "+" : ""}${toOffset})`;
      },
    },
    {
      name: "UUID Validator", description: "Validate UUID format and version", href: "/uuid-validator", category: "Misc Utilities",
      inputs: [{ key: "uuid", label: "UUID", type: "text", placeholder: "550e8400-e29b-41d4-a716-446655440000" }],
      processLabel: "Validate", outputType: "text",
      process: (inp) => {
        const uuid = (inp.uuid || "").trim();
        const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const generic = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (v4.test(uuid)) return `Valid UUID v4\n\nVersion: 4 (random)\nVariant: RFC 4122`;
        if (generic.test(uuid)) return `Valid UUID\n\nVersion: ${uuid[14]}\nVariant: RFC 4122`;
        return `Invalid UUID format\n\nExpected: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`;
      },
    },
    {
      name: "Color Palette Generator", description: "Generate harmonious color palettes", href: "/color-palette-generator", category: "Misc Utilities",
      inputs: [
        { key: "base", label: "Base Color", type: "color", defaultValue: "#3b82f6" },
        { key: "scheme", label: "Scheme", type: "select", options: [
          { label: "Analogous", value: "analogous" }, { label: "Complementary", value: "complementary" },
          { label: "Triadic", value: "triadic" }, { label: "Monochromatic", value: "mono" },
        ], defaultValue: "analogous" },
      ],
      processLabel: "Generate Palette", outputType: "custom",
      process: (inp) => {
        const hex = inp.base || "#3b82f6";
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const hue = Math.round(Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360;

        let hues: number[];
        if (inp.scheme === "complementary") hues = [hue, (hue + 180) % 360];
        else if (inp.scheme === "triadic") hues = [hue, (hue + 120) % 360, (hue + 240) % 360];
        else if (inp.scheme === "mono") hues = [hue, hue, hue, hue, hue];
        else hues = [(hue - 30 + 360) % 360, hue, (hue + 30) % 360, (hue + 60) % 360];

        const colors = hues.map((h, i) => {
          const s = inp.scheme === "mono" ? 70 - i * 10 : 70;
          const l = inp.scheme === "mono" ? 30 + i * 12 : 50;
          return `hsl(${h}, ${s}%, ${l}%)`;
        });

        const swatches = colors.map(c => `<div class="flex flex-col items-center gap-1"><div style="background:${c}" class="w-16 h-16 rounded-lg border"></div><code class="text-xs">${c}</code></div>`).join("");
        return { html: `<div class="flex flex-wrap gap-4 justify-center">${swatches}</div>` };
      },
    },
  ];
}
