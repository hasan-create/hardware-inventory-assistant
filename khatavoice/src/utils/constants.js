export const UNITS = [
  'Pieces',
  'Pairs',
  'Boxes',
  'Kilograms',
  'Rolls',
  'Sheets',
  'Packets',
  'Sets',
];

export const CATEGORIES = [
  'Door & Lock Hardware',
  'Drawer & Cabinet Fittings',
  'Fasteners & Brackets',
  'Adhesives & Abrasives',
  'Furniture & Panel Fittings',
  'Cutting & Sheets',
  'Other',
];

export function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export function formatRupee(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (!Number.isFinite(num)) return '—';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function getStockBadgeInfo(product) {
  if (!product.hasConfirmedQuantity || product.quantity === null || product.quantity === undefined) {
    return { key: 'unconfirmed', label: 'Confirm count', textClass: 'text-amber-700 font-medium' };
  }
  if (product.quantity === 0) {
    return { key: 'out', label: 'Out of stock', textClass: 'text-red-700 font-semibold' };
  }
  if (
    product.lowStockThreshold !== null &&
    product.lowStockThreshold !== undefined &&
    product.quantity <= product.lowStockThreshold
  ) {
    return { key: 'low', label: 'Low stock', textClass: 'text-amber-700 font-semibold' };
  }
  return { key: 'in-stock', label: 'In stock', textClass: 'text-emerald-700' };
}
