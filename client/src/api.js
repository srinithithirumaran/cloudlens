const TOKEN_KEY = 'cloudlens_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (res.status === 204) return null;
  let data;
  try {
    data = await res.json();
  } catch {
    const message = res.status >= 500
      ? 'The API server is unavailable. Check that the backend is running and MongoDB is connected.'
      : 'The server returned an invalid response.';
    throw new ApiError(message, res.status);
  }

  if (!res.ok) {
    // An expired token while logged in sends the person back to the login screen.
    if (res.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event('cloudlens:logout'));
    }
    throw new ApiError(data.error?.message || 'Something went wrong', res.status, data.error?.details);
  }
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
};

export const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n || 0);
