import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function NewsletterSignup() {
  const [email, setEmail] = useState("");

  const subscribe = useMutation({
    mutationFn: async () => {
      const clean = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("Enter a valid email");
      const { error } = await supabase
        .from("newsletter_subscribers")
        .upsert(
          { email: clean, status: "pending", source: "web" },
          { onConflict: "email" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Check your inbox to confirm");
      setEmail("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main id="main" className="container mx-auto px-4 py-16 max-w-xl">
      <Card>
        <CardHeader>
          <h1 className="text-2xl">Get product updates</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Monthly summary of new tools, features, and releases. Unsubscribe anytime.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            type="email"
            aria-label="Email address"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button
            className="w-full"
            onClick={() => subscribe.mutate()}
            disabled={subscribe.isPending}
          >
            Subscribe
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
