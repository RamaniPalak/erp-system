export function SkuTag({ sku }: { sku: string }) {
  return (
    <span className="sku-tag inline-block rounded px-1.5 py-0.5 text-xs">
      {sku}
    </span>
  );
}
