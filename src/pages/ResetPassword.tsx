import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { clearRecovery, isRecoveryActive, subscribeRecovery } from "@/lib/security/recoveryState";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { updatePassword, loading: authLoading, user } = useAuth();
  // The form opens only after a verified reset link, never from the address alone.
  const recovery = useSyncExternalStore(subscribeRecovery, () => isRecoveryActive());
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
      clearRecovery();
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Failed to update password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 flex items-center justify-center py-12 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          {recovery ? (
            <Card>
              <CardHeader className="text-center">
                <CardTitle className="text-2xl font-bold">Set new password</CardTitle>
                <CardDescription>Enter your new password below</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">New Password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="At least 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-destructive">{error}</p>
                  )}
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Updating..." : "Update Password"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="text-center">
                <CardTitle className="text-2xl font-bold">
                  {authLoading ? "Checking your link" : "This reset link cannot be used"}
                </CardTitle>
                <CardDescription>
                  {authLoading
                    ? "One moment."
                    : "The link is missing, has expired, or was already used. Request a new one to set a password."}
                </CardDescription>
              </CardHeader>
              {!authLoading && (
                <CardContent className="space-y-2">
                  <Button asChild className="w-full">
                    <Link to="/forgot-password">Send a new reset link</Link>
                  </Button>
                  {user && (
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/dashboard/account">Change password in account settings</Link>
                    </Button>
                  )}
                </CardContent>
              )}
            </Card>
          )}
        </motion.div>
      </main>
      <Footer />
    </div>
  );
};

export default ResetPassword;
