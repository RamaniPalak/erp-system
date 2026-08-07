import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { checkBootstrapStatus } from "@/api/auth";
import { ApiClientError } from "@/api/client";
import type { UserRole } from "@/types";
import { TextInput, PrimaryButton, ErrorBanner } from "@/components/ui";

export function RegisterPage() {
  const { register, token, isLoading } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Only ever SALES or INVENTORY here - ADMIN/SUPER_ADMIN can never be
  // self-selected. The very first account becomes SUPER_ADMIN
  // automatically (the backend overrides whatever role is sent), and
  // every account after that has to be promoted by an existing admin via
  // the Users page, not granted through this form.
  const [role, setRole] = useState<Exclude<UserRole, "ADMIN" | "SUPER_ADMIN">>("SALES");
  const [isFirstUser, setIsFirstUser] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    checkBootstrapStatus()
      .then(({ is_first_user }) => setIsFirstUser(is_first_user))
      .catch(() => setIsFirstUser(false));
  }, []);

  if (!isLoading && token) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({ full_name: fullName, email, password, role });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Could not reach the server. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-paper)] px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="font-[var(--font-display)] text-2xl font-semibold tracking-tight">
            Ledger<span className="text-[var(--color-amber)]">Yard</span>
          </span>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
            {isFirstUser ? "Create the founding account" : "Create an account"}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6"
        >
          {error && <ErrorBanner message={error} />}

          {isFirstUser && (
            <div className="mb-4 rounded-md bg-[var(--color-amber-soft)] px-3 py-2 text-sm text-[var(--color-ink)]">
              No accounts exist yet - this signup becomes the founding{" "}
              <strong>Super Admin</strong>. Everyone who signs up after you
              starts as Sales or Inventory; you can promote them from the
              Users page once you're in.
            </div>
          )}

          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Full name</span>
            <TextInput
              required
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Cooper"
            />
          </label>

          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Email</span>
            <TextInput
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </label>

          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Password</span>
            <TextInput
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </label>

          {/* Hidden entirely for the founding user - their role is forced
              to SUPER_ADMIN server-side no matter what's sent, so showing
              a dropdown here would just be confusing. */}
          {isFirstUser === false && (
            <label className="mb-5 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                className="w-full rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm"
              >
                <option value="SALES">Sales</option>
                <option value="INVENTORY">Inventory</option>
              </select>
              <span className="mt-1 block text-xs text-[var(--color-ink-soft)]">
                An admin can grant you elevated access later if needed.
              </span>
            </label>
          )}

          <PrimaryButton type="submit" disabled={submitting} className="w-full">
            {submitting ? "Creating account…" : "Create account"}
          </PrimaryButton>

          <p className="mt-4 text-center text-sm text-[var(--color-ink-soft)]">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-[var(--color-steel)] hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
