/**
 * The one deliberate signature element in this app: renders a product's
 * stock like a fill gauge on a warehouse tote, relative to its reorder
 * threshold, instead of just printing a bare number.
 */
export function StockGauge({ quantity, reorderLevel }: { quantity: number; reorderLevel: number }) {
  const ceiling = Math.max(reorderLevel * 3, reorderLevel + 5, 1);
  const pct = Math.min(100, Math.round((quantity / ceiling) * 100));
  const isLow = quantity <= reorderLevel;

  return (
    <div className="flex items-center gap-2 min-w-[110px]">
      <div className="h-2 flex-1 rounded-full bg-[var(--color-line)] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isLow ? "bg-[var(--color-danger)]" : "bg-[var(--color-success)]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={`font-[var(--font-mono)] text-xs font-medium tabular-nums ${
          isLow ? "text-[var(--color-danger)]" : "text-[var(--color-ink-soft)]"
        }`}
      >
        {quantity}
      </span>
    </div>
  );
}
