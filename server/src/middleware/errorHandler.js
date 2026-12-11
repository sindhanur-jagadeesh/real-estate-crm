/** 404 handler for unknown API routes. */
export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/** Centralised error handler — must stay last in the middleware chain. */
export function errorHandler(err, req, res, next) {
  // Mongoose validation / cast errors are client errors -> 400.
  const isClientError =
    err.name === 'ValidationError' ||
    err.name === 'CastError' ||
    err.name === 'MongoServerError';

  const status = err.status || (isClientError ? 400 : 500);

  if (status >= 500) {
    console.error('[error]', err.stack);
  }

  res.status(status).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
}
