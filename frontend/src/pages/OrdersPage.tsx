import { useEffect, useState } from "react";
import { ordersApi } from "@/api/orders";
import { productsApi } from "@/api/products";
import { customersApi } from "@/api/customers";
import { ApiClientError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { SalesOrder, SalesOrderInput, Product, Customer, OrderStatus } from "@/types";
import { StatusBadge } from "@/components/StatusBadge";
import { Modal } from "@/components/Modal";
import { TextInput, PrimaryButton, SecondaryButton, ErrorBanner, EmptyState } from "@/components/ui";

const STATUS_OPTIONS: OrderStatus[] = ["PENDING", "APPROVED", "CANCELLED", "COMPLETED"];

interface DraftLine {
  product_id: number | "";
  quantity: number;
}

export function OrdersPage() {
  const { user } = useAuth();
  const canCreate = user?.role === "ADMIN" || user?.role === "SALES";
  // Every role can update status per the backend's role matrix.
  const canUpdateStatus = true;

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // `editingOrder` is null when creating a brand new order, or the order
  // being edited when the form is opened from an existing PENDING order's
  // "Edit items" button - this lets one modal + one submit handler serve
  // both flows instead of duplicating the line-item UI.
  const [showForm, setShowForm] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [customerId, setCustomerId] = useState<number | "">("");
  const [lines, setLines] = useState<DraftLine[]>([{ product_id: "", quantity: 1 }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [expandedId, setExpandedId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const [ordersData, productsData, customersData] = await Promise.all([
        ordersApi.list(),
        productsApi.list(),
        customersApi.list(),
      ]);
      setOrders(ordersData);
      setProducts(productsData);
      setCustomers(customersData);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function productName(id: number) {
    return products.find((p) => p.id === id)?.name ?? `#${id}`;
  }

  function customerName(id: number) {
    return customers.find((c) => c.id === id)?.name ?? `#${id}`;
  }

  function openCreate() {
    setEditingOrder(null);
    setCustomerId("");
    setLines([{ product_id: "", quantity: 1 }]);
    setFormError(null);
    setShowForm(true);
  }

  function openEditItems(order: SalesOrder) {
    setEditingOrder(order);
    setCustomerId(order.customer_id);
    setLines(order.items.map((item) => ({ product_id: item.product_id, quantity: item.quantity })));
    setFormError(null);
    setShowForm(true);
  }

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  function addLine() {
    setLines((prev) => [...prev, { product_id: "", quantity: 1 }]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const validLines = lines.filter((l) => l.product_id !== "" && l.quantity > 0);
    if (validLines.length === 0) {
      setFormError("Add at least one line item.");
      return;
    }
    const items = validLines.map((l) => ({ product_id: l.product_id as number, quantity: l.quantity }));

    setSaving(true);
    try {
      if (editingOrder) {
        await ordersApi.updateItems(editingOrder.id, items);
      } else {
        if (customerId === "") {
          setFormError("Select a customer.");
          setSaving(false);
          return;
        }
        const payload: SalesOrderInput = { customer_id: customerId, items };
        await ordersApi.create(payload);
      }
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : editingOrder
            ? "Could not update order."
            : "Could not create order."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(order: SalesOrder, status: OrderStatus) {
    try {
      await ordersApi.updateStatus(order.id, status);
      await load();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Could not update order status.");
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl font-semibold">Sales Orders</h1>
          <p className="text-sm text-[var(--color-ink-soft)]">Placed orders and fulfillment status</p>
        </div>
        {canCreate && <PrimaryButton onClick={openCreate}>New order</PrimaryButton>}
      </div>

      {loadError && <ErrorBanner message={loadError} />}

      {loading ? (
        <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          hint={canCreate ? "Create your first order to get started." : undefined}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {orders.map((order) => {
            const isOpen = expandedId === order.id;
            return (
              <div
                key={order.id}
                className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]"
              >
                <button
                  onClick={() => setExpandedId(isOpen ? null : order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-[var(--font-mono)] text-sm font-medium">#{order.id}</span>
                    <span className="text-sm text-[var(--color-ink-soft)]">
                      {customerName(order.customer_id)}
                    </span>
                    <StatusBadge status={order.status} />
                  </div>
                  <span className="font-[var(--font-mono)] text-sm font-semibold tabular-nums">
                    ${order.total_amount}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--color-line)] px-4 py-3">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">
                          <th className="py-1.5 font-medium">Product</th>
                          <th className="py-1.5 font-medium">Qty</th>
                          <th className="py-1.5 font-medium">Unit price</th>
                          <th className="py-1.5 font-medium text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-1.5">{productName(item.product_id)}</td>
                            <td className="py-1.5 font-[var(--font-mono)]">{item.quantity}</td>
                            <td className="py-1.5 font-[var(--font-mono)]">${item.unit_price}</td>
                            <td className="py-1.5 text-right font-[var(--font-mono)]">${item.subtotal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      {canUpdateStatus && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[var(--color-ink-soft)]">
                            Update status:
                          </span>
                          <select
                            value={order.status}
                            onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                            className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-1 text-sm"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Editing line items is only offered while an order
                          is still PENDING - the backend enforces this too,
                          this just avoids offering a button that would
                          immediately 409. */}
                      {canCreate && order.status === "PENDING" && (
                        <button
                          onClick={() => openEditItems(order)}
                          className="text-sm font-medium text-[var(--color-steel)] hover:underline"
                        >
                          Edit items
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <Modal
          title={editingOrder ? `Edit order #${editingOrder.id} items` : "New order"}
          onClose={() => setShowForm(false)}
        >
          <form onSubmit={handleSubmit}>
            {formError && <ErrorBanner message={formError} />}

            {editingOrder ? (
              <p className="mb-4 text-sm text-[var(--color-ink-soft)]">
                Customer: <span className="font-medium text-[var(--color-ink)]">{customerName(editingOrder.customer_id)}</span>{" "}
                (fixed - to change customer, cancel this order and create a new one)
              </p>
            ) : (
              <label className="mb-4 block text-sm">
                <span className="mb-1 block font-medium text-[var(--color-ink-soft)]">Customer</span>
                <select
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                >
                  <option value="">Select a customer…</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--color-ink-soft)]">Line items</span>
              <button
                type="button"
                onClick={addLine}
                className="text-sm font-medium text-[var(--color-steel)] hover:underline"
              >
                + Add item
              </button>
            </div>

            <div className="mb-4 flex flex-col gap-2">
              {lines.map((line, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select
                    value={line.product_id}
                    onChange={(e) =>
                      updateLine(i, { product_id: e.target.value ? Number(e.target.value) : "" })
                    }
                    className="min-w-0 flex-1 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 py-2 text-sm"
                  >
                    <option value="">Product…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (stock: {p.stock_quantity})
                      </option>
                    ))}
                  </select>
                  <TextInput
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => updateLine(i, { quantity: Number(e.target.value) })}
                    className="w-20"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(i)}
                      aria-label="Remove line item"
                      className="p-1 text-[var(--color-danger)]"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setShowForm(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving…" : editingOrder ? "Save changes" : "Place order"}
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
