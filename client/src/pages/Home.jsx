
import { Link } from "react-router-dom";
import {
  ArrowRight,
  FileSearch,
  Quote,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { Logo, Card } from "@/components/auth/ui";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    icon: FileSearch,
    title: "Document-based research",
    text: "Ask questions and get answers grounded in your uploaded documents.",
  },
  {
    icon: Quote,
    title: "Source references",
    text: "See which uploaded documents support your research answers.",
  },
  {
    icon: ShieldCheck,
    title: "Private workspace",
    text: "Keep your documents and research conversations in your workspace.",
  },
];

export default function Home() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <div className="min-h-screen">
      {/* HEADER */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link to="/">
          <Logo />
        </Link>

        <nav className="flex items-center gap-2 text-sm">
          {!isLoading &&
            (isAuthenticated ? (
              <Link
                to="/dashboard"
                className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground transition-all hover:shadow-glow"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
                >
                  Sign in
                </Link>

                <Link
                  to="/signup"
                  className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground transition-all hover:shadow-glow"
                >
                  Get started
                </Link>
              </>
            ))}
        </nav>
      </header>

      {/* HERO */}
      <section className="mx-auto max-w-3xl px-6 pt-16 text-center md:pt-24">
        <p className="mx-auto inline-flex animate-fade-up items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          <Sparkles className="size-3 text-accent" />
          AI research assistant
        </p>

        <h1
          className="mt-5 animate-fade-up text-4xl font-semibold tracking-tight md:text-5xl"
          style={{ animationDelay: "80ms" }}
        >
          Answers from your documents,{" "}
          <span className="text-accent">with sources.</span>
        </h1>

        <p
          className="mx-auto mt-4 max-w-xl animate-fade-up text-muted-foreground"
          style={{ animationDelay: "160ms" }}
        >
          Upload PDFs and text files, ask questions in plain language,
          and see which documents support your answers.
        </p>

        <div
          className="mt-8 flex animate-fade-up justify-center gap-3"
          style={{ animationDelay: "240ms" }}
        >
          {!isLoading &&
            (isAuthenticated ? (
              <Link
                to="/workspace"
                className="group inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:shadow-glow active:scale-[0.97]"
              >
                Open workspace
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="group inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:shadow-glow active:scale-[0.97]"
                >
                  Start researching
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/login"
                  className="rounded-lg border border-border px-5 py-2.5 text-sm transition-colors hover:bg-secondary"
                >
                  Sign in
                </Link>
              </>
            ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto grid max-w-5xl gap-4 px-6 py-20 md:grid-cols-3">
        {features.map((feature, index) => {
          const Icon = feature.icon;

          return (
            <Card
              key={feature.title}
              delay={400 + index * 100}
              className="lift"
            >
              <Icon className="size-5 text-accent" />

              <h3 className="mt-3 font-medium">{feature.title}</h3>

              <p className="mt-1 text-sm text-muted-foreground">
                {feature.text}
              </p>
            </Card>
          );
        })}
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © 2026 Nexa AI. All rights reserved.
      </footer>
    </div>
  );
}
