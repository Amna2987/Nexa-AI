const { rateLimit } = require("express-rate-limit");

const createRateLimiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message,
      code: "TOO_MANY_REQUESTS",
    },
  });

const loginLimiter = createRateLimiter(
  10,
  "Too many login attempts. Please try again later."
);

const signupLimiter = createRateLimiter(
  10,
  "Too many signup attempts. Please try again later."
);

const refreshLimiter = createRateLimiter(
  30,
  "Too many refresh requests. Please try again later."
);
const changePasswordLimiter = createRateLimiter(
  5,
  "Too many password change attempts. Please try again later."
);

const verifyEmailLimiter = createRateLimiter(
  10,
  "Too many verification attempts. Please try again later."
);

const resendVerificationLimiter = createRateLimiter(
  5,
  "Too many verification email requests. Please try again later."
);

const forgotPasswordLimiter = createRateLimiter(
  5,
  "Too many password recovery requests. Please try again later."
);

const resetPasswordLimiter = createRateLimiter(
  10,
  "Too many password reset attempts. Please try again later."
);

module.exports = {
  loginLimiter,
  signupLimiter,
  refreshLimiter,
  changePasswordLimiter,
  verifyEmailLimiter,
  resendVerificationLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
};
//// These are starter limits per client IP over a 15-minute window