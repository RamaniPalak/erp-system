import { useEffect, useState } from "react";
import { usersApi } from "@/api/users";
import { ApiClientError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { User, UserRole } from "@/types";
import { ErrorBanner } from "@/components/ui";

const ALL_ROLES: UserRole[] = ["SUPER_ADMIN", "ADMIN", "SALES", "INVENTORY"];

function roleBadgeClasses(role: UserRole) {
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

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      setUsers(await usersApi.list());
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRoleChange(user: User, role: UserRole) {
    setRowError(null);
    setUpdatingId(user.id);
    try {
      const updated = await usersApi.updateRole(user.id, role);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setRowError({
        id: user.id,
        message: err instanceof ApiClientError ? err.message : "Could not update role.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  // A plain ADMIN can only move someone between SALES and INVENTORY -
  // this mirrors the backend's hierarchy check exactly, so the dropdown
  // never offers an option that would just come back as a 403.
  function optionsFor(user: User): UserRole[] {
    if (isSuperAdmin) return ALL_ROLES;
    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") return [user.role];
    return ["SALES", "INVENTORY"];
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-[var(--font-display)] text-xl font-semibold">Users</h1>
        <p className="text-sm text-[var(--color-ink-soft)]">
          {isSuperAdmin
            ? "Manage roles for every account, including admins."
            : "Reassign Sales/Inventory roles. Only a super admin can grant admin access."}
        </p>
      </div>

      {loadError && <ErrorBanner message={loadError} />}

      {loading ? (
        <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-left text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                const options = optionsFor(u);
                const locked = options.length === 1 && options[0] === u.role;
                return (
                  <tr key={u.id} className="border-b border-[var(--color-line)] last:border-0 align-top">
                    <td className="px-4 py-3 font-medium">
                      {u.full_name}
                      {isSelf && <span className="ml-1.5 text-xs text-[var(--color-ink-soft)]">(you)</span>}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-ink-soft)]">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {locked ? (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${roleBadgeClasses(u.role)}`}
                          >
                            {u.role}
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            disabled={updatingId === u.id}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                            className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-sm disabled:opacity-50"
                          >
                            {options.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        )}
                        {rowError?.id === u.id && (
                          <span className="text-xs text-[var(--color-danger)]">{rowError.message}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
