import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button, Logo } from "./ui";

export function AuthForm({ mode }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isLogin = mode === "login";

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form
        className="w-full max-w-sm animate-fade-up rounded-2xl border border-border bg-card p-8"
        onSubmit={(e) => {
          e.preventDefault();

          const formData = new FormData(e.currentTarget);
          const password = String(formData.get("password") ?? "");

          if (password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
          }

          setError("");
          setBusy(true);

          setTimeout(() => {
            navigate("/dashboard");
          }, 900);
        }}
      >
        <Link to="/">
          <Logo />
        </Link>

        <h1 className="mt-6 text-xl font-semibold">
          {isLogin ? "Welcome back" : "Create your account"}
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          {isLogin
            ? "Sign in to continue your research."
            : "Start researching your documents in minutes."}
        </p>

        <div className="mt-6 space-y-4">
          {!isLogin && <Field label="Full name" name="name" type="text" />}
          <Field label="Email" name="email" type="email" />
          <Field label="Password" name="password" type="password" />
        </div>

        {error && (
          <p role="alert" className="mt-3 animate-fade-up text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" disabled={busy} className="mt-6 w-full">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {isLogin ? "Sign in" : "Create account"}
        </Button>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {isLogin ? "No account? " : "Already have an account? "}
          <Link
            to={isLogin ? "/register" : "/login"}
            className="text-primary hover:underline"
          >
            {isLogin ? "Sign up" : "Sign in"}
          </Link>
        </p>
      </form>
    </div>
  );
}

function Field({ label, name, type }) {
  return (
    <label className="block text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        required
        name={name}
        type={type}
        className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 outline-hidden transition-all focus:border-primary focus:shadow-glow"
      />
    </label>
  );
}
