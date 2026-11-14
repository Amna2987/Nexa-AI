
import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function VerifyEmail() {
  const { token } = useParams();
  const navigate = useNavigate();

  const { verifyEmail, setNotice } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleVerification() {
    if (!token) {
      setError("Verification token is missing.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await verifyEmail(token);

      setNotice({
        type: "success",
        message: "Your email has been verified. Welcome to Nexa AI!",
      });

      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.message || "Email verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <div className="mb-4 text-4xl">✉️</div>

        <h1 className="mb-4 text-2xl font-bold">
          Verify Your Email
        </h1>

        <p className="mb-6 text-slate-300">
          Click below to confirm your email address and activate
          your Nexa AI account.
        </p>

        <button
          type="button"
          onClick={handleVerification}
          disabled={loading || !token}
          className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Verifying..." : "Confirm My Email"}
        </button>

        {error && (
          <p className="mt-4 text-sm text-red-400">
            {error}
          </p>
        )}

        <p className="mt-6 text-sm text-slate-400">
          Already verified?{" "}
          <Link to="/login" className="text-blue-400 hover:underline">
            Go to login
          </Link>
        </p>
      </div>
    </main>
  );
}
