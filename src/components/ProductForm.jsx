import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, UNITS } from '../utils/constants.js';

export default function ProductForm({ initialProduct, onSubmit, onClose, busy = false }) {
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name || '');
  const [category, setCategory] = useState(initialProduct?.category || CATEGORIES[0]);
  const [quantity, setQuantity] = useState(
    initialProduct?.hasConfirmedQuantity && initialProduct.quantity !== null
      ? String(initialProduct.quantity)
      : ''
  );
  const [unit, setUnit] = useState(initialProduct?.unit || 'Pieces');
  const [purchasePrice, setPurchasePrice] = useState(
    initialProduct?.purchasePrice !== null && initialProduct?.purchasePrice !== undefined
      ? String(initialProduct.purchasePrice)
      : ''
  );
  const [sellingPrice, setSellingPrice] = useState(
    initialProduct?.sellingPrice !== null && initialProduct?.sellingPrice !== undefined
      ? String(initialProduct.sellingPrice)
      : ''
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    initialProduct?.lowStockThreshold !== null && initialProduct?.lowStockThreshold !== undefined
      ? String(initialProduct.lowStockThreshold)
      : ''
  );
  const [notes, setNotes] = useState(initialProduct?.notes || '');
  const [formError, setFormError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) {
      setFormError('Product name is required.');
      return;
    }

    if (quantity !== '') {
      const q = Number(quantity);
      if (!Number.isFinite(q) || q < 0) {
        setFormError('Quantity must be 0 or higher.');
        return;
      }
    }

    if (lowStockThreshold !== '') {
      const t = Number(lowStockThreshold);
      if (!Number.isFinite(t) || t < 0) {
        setFormError('Low-stock threshold must be 0 or higher.');
        return;
      }
    }

    if (purchasePrice !== '' && (!Number.isFinite(Number(purchasePrice)) || Number(purchasePrice) < 0)) {
      setFormError('Purchase price must be 0 or higher.');
      return;
    }

    if (sellingPrice !== '' && (!Number.isFinite(Number(sellingPrice)) || Number(sellingPrice) < 0)) {
      setFormError('Selling price must be 0 or higher.');
      return;
    }

    try {
      await onSubmit({
        name: name.trim(),
        category,
        unit,
        quantity: quantity === '' ? null : Number(quantity),
        purchasePrice: purchasePrice === '' ? null : Number(purchasePrice),
        sellingPrice: sellingPrice === '' ? null : Number(sellingPrice),
        lowStockThreshold: lowStockThreshold === '' ? null : Number(lowStockThreshold),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Unable to save product.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="product-form-title" className="text-lg font-semibold text-slate-900">
              {isEditing ? 'Edit product' : 'Add product'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Product name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Handle, Tower Bolt, Screws"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Measurement unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Exact quantity (optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Leave blank if uncounted"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low-stock threshold (optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purchase price ₹ (optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="e.g. 90"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Selling price ₹ (optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="e.g. 120"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Shelf location, size, or supplier"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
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
              {busy ? 'Saving...' : isEditing ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
