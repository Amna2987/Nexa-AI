
import { useEffect } from "react";
import {
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import "./App.css";

import VerifyEmail from "./pages/VerifyEmail";
import OAuthCallback from "./pages/OAuthCallback";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import {
  AuthProvider,
  useAuth,
} from "./context/AuthContext";

function AuthFeedback() {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    notice,
    setNotice,
    pendingVerification,
    setPendingVerification,
    pendingEmail,
  } = useAuth();

  useEffect(() => {
    const params = new URLSearchParams(location.search);

    if (params.get("verification") === "pending") {
      setPendingVerification(true);

      setNotice({
        type: "warning",
        message:
          "Your account was created. Please verify your email to activate it.",
      });

      // Remove the query parameter from the browser URL.
      params.delete("verification");

      navigate(
        {
          pathname: location.pathname,
          search: params.toString()
            ? `?${params.toString()}`
            : "",
        },
        { replace: true }
      );
    }
  }, [
    location.search,
    location.pathname,
    navigate,
    setPendingVerification,
    setNotice,
  ]);

  const noticeStyle =
    notice?.type === "error"
      ? "border-red-500/30 bg-red-500/10 text-red-300"
      : notice?.type === "warning"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";

  return (
    <>
      {pendingVerification && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-4 text-center text-amber-100">
          <p className="font-semibold">
            Email verification required
          </p>

          <p className="mt-1 text-sm text-amber-200">
            Please check your inbox to activate your Nexa AI account.
            {pendingEmail ? ` Sent to ${pendingEmail}.` : ""}
          </p>

          <Link
            to="/login"
            className="mt-2 inline-block text-sm underline"
          >
            Go to login to resend the verification email
          </Link>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-50 max-w-sm rounded-xl border px-5 py-4 shadow-xl ${noticeStyle}`}
        >
          <div className="flex items-start justify-between gap-4">
            <p className="text-sm">{notice.message}</p>

            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function HomePage() {
  const { user, logout } = useAuth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
      <h1 className="text-4xl font-bold">Nexa AI</h1>

      <p className="mt-3 text-slate-400">
        AI Research & Document Assistant
      </p>

      {user ? (
        <div className="mt-6">
          <p>Welcome, {user.username}!</p>

          <button
            onClick={logout}
            className="mt-4 rounded-lg bg-slate-800 px-5 py-2 hover:bg-slate-700"
          >
            Logout
          </button>
        </div>
      ) : (
        <div className="mt-6 flex gap-4">
          <Link
            to="/login"
            className="rounded-lg bg-blue-600 px-5 py-3"
          >
            Login
          </Link>

          <Link
            to="/signup"
            className="rounded-lg border border-slate-700 px-5 py-3"
          >
            Create account
          </Link>
        </div>
      )}
    </main>
  );
}

function AppRoutes() {
  return (
    <>
      <AuthFeedback />

     <Routes>
  <Route path="/" element={<HomePage />} />
  <Route path="/login" element={<Login />} />
  <Route path="/signup" element={<Signup />} />
  <Route path="/verify/:token" element={<VerifyEmail />} />
  <Route path="/oauth/callback" element={<OAuthCallback />} />
  <Route path="/forgot-password" element={<ForgotPassword />} />
<Route path="/reset-password/:token" element={<ResetPassword />} />
</Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
