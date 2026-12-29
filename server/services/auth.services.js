const User = require("../models/User.model");
const { AppError } = require("../utils/errors");
const TokenService = require("../services/token.service");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const RefreshSession = require("../models/RefreshSession.model");

//// Refresh Session Management Revocation

function hashRefreshToken(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

async function saveRefreshSession(userId, token) {
  const payload = TokenService.verifyRefreshToken(token);

  await RefreshSession.create({
    userId,
    tokenHash: hashRefreshToken(token),
    expiresAt: new Date(payload.exp * 1000),
  });
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function generateEmailVerificationToken() {
  const token = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  return {
    token,
    hashedToken,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  };
}

async function sendVerificationEmail(email, token) {
  const link = `${process.env.CLIENT_ORIGIN}/verify/${token}`;

  await transporter.sendMail({
    to: email,
    subject: "Verify your Nexa AI email",
    text: `Verify your email using this link: ${link}`,
    html: `
      <h2>Email Verification</h2>
      <p>Click below to verify your Nexa AI account.</p>
      <a href="${link}">Verify Email</a>
      <p>This link expires in 15 minutes.</p>
    `,
  });
}

exports.signupService = async (signupData) => {
  const username = signupData.username?.trim();
  const email = signupData.email?.trim().toLowerCase();
  const password = signupData.password;

  // Basic defensive checks; add schema validation middleware too.
  if (!username || !email || typeof password !== "string") {
    throw new AppError("Username, email, and password are required", 400);
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new AppError("Unable to register with this email", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const verificationToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  let user;

  try {
    user = await User.create({
      username,
      email,
      password: hashedPassword,
      emailVerificationToken: hashedToken,
      emailVerificationTokenExpiry: new Date(Date.now() + 15 * 60 * 1000),
    });
  } catch (error) {
    // Handles concurrent signups that collide on the unique email index.
    if (error.code === 11000) {
      throw new AppError("Unable to register with this email", 409);
    }
    throw error;
  }

  const link = `${process.env.CLIENT_ORIGIN}/verify/${verificationToken}`;

  try {
    await transporter.sendMail({
      to: email,
      subject: "Verify your Nexa AI email",
      text: `Verify your email using this link: ${link}`,
      html: `<h2>Email Verification</h2>
             <p>Click below to verify your email.</p>
             <a href="${link}">Verify Email</a>`,
    });
  } catch (error) {
    // Avoid logging the verification token or email credentials.
    // A resend-verification workflow should handle delivery retries.
    throw new AppError(
      "Account created, but verification email delivery failed. Please request a new verification email.",
      503,
    );
  }

  return user;
};


exports.verifyEmailService = async (token) => {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
  ) {
    throw new AppError(
      "Invalid or expired verification link",
      400,
      "INVALID_VERIFICATION_TOKEN"
    );
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const user = await User.findOneAndUpdate(
    {
      emailVerificationToken: hashedToken,
      emailVerificationTokenExpiry: { $gt: new Date() },
      isVerified: false,
    },
    {
      $set: {
        isVerified: true,
        emailVerificationToken: null,
        emailVerificationTokenExpiry: null,
      },
    },
    { new: true }
  );

  if (!user) {
    throw new AppError(
      "Invalid, expired, or already used verification link",
      400,
      "INVALID_VERIFICATION_TOKEN"
    );
  }

  const userId = user._id.toString();

  const accessToken = TokenService.signAccessToken({
    sub: userId,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  const refreshToken = TokenService.signRefreshToken({
    sub: userId,
  });

  await saveRefreshSession(userId, refreshToken);

  return {
    user,
    accessToken,
    refreshToken,
  };
};


exports.loginService = async (loginData) => {
  const email = loginData.email?.trim().toLowerCase();
  const { password } = loginData;

  if (!email || typeof password !== "string" || !password) {
    throw new AppError(
      "Email and password are required",
      400
    );
  }

  // Find user and explicitly include the password.
  const loginUser = await User.findOne({ email }).select("+password");

  if (!loginUser) {
    throw new AppError(
      "Invalid email or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  // FIRST: Check the password.
  const isMatched = await loginUser.comparePassword(password);

  if (!isMatched) {
    throw new AppError(
      "Invalid email or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  // SECOND: Check email verification.
  if (!loginUser.isVerified) {
    throw new AppError(
      "Please verify your email before logging in.",
      403,
      "EMAIL_NOT_VERIFIED"
    );
  }

  // THIRD: Generate authentication tokens.
  const userId = loginUser._id.toString();

  const accessToken = TokenService.signAccessToken({
    sub: userId,
    email: loginUser.email,
    role: loginUser.role,
    tokenVersion: loginUser.tokenVersion ?? 0,
  });

  const refreshToken = TokenService.signRefreshToken({
    sub: userId,
  });

  await saveRefreshSession(userId, refreshToken);

  return {
    user: loginUser,
    accessToken,
    refreshToken,
  };
};


exports.refreshService = async (token) => {
  let payload;

  try {
    payload = TokenService.verifyRefreshToken(token);
  } catch {
    throw new AppError(
      "Invalid or expired refresh token",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }

  if (!payload.sub) {
    throw new AppError(
      "Invalid refresh token",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }

  // Atomically consume the old session.
  // A revoked or expired session cannot be reused.
  const oldSession = await RefreshSession.findOneAndUpdate(
    {
      userId: payload.sub,
      tokenHash: hashRefreshToken(token),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: { revokedAt: new Date() },
    },
    { new: true }
  );

  if (!oldSession) {
    throw new AppError(
      "Refresh token is invalid, expired, or already used",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }

  const user = await User.findById(payload.sub);

  if (!user || !user.isVerified) {
    throw new AppError(
      "Unable to refresh session",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }

  const userId = user._id.toString();

  const accessToken = TokenService.signAccessToken({
    sub: userId,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  // Rotate the refresh token too.
  const refreshToken = TokenService.signRefreshToken({
    sub: userId,
  });

  await saveRefreshSession(userId, refreshToken);

  return {
  user,
  accessToken,
  refreshToken,
};
};

exports.logoutService = async (token) => {
  if (!token) return;

  await RefreshSession.updateOne(
    {
      tokenHash: hashRefreshToken(token),
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );
};

exports.googleLoginService = async (profile) => {
  const googleId = profile.id;
  const emailVerified = profile._json?.email_verified === true;
  const googleEmail = profile.emails?.[0]?.value;

  if (!googleId || !emailVerified || !googleEmail) {
    throw new AppError(
      "Google account must have a verified email address",
      400,
      "GOOGLE_EMAIL_NOT_VERIFIED"
    );
  }

  const email = googleEmail.trim().toLowerCase();

  let user = await User.findOne({ googleId }).select(
    "+emailVerificationToken +emailVerificationTokenExpiry"
  );

  let verificationTokenToSend = null;

  // First-time Google registration.
  if (!user) {
    const existingUser = await User.findOne({ email });

    // Never silently link an existing local account.
    if (existingUser) {
      throw new AppError(
        "An account with this email already exists. Please sign in using your existing method.",
        409,
        "ACCOUNT_ALREADY_EXISTS"
      );
    }

    const verification = generateEmailVerificationToken();

    const username =
      profile.displayName?.trim().slice(0, 50) ||
      email.split("@")[0].slice(0, 50);

    try {
      user = await User.create({
        username,
        email,
        googleId,
        authProvider: "google",

        // Nexa AI requires its own email verification.
        isVerified: false,

        emailVerificationToken: verification.hashedToken,
        emailVerificationTokenExpiry: verification.expiresAt,
      });

      verificationTokenToSend = verification.token;
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError(
          "Unable to create your Google account. Please try again.",
          409,
          "GOOGLE_ACCOUNT_CONFLICT"
        );
      }

      throw error;
    }
  }

  // Existing Google account that hasn't verified its Nexa email.
  if (!user.isVerified && !verificationTokenToSend) {
    const hasValidVerificationToken =
      user.emailVerificationToken &&
      user.emailVerificationTokenExpiry &&
      user.emailVerificationTokenExpiry > new Date();

    // Generate a fresh token if the previous one is missing or expired.
    if (!hasValidVerificationToken) {
      const verification = generateEmailVerificationToken();

      user.emailVerificationToken = verification.hashedToken;
      user.emailVerificationTokenExpiry = verification.expiresAt;

      await user.save();

      verificationTokenToSend = verification.token;
    }
  }

  // Send verification email when a new token was generated.
  if (verificationTokenToSend) {
    try {
      await sendVerificationEmail(email, verificationTokenToSend);
    } catch (error) {
      // Allow another attempt to generate and send a fresh token.
      user.emailVerificationToken = null;
      user.emailVerificationTokenExpiry = null;

      await user.save();

      throw new AppError(
        "Your account was created, but the verification email could not be sent. Please try signing in again.",
        503,
        "VERIFICATION_EMAIL_FAILED"
      );
    }
  }

  // Never issue application tokens before Nexa AI verification.
  if (!user.isVerified) {
    return {
      verificationRequired: true,
    };
  }

  // Already verified Google account: normal login.
  const userId = user._id.toString();

  const accessToken = TokenService.signAccessToken({
    sub: userId,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  });

  const refreshToken = TokenService.signRefreshToken({
    sub: userId,
  });

  await saveRefreshSession(userId, refreshToken);
// console.log("Google login successful for user:", accessToken);
  return {
    user,
    accessToken,
    refreshToken,
  };
};
exports.changePasswordService = async (
  userId,
  currentPassword,
  newPassword
) => {
  // Retrieve the user's password because the schema uses select: false.
  const user = await User.findById(userId).select("+password");

  if (!user) {
    throw new AppError(
      "User account not found",
      404,
      "USER_NOT_FOUND"
    );
  }

  // Google-only users do not have a local password to change.
  if (user.authProvider === "google" || !user.password) {
    throw new AppError(
      "This account does not have a password. Use the appropriate password setup or recovery flow.",
      400,
      "PASSWORD_NOT_AVAILABLE"
    );
  }

  // Verify the existing password.
  const isMatched = await user.comparePassword(currentPassword);

  if (!isMatched) {
    throw new AppError(
      "Current password is incorrect",
      401,
      "INVALID_CURRENT_PASSWORD"
    );
  }

  // Prevent changing the password to the same value.
  const isSamePassword = await bcrypt.compare(
    newPassword,
    user.password
  );

  if (isSamePassword) {
    throw new AppError(
      "New password must be different from your current password",
      400,
      "SAME_PASSWORD"
    );
  }

  // Hash the new password before saving it.
  user.password = await bcrypt.hash(newPassword, 12);

user.tokenVersion = (user.tokenVersion ?? 0) + 1;


  await user.save();

  // Revoke all active refresh sessions for this user.
  await RefreshSession.updateMany(
    {
      userId: user._id,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  return {
    message: "Password changed successfully. Please log in again.",
  };
};


exports.forgotPasswordService = async (emailInput) => {
  const email = emailInput.trim().toLowerCase();

  const message =
    "If an eligible account exists, password reset instructions have been sent.";

  const user = await User.findOne({ email }).select(
    "+passwordResetToken +passwordResetTokenExpiry"
  );

  // Google-only accounts cannot reset a local password.
  // Unverified local accounts are allowed.
  if (!user || user.authProvider !== "local") {
    return { message };
  }

  const token = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  user.passwordResetToken = hashedToken;
  user.passwordResetTokenExpiry = new Date(
    Date.now() + 15 * 60 * 1000
  );

  await user.save();

  const resetLink =
    `${process.env.CLIENT_ORIGIN}/reset-password/${token}`;

  try {
    await transporter.sendMail({
      to: email,
      subject: "Reset your Nexa AI password",
      text: `Reset your password using this link: ${resetLink}`,
      html: `
        <h2>Password Reset</h2>
        <p>We received a request to reset your Nexa AI password.</p>
        <a href="${resetLink}">Reset Password</a>
        <p>This link expires in 15 minutes.</p>
        <p>If you didn't request this, you can ignore this email.</p>
      `,
    });
  } catch (error) {
    user.passwordResetToken = null;
    user.passwordResetTokenExpiry = null;

    await user.save();

    console.error("Password reset email delivery failed.");
  }

  return { message };
};



exports.resetPasswordService = async (token, newPassword) => {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
  ) {
    throw new AppError(
      "Invalid or expired password reset link",
      400,
      "INVALID_RESET_TOKEN"
    );
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  // Atomically consume the reset token and update the account.
  const user = await User.findOneAndUpdate(
    {
      passwordResetToken: hashedToken,
      passwordResetTokenExpiry: { $gt: new Date() },
      authProvider: "local",
    },
    {
      $set: {
        password: hashedPassword,

        // Successful reset confirms access to the registered email.
        isVerified: true,

        // Consume the password-reset token.
        passwordResetToken: null,
        passwordResetTokenExpiry: null,

        // Invalidate any outstanding email-verification link.
        emailVerificationToken: null,
        emailVerificationTokenExpiry: null,
      },
       $inc: {
    tokenVersion: 1,
  },
    },
    { new: true }
  );

  if (!user) {
    throw new AppError(
      "Invalid, expired, or already used password reset link",
      400,
      "INVALID_RESET_TOKEN"
    );
  }

  // Revoke every active refresh session.
  await RefreshSession.updateMany(
    {
      userId: user._id,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  return {
    message:
      "Password reset successfully. Your email is verified. Please log in with your new password.",
  };
};

exports.resendVerificationService = async (emailInput) => {
  const email = emailInput.trim().toLowerCase();

  const message =
    "If an account requires verification, a verification email has been sent.";

  const user = await User.findOne({ email }).select(
    "+emailVerificationToken +emailVerificationTokenExpiry"
  );

  if (!user || user.isVerified) {
    return { message };
  }

  const verification = generateEmailVerificationToken();

  user.emailVerificationToken = verification.hashedToken;
  user.emailVerificationTokenExpiry = verification.expiresAt;

  await user.save();

  try {
    await sendVerificationEmail(email, verification.token);
  } catch (error) {
    user.emailVerificationToken = null;
    user.emailVerificationTokenExpiry = null;

    await user.save();

    console.error("Verification email delivery failed.");
  }

  return { message };
};