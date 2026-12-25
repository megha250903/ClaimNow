export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  const response = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status}).`,
      response.status,
      data?.details || null
    );
  }

  return data;
}

export const api = {
  getMe: () => request("/api/auth/me"),
  getDemoConfig: () => request("/api/auth/demo-config"),
  login: (email, password) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  listClaims: (status) => {
    const query = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
    return request(`/api/claims${query}`);
  },
  getClaim: (id) => request(`/api/claims/${encodeURIComponent(id)}`),
  createClaim: (payload) =>
    request("/api/claims", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  approveClaim: (id) =>
    request(`/api/claims/${encodeURIComponent(id)}/approve`, {
      method: "POST",
    }),
  rejectClaim: (id, reason) =>
    request(`/api/claims/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  listNotifications: () => request("/api/notifications"),
  markNotificationRead: (id) =>
    request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
    }),
  markAllNotificationsRead: () =>
    request("/api/notifications/read-all", {
      method: "POST",
    }),
};

export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
