// An error we throw on purpose, carrying an HTTP status the error handler can use.
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = ApiError;
