import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dashboardApi } from "@/api/dashboard";
import { ApiClientError } from "@/api/client";
import type { DashboardSummary, OrderStatus } from "@/types";
import { StatusBadge } from "@/components/StatusBadge";
import { ErrorBanner, EmptyState } from "@/components/ui";

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "amber" | "danger";
}) {
  const valueColor =
    accent === "danger"
      ? "text-[var(--color-danger)]"
      : accent === "amber"
        ? "text-[var(--color-amber)]"
        : "text-[var(--color-ink)]";

  return (
    <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-soft)]">{label}</p>
      <p className={`mt-1 font-[var(--font-mono)] text-2xl font-semibold tabular-nums ${valueColor}`}>
        {value}
      </p>
    </div>
  );
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dashboardApi
      .summary()
      .then(setSummary)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Could not load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-[var(--color-ink-soft)]">Loading…</p>;
  }

  if (error || !summary) {
    return <ErrorBanner message={error ?? "Could not load dashboard."} />;
  }

  const statusEntries = Object.entries(summary.orders_by_status) as [OrderStatus, number][];
  const maxStatusCount = Math.max(...statusEntries.map(([, count]) => count), 1);

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-[var(--font-display)] text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-[var(--color-ink-soft)]">Overview of inventory, customers, and orders</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Products" value={String(summary.total_products)} />
        <StatCard label="Customers" value={String(summary.total_customers)} />
        <StatCard label="Orders" value={String(summary.total_orders)} />
        <StatCard
          label="Low stock"
          value={String(summary.low_stock_count)}
          accent={summary.low_stock_count > 0 ? "danger" : undefined}
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--color-ink)]">Orders by status</h2>
          <div className="flex flex-col gap-2.5">
            {statusEntries.map(([status, count]) => (
              <div key={status} className="flex items-center gap-3">
                <span className="w-24 shrink-0">
                  <StatusBadge status={status} />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-line)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-steel)]"
                    style={{ width: `${(count / maxStatusCount) * 100}%` }}
                  />
                </div>
                <span className="w-6 shrink-0 text-right font-[var(--font-mono)] text-sm tabular-nums">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
          <h2 className="mb-1 text-sm font-semibold text-[var(--color-ink)]">Completed revenue</h2>
          <p className="mb-3 text-xs text-[var(--color-ink-soft)]">
            Sum of total_amount across COMPLETED orders
          </p>
          <p className="font-[var(--font-mono)] text-3xl font-semibold text-[var(--color-success)]">
            ${summary.completed_revenue}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--color-ink)]">Recent orders</h2>
          <Link to="/orders" className="text-sm font-medium text-[var(--color-steel)] hover:underline">
            View all
          </Link>
        </div>
        {summary.recent_orders.length === 0 ? (
          <EmptyState title="No orders yet" />
        ) : (
          <div className="flex flex-col divide-y divide-[var(--color-line)]">
            {summary.recent_orders.map((order) => (
              <div key={order.id} className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-3">
                  <span className="font-[var(--font-mono)] text-sm font-medium">#{order.id}</span>
                  <StatusBadge status={order.status} />
                </div>
                <span className="font-[var(--font-mono)] text-sm font-semibold tabular-nums">
                  ${order.total_amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
