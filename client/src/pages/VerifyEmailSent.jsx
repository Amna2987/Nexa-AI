import { Link } from "react-router-dom";

export default function VerifyEmailSent() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <div className="mb-4 text-4xl">📩</div>

        <h1 className="mb-4 text-2xl font-bold">
          Verify Your Email
        </h1>

        <p className="text-slate-300">
          Your Google account has been registered with Nexa AI.
          We've sent a verification link to your email address.
        </p>

        <p className="mt-4 text-sm text-slate-400">
          Please check your inbox and click the verification
          link to activate your account.
        </p>

        <p className="mt-3 text-sm text-slate-400">
          The verification link expires in 15 minutes.
        </p>
      </div>
    </main>
  );
}