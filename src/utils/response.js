/**
 * Standardized API response helpers.
 * All endpoints use these so the response shape is always consistent.
 */

const success = (res, data, statusCode = 200, meta = {}) => {
  return res.status(statusCode).json({
    success: true,
    data,
    ...meta,
  });
};

const created = (res, data) => success(res, data, 201);

const error = (res, message, statusCode = 500, details = null) => {
  const body = { success: false, error: { message } };
  if (details) body.error.details = details;
  return res.status(statusCode).json(body);
};

const notFound = (res, resource = 'Resource') =>
  error(res, `${resource} not found`, 404);

const unauthorized = (res, message = 'Unauthorized') =>
  error(res, message, 401);

const forbidden = (res, message = 'Forbidden') =>
  error(res, message, 403);

const badRequest = (res, message, details = null) =>
  error(res, message, 400, details);

module.exports = { success, created, error, notFound, unauthorized, forbidden, badRequest };
