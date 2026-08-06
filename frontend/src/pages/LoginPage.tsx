import { useState, type FormEvent } from "react";
import { useNavigate, useLocation, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { ApiClientError } from "@/api/client";
import { TextInput, PrimaryButton, ErrorBanner } from "@/components/ui";

export function LoginPage() {
  const { login, token, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && token) {
    const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          setError("Incorrect email or password.");
        } else {
          // e.g. a 500, or a validation error - the real backend message
          // is more useful here than a generic guess.
          setError(err.message);
        }
      } else {
        // fetch() itself threw (before a response even came back) - this
        // is what a CORS block, a wrong VITE_API_URL, or the backend
        // being down/asleep look like. Distinguishing this from "wrong
        // password" is the whole point of this branch.
        setError(
          "Could not reach the server. Check your connection, or the backend may be temporarily unavailable."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-paper)] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="font-[var(--font-display)] text-2xl font-semibold tracking-tight">
            Ledger<span className="text-[var(--color-amber)]">Yard</span>
          </span>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Sign in to the ERP console</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6"
        >
          {error && <ErrorBanner message={error} />}

          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Email</span>
            <TextInput
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </label>

          <label className="mb-5 block text-sm">
            <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Password</span>
            <TextInput
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>

          <PrimaryButton type="submit" disabled={submitting} className="w-full">
            {submitting ? "Signing in…" : "Sign in"}
          </PrimaryButton>

          <p className="mt-4 text-center text-sm text-[var(--color-ink-soft)]">
            Don't have an account?{" "}
            <Link to="/register" className="font-medium text-[var(--color-steel)] hover:underline">
              Create one
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
