export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  // Handle duplicate key error from MongoDB
  if (err && err.code === 11000) {
    return res.status(409).json({
      error: 'A record with this unique value already exists.',
    });
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid record ID format.',
    });
  }

  // Handle Mongoose ValidationError
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      error: messages[0] || 'Validation failed.',
      details: messages,
    });
  }

  const status = Number(err?.status) || 500;
  if (status >= 500) {
    console.error('Server error:', err?.message || err);
  }
  return res.status(status).json({
    error: err?.message || 'Unexpected server error.',
    ...(err?.details ? { details: err.details } : {}),
  });
}
