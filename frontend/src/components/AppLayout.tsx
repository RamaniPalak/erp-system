import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: DashboardIcon },
  { to: "/products", label: "Products", icon: BoxIcon },
  { to: "/customers", label: "Customers", icon: UsersNavIcon },
  { to: "/orders", label: "Orders", icon: ClipboardIcon },
];

// Shown only to ADMIN/SUPER_ADMIN - appended conditionally below rather
// than baked into NAV_ITEMS, since that list is also used for the mobile
// tab bar and both need the same gating.
const USERS_NAV_ITEM = { to: "/users", label: "Users", icon: ShieldIcon };

function DashboardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13.5" y="3.5" width="7" height="4.5" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13.5" y="10.5" width="7" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="3.5" y="13" width="7" height="7.5" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function BoxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M3 8l9-4 9 4-9 4-9-4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M3 8v8l9 4 9-4V8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 12v8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function UsersNavIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M16 4.5a3 3 0 0 1 0 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M15 14c2.8.4 5 2.9 5 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6l7-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ClipboardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8.5 11h7M8.5 15h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function roleBadgeStyle(role: string) {
  switch (role) {
    case "SUPER_ADMIN":
      return "bg-[var(--color-danger-soft)] text-[var(--color-danger)]";
    case "ADMIN":
      return "bg-[var(--color-amber-soft)] text-[var(--color-amber)]";
    case "SALES":
      return "bg-[var(--color-steel-soft)] text-[var(--color-steel)]";
    default:
      return "bg-[var(--color-success-soft)] text-[var(--color-success)]";
  }
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const canManageUsers = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const navItems = canManageUsers ? [...NAV_ITEMS, USERS_NAV_ITEM] : NAV_ITEMS;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--color-paper)]">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:border-r md:border-[var(--color-line)] md:bg-[var(--color-surface)] md:py-6 md:px-4">
        <div className="mb-8 px-2">
          <span className="font-[var(--font-display)] text-lg font-semibold tracking-tight">
            Ledger<span className="text-[var(--color-amber)]">Yard</span>
          </span>
          <p className="text-xs text-[var(--color-ink-soft)] mt-0.5">ERP Console</p>
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--color-amber-soft)] text-[var(--color-ink)]"
                    : "text-[var(--color-ink-soft)] hover:bg-[var(--color-paper)]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 md:px-8">
          <span className="font-[var(--font-display)] text-base font-semibold md:hidden">
            Ledger<span className="text-[var(--color-amber)]">Yard</span>
          </span>
          <span className="hidden md:block text-sm text-[var(--color-ink-soft)]">
            Signed in as <span className="font-medium text-[var(--color-ink)]">{user?.full_name}</span>
          </span>
          <div className="flex items-center gap-3">
            {user && (
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${roleBadgeStyle(user.role)}`}>
                {user.role}
              </span>
            )}
            <button
              onClick={logout}
              className="text-sm font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-danger)] transition-colors"
            >
              Log out
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 md:px-8 md:py-8 pb-20 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-10 flex border-t border-[var(--color-line)] bg-[var(--color-surface)]">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                isActive ? "text-[var(--color-amber)]" : "text-[var(--color-ink-soft)]"
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
