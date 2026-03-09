import { useState } from "react";
import { ArrowRightLeft, Ruler, Scale, Thermometer } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

const lengthUnits = [
  { name: "Meters", factor: 1 },
  { name: "Kilometers", factor: 0.001 },
  { name: "Centimeters", factor: 100 },
  { name: "Millimeters", factor: 1000 },
  { name: "Miles", factor: 0.000621371 },
  { name: "Yards", factor: 1.09361 },
  { name: "Feet", factor: 3.28084 },
  { name: "Inches", factor: 39.3701 },
];

const weightUnits = [
  { name: "Kilograms", factor: 1 },
  { name: "Grams", factor: 1000 },
  { name: "Milligrams", factor: 1000000 },
  { name: "Pounds", factor: 2.20462 },
  { name: "Ounces", factor: 35.274 },
  { name: "Tons", factor: 0.001 },
];

const tempUnits = ["Celsius", "Fahrenheit", "Kelvin"];

const UnitConverter = () => {
  const [lengthValue, setLengthValue] = useState("");
  const [lengthFrom, setLengthFrom] = useState("Meters");
  const [lengthTo, setLengthTo] = useState("Feet");

  const [weightValue, setWeightValue] = useState("");
  const [weightFrom, setWeightFrom] = useState("Kilograms");
  const [weightTo, setWeightTo] = useState("Pounds");

  const [tempValue, setTempValue] = useState("");
  const [tempFrom, setTempFrom] = useState("Celsius");
  const [tempTo, setTempTo] = useState("Fahrenheit");

  const convertLength = () => {
    if (!lengthValue) return "";
    const fromFactor = lengthUnits.find((u) => u.name === lengthFrom)!.factor;
    const toFactor = lengthUnits.find((u) => u.name === lengthTo)!.factor;
    const meters = parseFloat(lengthValue) / fromFactor;
    return (meters * toFactor).toFixed(6).replace(/\.?0+$/, "");
  };

  const convertWeight = () => {
    if (!weightValue) return "";
    const fromFactor = weightUnits.find((u) => u.name === weightFrom)!.factor;
    const toFactor = weightUnits.find((u) => u.name === weightTo)!.factor;
    const kg = parseFloat(weightValue) / fromFactor;
    return (kg * toFactor).toFixed(6).replace(/\.?0+$/, "");
  };

  const convertTemp = () => {
    if (!tempValue) return "";
    const val = parseFloat(tempValue);
    let celsius: number;

    if (tempFrom === "Celsius") celsius = val;
    else if (tempFrom === "Fahrenheit") celsius = (val - 32) * 5 / 9;
    else celsius = val - 273.15;

    let result: number;
    if (tempTo === "Celsius") result = celsius;
    else if (tempTo === "Fahrenheit") result = celsius * 9 / 5 + 32;
    else result = celsius + 273.15;

    return result.toFixed(2).replace(/\.?0+$/, "");
  };

  const swapUnits = (type: "length" | "weight" | "temp") => {
    if (type === "length") {
      setLengthFrom(lengthTo);
      setLengthTo(lengthFrom);
    } else if (type === "weight") {
      setWeightFrom(weightTo);
      setWeightTo(weightFrom);
    } else {
      setTempFrom(tempTo);
      setTempTo(tempFrom);
    }
  };

  return (
    <UtilityToolLayout
      title="Unit Converter"
      description="Convert length, weight, and temperature units"
      icon={ArrowRightLeft}
      colorClass="bg-sky-500"
    >
      <Tabs defaultValue="length" className="max-w-2xl mx-auto">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="length" className="gap-2">
            <Ruler className="h-4 w-4" /> Length
          </TabsTrigger>
          <TabsTrigger value="weight" className="gap-2">
            <Scale className="h-4 w-4" /> Weight
          </TabsTrigger>
          <TabsTrigger value="temp" className="gap-2">
            <Thermometer className="h-4 w-4" /> Temperature
          </TabsTrigger>
        </TabsList>

        <TabsContent value="length" className="rounded-xl border bg-card p-6 mt-4">
          <div className="grid gap-4 sm:grid-cols-[1fr,auto,1fr]">
            <div className="space-y-2">
              <Label>From</Label>
              <Select value={lengthFrom} onValueChange={setLengthFrom}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {lengthUnits.map((u) => <SelectItem key={u.name} value={u.name}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="number" value={lengthValue} onChange={(e) => setLengthValue(e.target.value)} placeholder="Enter value" />
            </div>
            <div className="flex items-center justify-center">
              <Button variant="ghost" size="icon" onClick={() => swapUnits("length")}>
                <ArrowRightLeft className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Select value={lengthTo} onValueChange={setLengthTo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {lengthUnits.map((u) => <SelectItem key={u.name} value={u.name}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input value={convertLength()} readOnly className="bg-muted" />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="weight" className="rounded-xl border bg-card p-6 mt-4">
          <div className="grid gap-4 sm:grid-cols-[1fr,auto,1fr]">
            <div className="space-y-2">
              <Label>From</Label>
              <Select value={weightFrom} onValueChange={setWeightFrom}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {weightUnits.map((u) => <SelectItem key={u.name} value={u.name}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="number" value={weightValue} onChange={(e) => setWeightValue(e.target.value)} placeholder="Enter value" />
            </div>
            <div className="flex items-center justify-center">
              <Button variant="ghost" size="icon" onClick={() => swapUnits("weight")}>
                <ArrowRightLeft className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Select value={weightTo} onValueChange={setWeightTo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {weightUnits.map((u) => <SelectItem key={u.name} value={u.name}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input value={convertWeight()} readOnly className="bg-muted" />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="temp" className="rounded-xl border bg-card p-6 mt-4">
          <div className="grid gap-4 sm:grid-cols-[1fr,auto,1fr]">
            <div className="space-y-2">
              <Label>From</Label>
              <Select value={tempFrom} onValueChange={setTempFrom}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {tempUnits.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="number" value={tempValue} onChange={(e) => setTempValue(e.target.value)} placeholder="Enter value" />
            </div>
            <div className="flex items-center justify-center">
              <Button variant="ghost" size="icon" onClick={() => swapUnits("temp")}>
                <ArrowRightLeft className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Select value={tempTo} onValueChange={setTempTo}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {tempUnits.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input value={convertTemp()} readOnly className="bg-muted" />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </UtilityToolLayout>
  );
};

export default UnitConverter;
