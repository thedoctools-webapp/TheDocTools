import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Building2, CheckCircle2 } from "lucide-react";

export default function ContactSales() {
  const [form, setForm] = useState({ company_name: "", contact_name: "", contact_email: "", seats: 25, notes: "" });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_name || !form.contact_email) return;
    setLoading(true);
    const { error } = await supabase.from("enterprise_quotes").insert({ ...form, status: "new" });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-16 max-w-2xl">
        <div className="text-center mb-8">
          <Building2 className="h-10 w-10 mx-auto mb-3 text-primary" />
          <h1 className="text-4xl font-bold mb-2">Talk to Enterprise Sales</h1>
          <p className="text-muted-foreground">Custom pricing, SSO, dedicated support, and white-label deployments.</p>
        </div>

        {submitted ? (
          <Card className="p-10 text-center">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-primary" />
            <h2 className="text-xl font-semibold mb-1">Request received</h2>
            <p className="text-muted-foreground">Our team will reach out within one business day.</p>
          </Card>
        ) : (
          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <Label>Company name *</Label>
                <Input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} required maxLength={140} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Your name</Label>
                  <Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} maxLength={100} />
                </div>
                <div>
                  <Label>Work email *</Label>
                  <Input type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} required maxLength={200} />
                </div>
              </div>
              <div>
                <Label>Seats needed</Label>
                <Input type="number" min={5} max={10000} value={form.seats} onChange={(e) => setForm({ ...form, seats: parseInt(e.target.value) || 0 })} />
              </div>
              <div>
                <Label>What are you trying to solve?</Label>
                <Textarea rows={5} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={2000} />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Sending..." : "Request quote"}
              </Button>
            </form>
          </Card>
        )}
      </main>
      <Footer />
    </div>
  );
}
