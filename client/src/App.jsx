
import { useEffect } from "react";
import {
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ToastContainer } from "react-toastify";

import "react-toastify/dist/ReactToastify.css";

import VerifyEmail from "./pages/VerifyEmail";
import OAuthCallback from "./pages/OAuthCallback";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Home from "./pages/Home";
import AppLayout from "./pages/app/AppLayout";
import Dashboard from "./pages/app/Dashboard";
import Documents from "./pages/app/Documents";
import Workspace from "./pages/app/Workspace";

import ProtectedRoute from "./components/user/ProtectedRoute";

import {
  AuthProvider,
  useAuth,
} from "./context/AuthContext";

import { UserProvider } from "./context/UserContext";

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

    if (params.get("verification") !== "pending") {
      return;
    }

    setPendingVerification(true);

    setNotice({
      type: "warning",
      message:
        "Your account was created. Please verify your email to activate it.",
    });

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

function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-primary">
        Error 404
      </p>

      <h1 className="mt-3 text-4xl font-bold text-foreground">
        Page not found
      </h1>

      <p className="mt-3 max-w-md text-muted-foreground">
        The page you're looking for doesn't exist or may have been moved.
      </p>

      <Link
        to="/"
        className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        Back to home
      </Link>
    </main>
  );
}

function AppRoutes() {
  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={4000}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />

      <AuthFeedback />

      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify/:token" element={<VerifyEmail />} />
        <Route path="/oauth/callback" element={<OAuthCallback />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        {/* Protected application */}
        <Route
          element={
            <ProtectedRoute allowedRoles={["admin", "user"]} />
          }
        >
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/workspace" element={<Workspace />} />
          </Route>
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <UserProvider>
        <AppRoutes />
      </UserProvider>
    </AuthProvider>
  );
}

export default App;
