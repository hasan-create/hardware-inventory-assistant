import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import VoiceInput from '../components/VoiceInput.jsx';
import TransactionForm from '../components/TransactionForm.jsx';
import { formatDateTime, formatRupee } from '../utils/constants.js';

const TYPE_FILTERS = [
  { key: 'ALL', label: 'All transactions' },
  { key: 'SALE', label: 'Sales' },
  { key: 'PURCHASE', label: 'Purchases' },
];

const SOURCE_LABELS = {
  manual: 'Manual',
  'voice-local': 'Voice (Rules)',
  'voice-ai': 'Voice (AI)',
};

export default function Transactions({
  products,
  transactions,
  loading,
  onTransactionSaved,
  onConfirmCountRequest,
}) {
  const [searchParams] = useSearchParams();
  const [typeFilter, setTypeFilter] = useState('ALL');

  const initialProductId = searchParams.get('productId') || '';
  const initialType = searchParams.get('type') === 'PURCHASE' ? 'PURCHASE' : 'SALE';

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return transactions;
    return transactions.filter((tx) => tx.type === typeFilter);
  }, [transactions, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <VoiceInput
            products={products}
            onTransactionSaved={onTransactionSaved}
            onConfirmCountRequest={onConfirmCountRequest}
          />
        </div>
        <div className="xl:col-span-5">
          <TransactionForm
            products={products}
            initialProductId={initialProductId}
            initialType={initialType}
            onSaved={onTransactionSaved}
            onConfirmCountRequest={onConfirmCountRequest}
          />
        </div>
      </div>

      {/* Transaction History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 pt-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 pb-2 sm:pb-3">
            Transaction history
          </h2>

          <div className="flex items-center gap-1 overflow-x-auto">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setTypeFilter(f.key)}
                className={`px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === f.key
                    ? 'border-blue-700 text-blue-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading transactions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No transactions recorded for this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4 text-right">Stock change</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4">Entry</th>
                  <th className="py-3 px-4">Date &amp; time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{tx.productNameSnapshot}</div>
                      {tx.note && (
                        <div className="text-xs text-slate-500 mt-0.5">{tx.note}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          tx.type === 'SALE' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {tx.type === 'SALE' ? 'Sale' : 'Purchase'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums font-medium text-slate-900">
                      {tx.type === 'SALE' ? '−' : '+'}
                      {tx.quantity}{' '}
                      <span className="font-sans text-xs font-normal text-slate-500">
                        {tx.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                      {tx.previousQuantity} → {tx.newQuantity}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                      {formatRupee(tx.price)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {SOURCE_LABELS[tx.source] || 'Manual'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(tx.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
