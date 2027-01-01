import { z } from "zod";

/** Strict, Unicode-friendly password complexity pattern mirrored by HTML5 `pattern`. */
export const PASSWORD_PATTERN_SOURCE = "(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[^\\w\\s]|_).{8,}";

const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .max(254, "Email address must be 254 characters or fewer.")
  .email("Enter an email address in the format you@example.com.");

const strongPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .refine((v) => /[A-Z]/.test(v), "Include at least one uppercase letter.")
  .refine((v) => /[a-z]/.test(v), "Include at least one lowercase letter.")
  .refine((v) => /\d/.test(v), "Include at least one number.")
  .refine((v) => /[^A-Za-z0-9\s]/.test(v), "Include at least one symbol (such as !, @, or #).");

/** Unicode-aware full name validation so international names are always accepted. */
const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name (at least 2 characters).")
  .max(120, "Full name must be 120 characters or fewer.")
  .refine(
    (v) => /^[\p{L}\p{M}\s.'-]+$/u.test(v),
    "Use letters, spaces, apostrophes, periods, or hyphens.",
  );

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128, "Password is too long."),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "Acknowledge the Terms and Privacy notice to continue.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export interface PasswordRuleResult {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Enter a password" | "Weak" | "Fair" | "Good" | "Strong";
  rules: PasswordRuleResult[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const rules: PasswordRuleResult[] = [
    { id: "length", label: "At least 8 characters", met: password.length >= 8 },
    { id: "upper", label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter", met: /[a-z]/.test(password) },
    { id: "number", label: "One number", met: /\d/.test(password) },
    { id: "symbol", label: "One symbol (!@#$…)", met: /[^A-Za-z0-9\s]/.test(password) },
  ];

  if (!password) {
    return { score: 0, label: "Enter a password", rules };
  }

  const metCount = rules.filter((r) => r.met).length;
  const bonus = password.length >= 12 ? 1 : 0;
  const total = Math.min(5, metCount + bonus * 0.5);

  if (total <= 2) return { score: 1, label: "Weak", rules };
  if (total < 4) return { score: 2, label: "Fair", rules };
  if (metCount < 5) return { score: 3, label: "Good", rules };
  return { score: 4, label: "Strong", rules };
}
