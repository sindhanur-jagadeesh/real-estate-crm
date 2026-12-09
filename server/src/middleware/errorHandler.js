/** 404 handler for unknown API routes. */
export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/** Centralised error handler — must stay last in the middleware chain. */
export function errorHandler(err, req, res, next) {
  console.error('[error]', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
}
