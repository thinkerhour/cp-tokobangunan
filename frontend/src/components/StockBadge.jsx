export default function StockBadge({ stock, minStock }) {
  const s = Number(stock || 0);
  const m = Number(minStock || 0);

  if (s <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
        Habis Total
      </span>
    );
  }
  if (s <= m) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Menipis
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
      <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
      Tersedia
    </span>
  );
}
