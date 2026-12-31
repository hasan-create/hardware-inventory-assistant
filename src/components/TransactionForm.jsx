import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { createTransaction, getApiErrorMessage } from '../services/api.js';
import { formatRupee } from '../utils/constants.js';

function makeRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TransactionForm({
  products,
  initialProductId = '',
  initialType = 'SALE',
  onSaved,
  onConfirmCountRequest,
  compact = false,
}) {
  const [type, setType] = useState(initialType);
  const [productId, setProductId] = useState(initialProductId);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (initialProductId) setProductId(initialProductId);
  }, [initialProductId]);

  useEffect(() => {
    if (initialType === 'SALE' || initialType === 'PURCHASE') {
      setType(initialType);
    }
  }, [initialType]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  const isUnconfirmed =
    selectedProduct && (!selectedProduct.hasConfirmedQuantity || selectedProduct.quantity === null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!selectedProduct) {
      setError('Select a product to record this transaction.');
      return;
    }

    if (isUnconfirmed) {
      setError(
        `Set an exact starting count for "${selectedProduct.name}" before recording sales or purchases.`
      );
      return;
    }

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Enter a valid quantity greater than 0.');
      return;
    }

    if (type === 'SALE' && qtyNum > selectedProduct.quantity) {
      setError(
        `Not enough stock. Available: ${selectedProduct.quantity} ${selectedProduct.unit}.`
      );
      return;
    }

    let priceNum = null;
    if (price !== '') {
      priceNum = Number(price);
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        setError('Price must be 0 or higher.');
        return;
      }
    }

    setBusy(true);
    try {
      const data = await createTransaction({
        productId: selectedProduct.id,
        type,
        quantity: qtyNum,
        price: priceNum,
        note: note.trim(),
        source: 'manual',
        clientRequestId: makeRequestId(),
      });

      const updatedQty = data.product?.quantity;
      setSuccessMsg(
        `${type === 'SALE' ? 'Sold' : 'Purchased'} ${qtyNum} ${selectedProduct.unit} of ${selectedProduct.name}. New stock: ${updatedQty} ${selectedProduct.unit}.`
      );
      setQuantity('');
      setPrice('');
      setNote('');
      if (onSaved) await onSaved(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`bg-white border border-slate-200 rounded-xl ${compact ? 'p-4' : 'p-5'}`}>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">Record transaction</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Manual entry fallback for sales and stock purchases.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Transaction type">
          <button
            type="button"
            onClick={() => {
              setType('SALE');
              setError('');
            }}
            className={`py-2 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              type === 'SALE'
                ? 'bg-red-50 border-red-300 text-red-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Sale (stock out)
          </button>
          <button
            type="button"
            onClick={() => {
              setType('PURCHASE');
              setError('');
            }}
            className={`py-2 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              type === 'PURCHASE'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Purchase (stock in)
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Product</label>
          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setError('');
              setSuccessMsg('');
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="">Select a product...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} —{' '}
                {p.hasConfirmedQuantity && p.quantity !== null
                  ? `${p.quantity} ${p.unit}`
                  : 'Unconfirmed count'}
              </option>
            ))}
          </select>
        </div>

        {selectedProduct && (
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
            <span>
              {isUnconfirmed ? (
                <span>Stock count not confirmed yet</span>
              ) : (
                <span>
                  Current stock:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {selectedProduct.quantity} {selectedProduct.unit}
                  </strong>
                  {selectedProduct.sellingPrice !== null && selectedProduct.sellingPrice !== undefined && type === 'SALE'
                    ? ` · Default sell: ${formatRupee(selectedProduct.sellingPrice)}`
                    : ''}
                  {selectedProduct.purchasePrice !== null && selectedProduct.purchasePrice !== undefined && type === 'PURCHASE'
                    ? ` · Default buy: ${formatRupee(selectedProduct.purchasePrice)}`
                    : ''}
                </span>
              )}
            </span>
            {isUnconfirmed && onConfirmCountRequest && (
              <button
                type="button"
                onClick={() => onConfirmCountRequest(selectedProduct)}
                className="font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Set exact count
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Quantity {selectedProduct ? `(${selectedProduct.unit})` : ''}
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 5"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Total price ₹ (optional)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Leave blank if unknown"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Customer name, bill number, or supplier"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || products.length === 0 || isUnconfirmed}
          className={`w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
            type === 'SALE'
              ? 'bg-red-700 hover:bg-red-800'
              : 'bg-emerald-700 hover:bg-emerald-800'
          }`}
        >
          {busy
            ? 'Saving transaction...'
            : type === 'SALE'
              ? 'Confirm sale & update stock'
              : 'Confirm purchase & update stock'}
        </button>
      </form>
    </div>
  );
}
