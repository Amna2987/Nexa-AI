import axios from "axios";

// Backend API base URL.
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

let currentAccessToken = null;
let refreshPromise = null;
let authHandlers = {};

export function setAccessToken(token) {
  currentAccessToken = token || null;
}

export function getAccessToken() {
  return currentAccessToken;
}

export function registerAuthHandlers(handlers) {
  authHandlers = handlers || {};

  return () => {
    authHandlers = {};
  };
}

function shouldSkipRefresh(url = "") {
  const path = url.split("?")[0].replace(/\/+$/, "");

  const excludedRoutes = [
    "/auth/signup",
    "/auth/login",
    "/auth/refresh",
    "/auth/verify",
    "/auth/resend-verification",
    "/auth/logout",
    "/auth/forgot-password",
    "/auth/reset-password",
  ];

  return excludedRoutes.some((route) => path.endsWith(route));
}

function getResponseData(response) {
  const body = response?.data;

  if (body && Object.prototype.hasOwnProperty.call(body, "data")) {
    return body.data;
  }

  return body;
}

function normalizeApiError(error) {
  const responseBody = error.response?.data;

  if (responseBody) {
    error.message =
      responseBody.message || error.message || "Something went wrong.";

    error.code = responseBody.code || responseBody.error?.code || error.code;

    error.status = error.response?.status;
  }

  return error;
}

// Attach CSRF and access-token headers.
api.interceptors.request.use(
  (config) => {
    config.headers = config.headers || {};

    const method = (config.method || "get").toUpperCase();

    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      config.headers["X-Requested-With"] = "XMLHttpRequest";
    }

    if (currentAccessToken) {
      config.headers.Authorization = `Bearer ${currentAccessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Automatically refresh expired access tokens.
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;
    const errorCode = error.response?.data?.code || error.code;

    // This must come before the normal 401 refresh check.
    // A revoked token must not be refreshed.
    if (errorCode === "TOKEN_REVOKED") {
      setAccessToken(null);
      authHandlers.onAuthExpired?.();

      return Promise.reject(normalizeApiError(error));
    }

    const isAuthenticationError = [
      "UNAUTHORIZED",
      "TOKEN_EXPIRED",
      "INVALID_ACCESS_TOKEN",
    ].includes(errorCode);

    if (
      error.response?.status !== 401 ||
      !isAuthenticationError ||
      !originalRequest ||
      originalRequest._retry ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(normalizeApiError(error));
    }

    originalRequest._retry = true;

    try {
      // Share one refresh request across simultaneous failures.
      if (!refreshPromise) {
        refreshPromise = api
          .post("/auth/refresh")
          .then((response) => {
            const data = getResponseData(response);

            if (!data?.accessToken) {
              throw new Error(
                "The refresh endpoint did not return an access token.",
              );
            }

            return data;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const data = await refreshPromise;

      setAccessToken(data.accessToken);

      authHandlers.onTokenRefreshed?.(data.accessToken);

      // Retry the original request.
      originalRequest.headers = originalRequest.headers || {};

      originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      setAccessToken(null);
      authHandlers.onAuthExpired?.();

      return Promise.reject(normalizeApiError(refreshError));
    }
  },
);

export default api;
