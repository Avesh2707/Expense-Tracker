/**
 * Handle unmatched routes with a consistent JSON 404 response.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler that avoids leaking sensitive stack details in production.
 */
export function errorHandler(err, req, res, _next) {
  if (err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid resource ID format.",
    });
  }

  if (err?.name === "ValidationError") {
    const firstMsg =
      Object.values(err.errors || {})[0]?.message || "Validation failed.";
    return res.status(400).json({
      success: false,
      message: firstMsg,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Duplicate record conflict.",
    });
  }

  const statusCode = err?.statusCode || 500;
  const message = err?.message || "Internal server error.";

  if (statusCode >= 500) {
    console.error("Server error:", err?.message || "Unknown error");
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
}
