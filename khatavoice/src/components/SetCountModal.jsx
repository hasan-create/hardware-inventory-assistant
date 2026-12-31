import React, { useState } from 'react';
import { X } from 'lucide-react';

export default function SetCountModal({ product, onSave, onClose, busy = false }) {
  const [quantity, setQuantity] = useState(
    product?.hasConfirmedQuantity && product.quantity !== null ? String(product.quantity) : ''
  );
  const [threshold, setThreshold] = useState(
    product?.lowStockThreshold !== null && product?.lowStockThreshold !== undefined
      ? String(product.lowStockThreshold)
      : ''
  );
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const qtyNum = Number(quantity);
    if (quantity === '' || !Number.isFinite(qtyNum) || qtyNum < 0) {
      setError('Enter a valid non-negative starting count.');
      return;
    }

    let thresholdVal = null;
    if (threshold !== '') {
      const tNum = Number(threshold);
      if (!Number.isFinite(tNum) || tNum < 0) {
        setError('Low-stock threshold must be 0 or higher.');
        return;
      }
      thresholdVal = tNum;
    }

    try {
      await onSave(product.id, {
        quantity: qtyNum,
        lowStockThreshold: thresholdVal,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not update count.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="set-count-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 id="set-count-title" className="text-base font-semibold text-slate-900">
              Set exact count
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {product.name} ({product.unit})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current exact quantity ({product.unit})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Count items on shelf"
              autoFocus
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Low-stock alert threshold (optional)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="Alert when stock drops to or below..."
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving...' : 'Save exact count'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
