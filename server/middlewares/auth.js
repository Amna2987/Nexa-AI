
const TokenService = require("../services/token.service");
const User = require("../models/User.model");
const { AppError } = require("../utils/errors");

async function authenticate(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !/^Bearer\s+\S+$/i.test(header)) {
    return next(
      new AppError(
        "Authentication required",
        401,
        "UNAUTHORIZED"
      )
    );
  }

  const token = header.replace(/^Bearer\s+/i, "");

  let payload;

  try {
    payload = TokenService.verifyAccessToken(token);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return next(
        new AppError(
          "Access token has expired",
          401,
          "TOKEN_EXPIRED"
        )
      );
    }

    if (error.name === "JsonWebTokenError") {
      return next(
        new AppError(
          "Invalid access token",
          401,
          "INVALID_ACCESS_TOKEN"
        )
      );
    }

    return next(error);
  }

  if (!payload?.sub) {
    return next(
      new AppError(
        "Invalid access token",
        401,
        "INVALID_ACCESS_TOKEN"
      )
    );
  }

  try {
    // Always obtain the current role and verification status from MongoDB.
   const user = await User.findById(payload.sub).select(
  "_id username email role isVerified tokenVersion"
);

const currentVersion = user.tokenVersion ?? 0;
const tokenVersion = payload.tokenVersion ?? 0;

if (tokenVersion !== currentVersion) {
  return next(
    new AppError(
      "Your authentication session has expired. Please log in again.",
      401,
      "TOKEN_REVOKED"
    )
  );
}

    if (!user || !user.isVerified) {
      return next(
        new AppError(
          "Your account is unavailable or requires email verification",
          401,
          "ACCOUNT_UNAVAILABLE"
        )
      );
    }

    // Expose a consistent authenticated-user object.
    req.user = {
      id: user._id.toString(),
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError(
          "Authentication required",
          401,
          "UNAUTHORIZED"
        )
      );
    }

    if (
      !allowedRoles.length ||
      !allowedRoles.includes(req.user.role)
    ) {
      return next(
        new AppError(
          "You don't have permission to access this resource",
          403,
          "FORBIDDEN"
        )
      );
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
};
