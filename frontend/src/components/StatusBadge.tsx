import type { OrderStatus } from "@/types";

const STYLES: Record<OrderStatus, string> = {
  PENDING: "bg-[var(--color-pending-soft)] text-[var(--color-pending)]",
  APPROVED: "bg-[var(--color-steel-soft)] text-[var(--color-steel)]",
  COMPLETED: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  CANCELLED: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status]}`}>
      {status}
    </span>
  );
}
