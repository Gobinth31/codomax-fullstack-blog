class ApiError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let message = "An unexpected server error occurred.";
  if (error instanceof ApiError) {
    ({ status, message } = error);
  } else if (error instanceof URIError && error.status === 400) {
    status = 400;
    message = "Invalid URL encoding.";
  } else if (error.type === "entity.parse.failed") {
    status = 400;
    message = "Request body must be valid JSON.";
  } else if (error.status === 413) {
    status = 413;
    message = "Request body is too large.";
  } else if (error.status === 415) {
    status = 415;
    message = "Unsupported request format.";
  } else {
    console.error(error);
  }

  res.status(status).json({ error: { message, ...(error.field && { field: error.field }) } });
}

module.exports = { ApiError, handleError };
