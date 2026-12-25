export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Malformed JSON request body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload." });
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const details = {};
    for (const [field, issue] of Object.entries(err.errors || {})) {
      details[field] = issue.message;
    }
    return res.status(400).json({ error: "Validation failed.", details });
  }

  // Mongoose invalid ObjectId cast error
  if (err.name === "CastError") {
    return res.status(400).json({ error: "Invalid identifier format." });
  }

  // Duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({ error: "A record with this unique value already exists." });
  }

  console.error(err);
  return res.status(500).json({ error: "Internal server error." });
}
