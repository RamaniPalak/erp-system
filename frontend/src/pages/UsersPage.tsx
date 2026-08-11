import { useEffect, useState } from "react";
import { usersApi } from "@/api/users";
import { ApiClientError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { User, UserRole } from "@/types";
import { Modal } from "@/components/Modal";
import { TextInput, PrimaryButton, SecondaryButton, ErrorBanner } from "@/components/ui";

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

const EMPTY_CREATE_FORM = { full_name: "", email: "", password: "", role: "SALES" as UserRole };

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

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

  function userLabel(id: number | null) {
    if (id === null) return "Self-registered";
    const creator = users.find((u) => u.id === id);
    return creator ? creator.full_name : `User #${id}`;
  }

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

  function openCreateForm() {
    setCreateForm(EMPTY_CREATE_FORM);
    setCreateError(null);
    setShowCreateForm(true);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const created = await usersApi.create(createForm);
      setUsers((prev) => [...prev, created]);
      setShowCreateForm(false);
    } catch (err) {
      setCreateError(err instanceof ApiClientError ? err.message : "Could not create user.");
    } finally {
      setCreating(false);
    }
  }

  // A plain ADMIN can only move someone between SALES and INVENTORY, and
  // can only create SALES/INVENTORY accounts - this mirrors the backend's
  // hierarchy check exactly, so nothing offered here would just 403.
  function roleOptionsFor(user: User): UserRole[] {
    if (isSuperAdmin) return ALL_ROLES;
    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") return [user.role];
    return ["SALES", "INVENTORY"];
  }
  const createRoleOptions: UserRole[] = isSuperAdmin ? ALL_ROLES : ["SALES", "INVENTORY"];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl font-semibold">Users</h1>
          <p className="text-sm text-[var(--color-ink-soft)]">
            {isSuperAdmin
              ? "Create accounts and manage roles for everyone, including admins."
              : "Create Sales/Inventory accounts and reassign their roles. Only a super admin can grant admin access."}
          </p>
        </div>
        <PrimaryButton onClick={openCreateForm}>Add user</PrimaryButton>
      </div>

      {loadError && <ErrorBanner message={loadError} />}

      {loading ? (
        <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-left text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Created by</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                const options = roleOptionsFor(u);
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
                    <td className="px-4 py-3 text-[var(--color-ink-soft)]">{userLabel(u.created_by_id)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreateForm && (
        <Modal title="Add user" onClose={() => setShowCreateForm(false)}>
          <form onSubmit={handleCreateSubmit}>
            {createError && <ErrorBanner message={createError} />}

            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Full name</span>
              <TextInput
                required
                autoFocus
                value={createForm.full_name}
                onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
              />
            </label>

            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Email</span>
              <TextInput
                required
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              />
            </label>

            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Password</span>
              <TextInput
                required
                type="password"
                minLength={8}
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                placeholder="At least 8 characters"
              />
            </label>

            <label className="mb-5 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Role</span>
              <select
                value={createForm.role}
                onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })}
                className="w-full rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm"
              >
                {createRoleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setShowCreateForm(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={creating}>
                {creating ? "Creating…" : "Create user"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
