
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { X } from "lucide-react";

export default function Login() {

  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  const {
    login,
    googleLogin,
    resendVerification,
    pendingEmail,
    setNotice,
  } = useAuth();

  const [email, setEmail] = useState(pendingEmail);
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setLoading(true);

      await login(email, password);

      setNotice({
        type: "success",
        message: "Welcome back to Nexa AI!",
      });

      navigate(
  redirectTo === "/" || redirectTo === "/login"
    ? "/dashboard"
    : redirectTo,
  { replace: true }
);
    } catch (error) {
      console.log("error", error.code)
      //   if (error.code === "EMAIL_NOT_VERIFIED") {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        setShowResend(true);

        setNotice({
          type: "warning",
          message: "Please verify your email before logging in.",
        });
      } else {
        setNotice({
          type: "error",
          message: error.message,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email.trim()) {
      setNotice({
        type: "error",
        message: "Please enter your email address.",
      });
      return;
    }

    try {
      setResending(true);

      await resendVerification(email);

      setNotice({
        type: "success",
        message:
          "If your account requires verification, a new email has been sent.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        message: error.message,
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
      <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <button
  type="button"
  onClick={() => navigate("/")}
  aria-label="Close login"
  className="absolute right-5 top-5 rounded-full p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
>
  <X size={20} />
</button>
        <h1 className="text-center text-3xl font-bold">
          Welcome Back
        </h1>

        <p className="mt-2 text-center text-slate-400">
          Sign in to your Nexa AI account
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Email address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={128}
              autoComplete="current-password"
              placeholder="Your password"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
            />
            <div className="text-right">
              <Link
                to="/forgot-password"
                className="text-sm text-blue-400 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {showResend && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="mt-4 w-full text-sm text-amber-300 underline disabled:opacity-60"
          >
            {resending
              ? "Sending verification email..."
              : "Resend verification email"}
          </button>
        )}

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-700" />
          <span className="text-xs text-slate-500">OR</span>
          <div className="h-px flex-1 bg-slate-700" />
        </div>

        <button
          type="button"
          onClick={googleLogin}
          className="w-full rounded-lg border border-slate-700 px-4 py-3 font-medium transition hover:bg-slate-800"
        >
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-slate-400">
          Don't have an account?{" "}
          <Link
            to="/signup"
            className="text-blue-400 hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}
