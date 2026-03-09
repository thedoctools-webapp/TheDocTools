import { CheckCircle2, ShieldCheck, Zap, Layers } from "lucide-react";
import { Button } from "./ui/button";

const PremiumSection = () => {
  const benefits = [
    { icon: Layers, text: "Unlimited document processing" },
    { icon: CheckCircle2, text: "Access to all tools" },
    { icon: Zap, text: "Faster processing speed" },
    { icon: ShieldCheck, text: "No ads" },
  ];

  return (
    <section className="py-24 bg-[#fffdf0]">
      <div className="container max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-6 text-slate-900">
              Get more with Premium
            </h2>
            <p className="text-lg text-slate-600 mb-8">
              Complete projects faster with batch file processing, convert scanned documents with OCR and e-sign your business agreements.
            </p>
            
            <ul className="space-y-4 mb-8">
              {benefits.map((benefit, index) => (
                <li key={index} className="flex items-center gap-3 text-slate-700">
                  <benefit.icon className="h-5 w-5 text-orange-500" />
                  <span>{benefit.text}</span>
                </li>
              ))}
            </ul>
            
            <Button className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-8 py-6 text-lg rounded-md">
              Get Premium
            </Button>
          </div>
          
          <div className="relative">
            <div className="aspect-square bg-orange-100 rounded-full absolute right-0 top-0 -z-10 translate-x-12 -translate-y-12 blur-3xl opacity-50"></div>
            <div className="bg-white p-8 rounded-xl shadow-xl border border-slate-100 flex flex-col gap-6 relative z-10">
              <div className="h-8 w-32 bg-slate-100 rounded"></div>
              <div className="space-y-3">
                <div className="h-4 w-full bg-slate-100 rounded"></div>
                <div className="h-4 w-5/6 bg-slate-100 rounded"></div>
                <div className="h-4 w-4/6 bg-slate-100 rounded"></div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="h-24 bg-orange-50 rounded-lg border border-orange-100 flex items-center justify-center">
                  <div className="h-8 w-8 rounded-full bg-orange-200"></div>
                </div>
                <div className="h-24 bg-orange-50 rounded-lg border border-orange-100 flex items-center justify-center">
                  <div className="h-8 w-8 rounded-full bg-orange-200"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PremiumSection;
