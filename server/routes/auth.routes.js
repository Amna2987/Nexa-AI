
const express = require("express");
const router = express.Router();

const asyncHandler = require("../middlewares/async.handler");
const validate = require("../middlewares/validate.middleware");
const { authenticate } = require("../middlewares/auth");
const passport = require("../config/passport");

const {
  signupController,
  loginController,
  logoutController,
  refreshController,
  verifyEmailController,
  resendVerificationController,
  changePasswordController,
  forgotPasswordController,
  resetPasswordController,
  googleCallbackController,
  getCurrentUserController
} = require("../controllers/auth.controllers");

const {
  signupSchema,
  loginSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require("../validators/auth.validators");

const {
  loginLimiter,
  signupLimiter,
  refreshLimiter,
  verifyEmailLimiter,
  resendVerificationLimiter,
  changePasswordLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
} = require("../middlewares/rate-limit.middleware");

// Signup
router.post(
  "/signup",
  signupLimiter,
  validate(signupSchema),
  asyncHandler(signupController)
);

// Login
router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  asyncHandler(loginController)
);

// Refresh access and refresh tokens
router.post(
  "/refresh",
  refreshLimiter,
  asyncHandler(refreshController)
);

// Confirm email
router.post(
  "/verify",
  verifyEmailLimiter,
  validate(verifyEmailSchema),
  asyncHandler(verifyEmailController)
);

// Resend verification email
router.post(
  "/resend-verification",
  resendVerificationLimiter,
  validate(resendVerificationSchema),
  asyncHandler(resendVerificationController)
);

// Forgot password
router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(forgotPasswordController)
);

// Reset password
router.post(
  "/reset-password",
  resetPasswordLimiter,
  validate(resetPasswordSchema),
  asyncHandler(resetPasswordController)
);

// Change password
router.patch(
  "/change-password",
  authenticate,
  changePasswordLimiter,
  validate(changePasswordSchema),
  asyncHandler(changePasswordController)
);

// Logout
router.post(
  "/logout",
  asyncHandler(logoutController)
);

// Start Google OAuth
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["openid", "profile", "email"],
    prompt: "select_account",
    session: false,
  })
);

// Google callback
router.get(
  "/google/callback",
  (req, res, next) => {
    passport.authenticate(
      "google",
      { session: false },
      (err, authResult, info) => {
        if (err) {
          console.error("[Google OAuth] Error:", {
            name: err.name,
            message: err.message,
          });

          return next(err);
        }

        if (!authResult) {
          console.error("[Google OAuth] Authentication failed:", {
            message: info?.message || "No user returned",
          });

          return res.redirect(
            `${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/?oauth=failed`
          );
        }

        req.user = authResult;

        return asyncHandler(googleCallbackController)(
          req,
          res,
          next
        );
      }
    )(req, res, next);
  }
);

router.get(
  "/me",
  authenticate,
  asyncHandler(getCurrentUserController)
);

module.exports = router;
