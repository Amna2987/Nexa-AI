
const { z } = require("zod");

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());

const signupSchema = z.object({
  username: z.string().trim().min(2).max(50),
  email: emailSchema,
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

const verifyEmailSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i, {
    message: "Invalid verification token",
  }),
});

const resendVerificationSchema = z.object({
  email: emailSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i, {
    message: "Invalid password reset token",
  }),
  newPassword: z.string().min(8).max(128),
});

module.exports = {
  signupSchema,
  loginSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
