
const { AppError } = require("../utils/errors");

const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

function getAllowedOrigins() {
  return (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((item) => {
      try {
        return new URL(item.trim()).origin;
      } catch {
        throw new Error(
          "CLIENT_ORIGIN must contain valid absolute origins."
        );
      }
    })
    .filter(Boolean);
}

function getRequestOrigin(req) {
  const origin = req.get("origin");

  if (origin && origin !== "null") {
    try {
      return new URL(origin).origin;
    } catch {
      return null;
    }
  }

  const referer = req.get("referer");

  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return null;
    }
  }

  return null;
}

function csrfProtection(req, res, next) {
  // Safe HTTP methods must never change application state.
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins();
  const requestOrigin = getRequestOrigin(req);

  // Reject unknown, missing, and opaque origins.
  if (
    !requestOrigin ||
    !allowedOrigins.includes(requestOrigin)
  ) {
    return next(
      new AppError(
        "Request origin is not allowed",
        403,
        "CSRF_ORIGIN_INVALID"
      )
    );
  }

  // Require a custom AJAX header.
  if (
    req.get("X-Requested-With") !== "XMLHttpRequest"
  ) {
    return next(
      new AppError(
        "Missing required request protection header",
        403,
        "CSRF_HEADER_MISSING"
      )
    );
  }

  return next();
}

module.exports = csrfProtection;
