
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  MessagesSquare,
  FolderOpen,
  LogOut,
  Menu,
  X,
  UserRound,
} from "lucide-react";
import { toast } from "react-toastify";

import { Logo } from "@/components/auth/ui";
import { cn } from "@/lib/utils";
import { useAuth } from "../../context/AuthContext";

const nav = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: "/workspace",
    label: "Research",
    icon: MessagesSquare,
  },
  {
    to: "/documents",
    label: "Documents",
    icon: FolderOpen,
  },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const displayName =
    user?.username || user?.name || user?.email || "User";

  const initials = displayName
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await logout();

      toast.success("You have been signed out.");
      navigate("/login", { replace: true });
    } catch (error) {
      // AuthContext clears local authentication even if the
      // server logout request fails.
      toast.error(
        error?.response?.data?.message ||
          "Could not confirm server logout. Please try again."
      );

      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const navigation = (
    <nav
      aria-label="Main navigation"
      className="flex flex-col gap-1"
    >
      {nav.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={closeMobileMenu}
          className={({ isActive }) =>
            cn(
              "relative flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-accent text-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span className="absolute left-0 top-1/2 hidden h-6 w-0.5 -translate-y-1/2 rounded-full bg-primary md:block" />
              )}

              <Icon className="size-5 shrink-0" />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  const profile = (
    <div className="border-t border-border pt-4">
      <div className="flex min-w-0 items-center gap-3 px-2 pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
          {initials || <UserRound className="size-5" />}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {displayName}
          </p>
          {user?.email && (
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <LogOut className="size-5 shrink-0" />
        <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-sidebar p-4 md:flex">
        <Link
          to="/dashboard"
          className="mb-8 flex items-center px-2"
          aria-label="Nexa AI dashboard"
        >
          <Logo />
        </Link>

        {navigation}

        <div className="mt-auto">{profile}</div>
      </aside>

      {/* Mobile header and navigation */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
          <Link to="/dashboard" aria-label="Nexa AI dashboard">
            <Logo />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
          >
            {mobileMenuOpen ? (
              <X className="size-5" />
            ) : (
              <Menu className="size-5" />
            )}
          </button>
        </header>

        {mobileMenuOpen && (
          <div
            id="mobile-navigation"
            className="border-b border-border bg-sidebar p-4 md:hidden"
          >
            {navigation}
            <div className="mt-4">{profile}</div>
          </div>
        )}

        <main className="min-w-0 flex-1 animate-fade-up">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
