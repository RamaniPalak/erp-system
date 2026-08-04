import { useEffect, useState } from "react";
import { customersApi } from "@/api/customers";
import { ApiClientError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { Customer, CustomerInput } from "@/types";
import { Modal } from "@/components/Modal";
import { TextInput, PrimaryButton, SecondaryButton, ErrorBanner, EmptyState } from "@/components/ui";

const EMPTY_FORM: CustomerInput = { name: "", email: "", phone: "", address: "" };

export function CustomersPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Customer | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CustomerInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      setCustomers(await customersApi.list());
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Could not load customers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(customer: Customer) {
    setEditing(customer);
    setForm({
      name: customer.name,
      email: customer.email,
      phone: customer.phone ?? "",
      address: customer.address ?? "",
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await customersApi.update(editing.id, form);
      } else {
        await customersApi.create(form);
      }
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Could not save customer.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer: Customer) {
    if (!confirm(`Delete ${customer.name}? This can't be undone.`)) return;
    try {
      await customersApi.remove(customer.id);
      await load();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Could not delete customer.");
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl font-semibold">Customers</h1>
          <p className="text-sm text-[var(--color-ink-soft)]">Buyer accounts and contact details</p>
        </div>
        {canManage && <PrimaryButton onClick={openCreate}>Add customer</PrimaryButton>}
      </div>

      {loadError && <ErrorBanner message={loadError} />}

      {loading ? (
        <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>
      ) : customers.length === 0 ? (
        <EmptyState
          title="No customers yet"
          hint={canManage ? "Add your first customer to get started." : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-left text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                {canManage && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-[var(--color-line)] last:border-0">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-[var(--color-ink-soft)]">{c.email}</td>
                  <td className="px-4 py-3 font-[var(--font-mono)]">{c.phone ?? "—"}</td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEdit(c)}
                        className="mr-3 text-[var(--color-steel)] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        className="text-[var(--color-danger)] hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title={editing ? "Edit customer" : "Add customer"} onClose={() => setShowForm(false)}>
          <form onSubmit={handleSubmit}>
            {formError && <ErrorBanner message={formError} />}
            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Name</span>
              <TextInput
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Email</span>
              <TextInput
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Phone</span>
              <TextInput
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label className="mb-4 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Address</span>
              <TextInput
                value={form.address ?? ""}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </label>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setShowForm(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Add customer"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
