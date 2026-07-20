import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { PasskeysCard } from "@/components/auth/PasskeysCard";

export default function Passkeys() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Passkeys | DocTools</title>
        <meta name="description" content="Sign in with Face ID, Touch ID, Windows Hello, or a security key. Manage your DocTools passkeys." />
      </Helmet>
      <Header />
      <main className="flex-1 container mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold mb-2">Passkeys</h1>
        <p className="text-muted-foreground mb-6">Faster sign-in and phishing-resistant MFA using WebAuthn.</p>
        <PasskeysCard />
      </main>
      <Footer />
    </div>
  );
}
