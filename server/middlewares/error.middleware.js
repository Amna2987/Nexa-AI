
const { AppError } = require("../utils/errors");

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const isAppError = err instanceof AppError;

  const status = isAppError ? err.status : 500;

  // Log unexpected errors server-side, without secrets.
  if (!isAppError) {
    console.error("Unexpected server error:", err.message);
  }

  return res.status(status).json({
    success: false,
    message: isAppError
      ? err.message
      : "Internal server error",
    code: isAppError ? err.code : "INTERNAL_ERROR",
  });
}

module.exports = errorMiddleware;