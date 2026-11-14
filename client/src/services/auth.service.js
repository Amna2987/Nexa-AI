import api from "../api/axios";

function unwrapResponse(response) {
  const body = response.data;
  return body?.data ?? body;
}

const signup = (data) =>
  api.post("/auth/signup", data).then(unwrapResponse);

const login = (data) =>
  api.post("/auth/login", data).then(unwrapResponse);

const logout = () =>
  api.post("/auth/logout").then(unwrapResponse);

const refresh = () =>
  api.post("/auth/refresh").then(unwrapResponse);

const verifyEmail = (token) =>
  api.post("/auth/verify", { token }).then(unwrapResponse);

const resendVerification = (email) =>
  api.post("/auth/resend-verification", { email }).then(unwrapResponse);

const forgotPassword = (email) =>
  api.post("/auth/forgot-password", { email }).then(unwrapResponse);

const resetPassword = (token, newPassword) =>
  api
    .post("/auth/reset-password", { token, newPassword })
    .then(unwrapResponse);

const changePassword = (data) =>
  api.patch("/auth/change-password", data).then(unwrapResponse);

const health = () =>
  api.get("/health").then(unwrapResponse);

export const AuthServices = {
  signup,
  login,
  logout,
  refresh,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  changePassword,
  health,
};

export default AuthServices;