
const authServices = require("../services/auth.services");
const { AppError } = require("../utils/errors");
const { success } = require("../utils/response.utils");

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
  };
}

const COOKIE_NAME = "refreshToken";
const isProduction = process.env.NODE_ENV === "production";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function clearRefreshCookie(res) {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie(COOKIE_NAME, options);
}

// Signup
exports.signupController = async (req, res) => {
  const user = await authServices.signupService(req.body);

  return success(
    res,
    "Account created. Please verify your email.",
    toPublicUser(user),
    {},
    201
  );
};

// Email verification + automatic login
exports.verifyEmailController = async (req, res) => {
  const { user, accessToken, refreshToken } =
    await authServices.verifyEmailService(req.body.token);

  res.cookie(COOKIE_NAME, refreshToken, cookieOptions());

  return success(
    res,
    "Email verified successfully. Welcome to Nexa AI!",
    {
      user: toPublicUser(user),
      accessToken,
    },
    {},
    200
  );
};

// Resend email verification
exports.resendVerificationController = async (req, res) => {
  const result = await authServices.resendVerificationService(
    req.body.email
  );

  return success(
    res,
    result.message,
    {},
    {},
    200
  );
};

// Login
exports.loginController = async (req, res) => {
  const { user, accessToken, refreshToken } =
    await authServices.loginService(req.body);

  res.cookie(COOKIE_NAME, refreshToken, cookieOptions());
  return success(
    res,
    "Login successful",
    {
      user: toPublicUser(user),
      accessToken,
    },
    {},
    200
  );
};

// Refresh session
exports.refreshController = async (req, res) => {
  const refreshToken = req.cookies?.[COOKIE_NAME];

  if (!refreshToken) {
    throw new AppError("Please log in", 401, "UNAUTHORIZED");
  }

  const {
    user,
    accessToken,
    refreshToken: newRefreshToken,
  } = await authServices.refreshService(refreshToken);

  res.cookie(COOKIE_NAME, newRefreshToken, cookieOptions());

  return success(
    res,
    "Session refreshed successfully",
    {
      user: toPublicUser(user),
      accessToken,
    },
    {},
    200
  );
};

// Forgot password
exports.forgotPasswordController = async (req, res) => {
  const result = await authServices.forgotPasswordService(
    req.body.email
  );

  return success(
    res,
    result.message,
    {},
    {},
    200
  );
};

// Reset password
exports.resetPasswordController = async (req, res) => {
  const result = await authServices.resetPasswordService(
    req.body.token,
    req.body.newPassword
  );

  clearRefreshCookie(res);

  return success(
    res,
    result.message,
    { ok: true },
    {},
    200
  );
};

// Change password (authenticated user)
exports.changePasswordController = async (req, res) => {
  const result = await authServices.changePasswordService(
    req.user.sub,
    req.body.currentPassword,
    req.body.newPassword
  );

  clearRefreshCookie(res);

  return success(
    res,
    result.message,
    { ok: true },
    {},
    200
  );
};

// Logout
exports.logoutController = async (req, res) => {
    const refreshToken = req.cookies?.[COOKIE_NAME];

    // Revoke the refresh-token session in the database.
    await authServices.logoutService(refreshToken);

    // Clear the refresh-token cookie.
    clearRefreshCookie(res);

    // Destroy the temporary Google OAuth session.
    if (req.session) {
        await new Promise((resolve, reject) => {
            req.session.destroy((error) => {
                if (error) return reject(error);
                resolve();
            });
        });
    }

    // Clear the browser's OAuth session cookie.
    res.clearCookie("nexa.oauth.sid", {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        path: "/api/auth",
    });

    return success(
        res,
        "Logged out successfully",
        { ok: true },
        {},
        200
    );
};
// Google OAuth callback
exports.googleCallbackController = async (req, res) => {
  const clientOrigin = process.env.CLIENT_ORIGIN;

if (!clientOrigin) {
  throw new Error("CLIENT_ORIGIN is not configured.");
}

  if (req.user?.verificationRequired) {
    return res.redirect(
      `${clientOrigin}/?verification=pending`
    );
  }

  const { refreshToken } = req.user;

  res.cookie(COOKIE_NAME, refreshToken, cookieOptions());

  return res.redirect(`${clientOrigin}/oauth/callback`);
};

exports.getCurrentUserController = async (req, res) => {
  return success(
    res,
    "Authenticated user retrieved successfully",
    {
      user: req.user,
    },
    {},
    200
  );
};