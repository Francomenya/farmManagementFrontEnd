export class ApiError extends Error {
  constructor(message, { status = 0, errors = [], isNetwork = false, isTimeout = false, retryAfter = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.isNetwork = isNetwork;
    this.isTimeout = isTimeout;
    this.retryAfter = retryAfter;
    this.passwordChangeRequired = status === 403 && /change your password/i.test(message || '');
    this.fieldErrors = {};
    for (const e of errors) if (e && e.field && !this.fieldErrors[e.field]) this.fieldErrors[e.field] = e.message;
  }
  get isValidation() { return this.status === 422 || this.status === 400; }
  get isForbidden() { return this.status === 403; }
  get isNotFound() { return this.status === 404; }
}

export function normalizeError(err) {
  if (err instanceof ApiError) return err;
  const res = err && err.response;
  if (!res) {
    const timeout = err && (err.code === 'ECONNABORTED' || /timeout/i.test(err.message || ''));
    return new ApiError(
      timeout ? 'The request timed out. Please try again.' : 'Cannot reach the server. Check your connection.',
      { isNetwork: !timeout, isTimeout: !!timeout }
    );
  }
  const body = res.data && typeof res.data === 'object' ? res.data : {};
  const fallback = {
    401: 'Your session has expired. Please sign in again.',
    403: 'You do not have permission to do that.',
    404: 'The requested record was not found.',
    429: 'Too many attempts. Please wait and try again.',
    500: 'Something went wrong on the server.',
  }[res.status] || 'Request failed.';
  const retry = res.headers && (res.headers['retry-after'] || res.headers['Retry-After']);
  return new ApiError(body.message || fallback, {
    status: res.status,
    errors: Array.isArray(body.errors) ? body.errors : [],
    retryAfter: retry ? Number(retry) : null,
  });
}

// Push server-side field errors into react-hook-form. Returns messages that had no matching field.
export function applyServerErrors(setError, apiError, knownFields = []) {
  const leftovers = [];
  for (const e of apiError.errors || []) {
    if (e.field && (!knownFields.length || knownFields.includes(e.field))) {
      setError(e.field, { type: 'server', message: e.message });
    } else leftovers.push(e.message);
  }
  return leftovers;
}
