import { useState } from "react";
import { FormInput, Check, X, Eye, EyeOff } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface FormData {
  email: string;
  password: string;
  confirmPassword: string;
  name: string;
}

interface Errors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  name?: string;
}

const FormValidator = () => {
  const [formData, setFormData] = useState<FormData>({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showPassword, setShowPassword] = useState(false);

  const validate = (field: keyof FormData, value: string): string | undefined => {
    switch (field) {
      case "name":
        if (!value.trim()) return "Name is required";
        if (value.length < 2) return "Name must be at least 2 characters";
        return undefined;
      case "email":
        if (!value) return "Email is required";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Invalid email format";
        return undefined;
      case "password":
        if (!value) return "Password is required";
        if (value.length < 8) return "Password must be at least 8 characters";
        if (!/[A-Z]/.test(value)) return "Password must contain an uppercase letter";
        if (!/[a-z]/.test(value)) return "Password must contain a lowercase letter";
        if (!/[0-9]/.test(value)) return "Password must contain a number";
        return undefined;
      case "confirmPassword":
        if (!value) return "Please confirm your password";
        if (value !== formData.password) return "Passwords do not match";
        return undefined;
      default:
        return undefined;
    }
  };

  const handleChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      setErrors((prev) => ({ ...prev, [field]: validate(field, value) }));
    }
    if (field === "password" && touched.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: validate("confirmPassword", formData.confirmPassword) }));
    }
  };

  const handleBlur = (field: keyof FormData) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validate(field, formData[field]) }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Errors = {};
    (Object.keys(formData) as (keyof FormData)[]).forEach((field) => {
      const error = validate(field, formData[field]);
      if (error) newErrors[field] = error;
    });
    setErrors(newErrors);
    setTouched({ name: true, email: true, password: true, confirmPassword: true });

    if (Object.keys(newErrors).length === 0) {
      toast.success("Form submitted successfully!");
      setFormData({ name: "", email: "", password: "", confirmPassword: "" });
      setTouched({});
    }
  };

  const getFieldStatus = (field: keyof FormData) => {
    if (!touched[field]) return null;
    return errors[field] ? "error" : "success";
  };

  return (
    <UtilityToolLayout
      title="Form Validator"
      description="Real-time form validation with helpful feedback"
      icon={FormInput}
      colorClass="bg-cyan-500"
    >
      <div className="max-w-md mx-auto">
        <form onSubmit={handleSubmit} className="rounded-xl border bg-card p-6 space-y-6">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <div className="relative">
              <Input
                value={formData.name}
                onChange={(e) => handleChange("name", e.target.value)}
                onBlur={() => handleBlur("name")}
                placeholder="John Doe"
                className={cn(
                  getFieldStatus("name") === "error" && "border-red-500 focus-visible:ring-red-500",
                  getFieldStatus("name") === "success" && "border-green-500 focus-visible:ring-green-500"
                )}
              />
              {getFieldStatus("name") && (
                <span className={cn("absolute right-3 top-1/2 -translate-y-1/2", getFieldStatus("name") === "error" ? "text-red-500" : "text-green-500")}>
                  {getFieldStatus("name") === "error" ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </span>
              )}
            </div>
            {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label>Email</Label>
            <div className="relative">
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                onBlur={() => handleBlur("email")}
                placeholder="john@example.com"
                className={cn(
                  getFieldStatus("email") === "error" && "border-red-500 focus-visible:ring-red-500",
                  getFieldStatus("email") === "success" && "border-green-500 focus-visible:ring-green-500"
                )}
              />
              {getFieldStatus("email") && (
                <span className={cn("absolute right-3 top-1/2 -translate-y-1/2", getFieldStatus("email") === "error" ? "text-red-500" : "text-green-500")}>
                  {getFieldStatus("email") === "error" ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </span>
              )}
            </div>
            {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <Label>Password</Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => handleChange("password", e.target.value)}
                onBlur={() => handleBlur("password")}
                placeholder="••••••••"
                className={cn(
                  "pr-20",
                  getFieldStatus("password") === "error" && "border-red-500 focus-visible:ring-red-500",
                  getFieldStatus("password") === "success" && "border-green-500 focus-visible:ring-green-500"
                )}
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-8 top-1/2 -translate-y-1/2 text-muted-foreground">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              {getFieldStatus("password") && (
                <span className={cn("absolute right-3 top-1/2 -translate-y-1/2", getFieldStatus("password") === "error" ? "text-red-500" : "text-green-500")}>
                  {getFieldStatus("password") === "error" ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </span>
              )}
            </div>
            {errors.password && <p className="text-sm text-red-500">{errors.password}</p>}
          </div>

          <div className="space-y-2">
            <Label>Confirm Password</Label>
            <div className="relative">
              <Input
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => handleChange("confirmPassword", e.target.value)}
                onBlur={() => handleBlur("confirmPassword")}
                placeholder="••••••••"
                className={cn(
                  getFieldStatus("confirmPassword") === "error" && "border-red-500 focus-visible:ring-red-500",
                  getFieldStatus("confirmPassword") === "success" && "border-green-500 focus-visible:ring-green-500"
                )}
              />
              {getFieldStatus("confirmPassword") && (
                <span className={cn("absolute right-3 top-1/2 -translate-y-1/2", getFieldStatus("confirmPassword") === "error" ? "text-red-500" : "text-green-500")}>
                  {getFieldStatus("confirmPassword") === "error" ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </span>
              )}
            </div>
            {errors.confirmPassword && <p className="text-sm text-red-500">{errors.confirmPassword}</p>}
          </div>

          <Button type="submit" className="w-full">Create Account</Button>
        </form>
      </div>
    </UtilityToolLayout>
  );
};

export default FormValidator;
