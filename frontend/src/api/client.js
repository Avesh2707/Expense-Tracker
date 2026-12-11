import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:4000";

const TOKEN_KEY = "expense_tracker_token";
const USER_KEY = "expense_tracker_user";

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);

export const setStoredAuth = (token, user) => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  }
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
};

export const clearStoredAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let unauthorizedHandler = null;
export const registerUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && unauthorizedHandler) {
      const url = error?.config?.url || "";
      if (!url.includes("/api/user/login") && !url.includes("/api/user/register")) {
        unauthorizedHandler();
      }
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (error, fallback = "Something went wrong.") => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
};

export const authApi = {
  register: (payload) => apiClient.post("/api/user/register", payload),
  login: (payload) => apiClient.post("/api/user/login", payload),
  logout: () => apiClient.post("/api/user/logout"),
  getMe: () => apiClient.get("/api/user/me"),
  updateProfile: (payload) => apiClient.put("/api/user/profile", payload),
  updatePassword: (payload) => apiClient.put("/api/user/password", payload),
};

export const dashboardApi = {
  getOverview: (range = "monthly") =>
    apiClient.get("/api/dashboard", { params: { range } }),
  getTransactions: (params = {}) =>
    apiClient.get("/api/dashboard/transactions", { params }),
  downloadExcel: (params = {}) =>
    apiClient.get("/api/dashboard/downloadexcel", {
      params,
      responseType: "blob",
    }),
};

export const incomeApi = {
  getAll: (params = {}) => apiClient.get("/api/income/get", { params }),
  add: (payload, requestId) =>
    apiClient.post("/api/income/add", payload, {
      headers: requestId ? { "X-Idempotency-Key": requestId } : {},
    }),
  update: (id, payload) => apiClient.put(`/api/income/update/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/income/delete/${id}`),
  getOverview: (range = "monthly") =>
    apiClient.get("/api/income/overview", { params: { range } }),
  downloadExcel: (params = {}) =>
    apiClient.get("/api/income/downloadexcel", {
      params,
      responseType: "blob",
    }),
};

export const expenseApi = {
  getAll: (params = {}) => apiClient.get("/api/expense/get", { params }),
  add: (payload, requestId) =>
    apiClient.post("/api/expense/add", payload, {
      headers: requestId ? { "X-Idempotency-Key": requestId } : {},
    }),
  update: (id, payload) => apiClient.put(`/api/expense/update/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/expense/delete/${id}`),
  getOverview: (range = "monthly") =>
    apiClient.get("/api/expense/overview", { params: { range } }),
  downloadExcel: (params = {}) =>
    apiClient.get("/api/expense/downloadexcel", {
      params,
      responseType: "blob",
    }),
};

export default apiClient;
