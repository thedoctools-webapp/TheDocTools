// Public enterprise-quote request form. Writes to enterprise_quotes with status='new'.
import { useState } from "react";
import { motion } from "framer-motion";
import { Building2, CheckCircle2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const FEATURES = ["SAML SSO", "SCIM provisioning", "Dedicated support", "SLA 99.9%", "On-prem deployment", "Custom retention", "White-label"];

export default function EnterpriseQuote() {
  const [form, setForm] = useState({ company_name: "", contact_name: "", contact_email: "", seats: "", notes: "" });
  const [features, setFeatures] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_name || !form.contact_email) return;
    setSubmitting(true);
    const { error } = await supabase.from("enterprise_quotes").insert({
      company_name: form.company_name,
      contact_name: form.contact_name || null,
      contact_email: form.contact_email,
      seats: form.seats ? parseInt(form.seats, 10) : null,
      custom_features: features,
      notes: form.notes || null,
      status: "new",
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDone(true);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-16">
        <div className="container max-w-2xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-primary/10 p-2"><Building2 className="h-6 w-6 text-primary" /></div>
                  <div>
                    <CardTitle className="font-display text-2xl">Enterprise plan</CardTitle>
                    <CardDescription>Custom pricing, SSO, and dedicated support. We reply within one business day.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {done ? (
                  <div className="py-8 text-center space-y-3">
                    <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
                    <h3 className="font-display text-xl font-semibold">Request received</h3>
                    <p className="text-muted-foreground">We'll email {form.contact_email} within one business day.</p>
                  </div>
                ) : (
                  <form onSubmit={submit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="eq-co">Company</Label>
                        <Input id="eq-co" required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="eq-seats">Estimated seats</Label>
                        <Input id="eq-seats" type="number" min={1} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="eq-name">Your name</Label>
                        <Input id="eq-name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="eq-email">Work email</Label>
                        <Input id="eq-email" type="email" required value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Features of interest</Label>
                      <div className="flex flex-wrap gap-2">
                        {FEATURES.map((f) => {
                          const on = features.includes(f);
                          return (
                            <button
                              key={f} type="button"
                              onClick={() => setFeatures(on ? features.filter((x) => x !== f) : [...features, f])}
                              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                                on ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
                              }`}
                            >
                              {f}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="eq-notes">Anything else?</Label>
                      <Textarea id="eq-notes" rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    </div>
                    <Button type="submit" size="lg" disabled={submitting} className="w-full">
                      {submitting ? "Sending..." : "Request quote"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
