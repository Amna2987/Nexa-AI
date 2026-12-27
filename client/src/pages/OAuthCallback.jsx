
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function OAuthCallback() {
  const { user, isLoading, setNotice } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;

    if (user) {
      setNotice({
        type: "success",
        message: "Welcome to Nexa AI! You are signed in.",
      });

      navigate("/dashboard", { replace: true });
    } else {
      setNotice({
        type: "error",
        message: "Google sign-in could not be completed. Please try again.",
      });

      navigate("/login", { replace: true });
    }
  }, [isLoading, user, navigate, setNotice]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500" />

        <h1 className="text-xl font-semibold">
          Completing your sign-in
        </h1>

        <p className="mt-2 text-slate-400">
          Please wait while we securely sign you in.
        </p>
      </div>
    </main>
  );
}
