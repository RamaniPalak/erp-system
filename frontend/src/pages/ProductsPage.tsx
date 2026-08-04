import { useEffect, useState } from "react";
import { productsApi } from "@/api/products";
import { ApiClientError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { Product, ProductInput } from "@/types";
import { StockGauge } from "@/components/StockGauge";
import { SkuTag } from "@/components/SkuTag";
import { Modal } from "@/components/Modal";
import { TextInput, PrimaryButton, SecondaryButton, ErrorBanner, EmptyState } from "@/components/ui";

const EMPTY_FORM: ProductInput = {
  sku: "",
  name: "",
  description: "",
  price: "",
  stock_quantity: 0,
  min_reorder_level: 5,
};

export function ProductsPage() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "INVENTORY";

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const data = showLowStockOnly ? await productsApi.lowStock() : await productsApi.list();
      setProducts(data);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLowStockOnly]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      sku: product.sku,
      name: product.name,
      description: product.description ?? "",
      price: product.price,
      stock_quantity: product.stock_quantity,
      min_reorder_level: product.min_reorder_level,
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
        await productsApi.update(editing.id, form);
      } else {
        await productsApi.create(form);
      }
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: Product) {
    if (!confirm(`Delete ${product.name}? This can't be undone.`)) return;
    try {
      await productsApi.remove(product.id);
      await load();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Could not delete product.");
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl font-semibold">Products</h1>
          <p className="text-sm text-[var(--color-ink-soft)]">Catalog and stock levels</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLowStockOnly((v) => !v)}
            className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
              showLowStockOnly
                ? "border-[var(--color-danger)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                : "border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink-soft)]"
            }`}
          >
            Low stock only
          </button>
          {canManage && <PrimaryButton onClick={openCreate}>Add product</PrimaryButton>}
        </div>
      </div>

      {loadError && <ErrorBanner message={loadError} />}

      {loading ? (
        <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>
      ) : products.length === 0 ? (
        <EmptyState
          title={showLowStockOnly ? "Nothing is low on stock" : "No products yet"}
          hint={canManage ? "Add your first product to get started." : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-left text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                {canManage && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-[var(--color-line)] last:border-0">
                  <td className="px-4 py-3">
                    <SkuTag sku={p.sku} />
                  </td>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 font-[var(--font-mono)] tabular-nums">${p.price}</td>
                  <td className="px-4 py-3">
                    <StockGauge quantity={p.stock_quantity} reorderLevel={p.min_reorder_level} />
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEdit(p)}
                        className="mr-3 text-[var(--color-steel)] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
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
        <Modal title={editing ? "Edit product" : "Add product"} onClose={() => setShowForm(false)}>
          <form onSubmit={handleSubmit}>
            {formError && <ErrorBanner message={formError} />}
            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">SKU</span>
              <TextInput
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </label>
            <label className="mb-3 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Name</span>
              <TextInput
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Price</span>
                <TextInput
                  required
                  inputMode="decimal"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="0.00"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Stock qty</span>
                <TextInput
                  required
                  type="number"
                  min={0}
                  value={form.stock_quantity}
                  onChange={(e) => setForm({ ...form, stock_quantity: Number(e.target.value) })}
                />
              </label>
            </div>
            <label className="mb-4 block text-sm">
              <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Reorder threshold</span>
              <TextInput
                type="number"
                min={0}
                value={form.min_reorder_level}
                onChange={(e) => setForm({ ...form, min_reorder_level: Number(e.target.value) })}
              />
            </label>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setShowForm(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Add product"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
