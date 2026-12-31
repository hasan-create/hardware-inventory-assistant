import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Search } from 'lucide-react';
import { getStockBadgeInfo } from '../utils/constants.js';

const FILTER_TABS = [
  { key: 'ALL', label: 'All items' },
  { key: 'ALERTS', label: 'Low & out' },
  { key: 'UNCONFIRMED', label: 'Needs count' },
  { key: 'IN_STOCK', label: 'In stock' },
];

export default function Inventory({ products, loading, onConfirmCountRequest }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    let alerts = 0;
    let unconfirmed = 0;
    let inStock = 0;
    for (const p of products) {
      const badge = getStockBadgeInfo(p);
      if (badge.key === 'low' || badge.key === 'out') alerts += 1;
      else if (badge.key === 'unconfirmed') unconfirmed += 1;
      else inStock += 1;
    }
    return { ALL: products.length, ALERTS: alerts, UNCONFIRMED: unconfirmed, IN_STOCK: inStock };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const badge = getStockBadgeInfo(p);
      if (tab === 'ALERTS' && badge.key !== 'low' && badge.key !== 'out') return false;
      if (tab === 'UNCONFIRMED' && badge.key !== 'unconfirmed') return false;
      if (tab === 'IN_STOCK' && badge.key !== 'in-stock') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, tab, search]);

  function openQuickTransaction(productId, type) {
    navigate(`/transactions?productId=${encodeURIComponent(productId)}&type=${type}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.key
                  ? 'border-blue-700 text-blue-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}{' '}
              <span className="font-mono tabular-nums text-xs text-slate-400 ml-1">
                {counts[t.key]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter inventory..."
            aria-label="Filter inventory"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Loading stock levels...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No items match this filter.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Threshold</th>
                  <th className="py-3 px-4 text-right">Quick actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((product) => {
                  const badge = getStockBadgeInfo(product);
                  const unconfirmed = badge.key === 'unconfirmed';

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500">{product.category}</div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs ${badge.textClass}`}>{badge.label}</span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                        {unconfirmed ? (
                          <span className="text-xs font-sans text-slate-400">Uncounted</span>
                        ) : (
                          <span className="font-semibold text-slate-900">
                            {product.quantity}{' '}
                            <span className="font-sans text-xs font-normal text-slate-500">
                              {product.unit}
                            </span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                        {product.lowStockThreshold !== null && product.lowStockThreshold !== undefined
                          ? `${product.lowStockThreshold} ${product.unit}`
                          : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {unconfirmed ? (
                          <button
                            type="button"
                            onClick={() => onConfirmCountRequest(product)}
                            className="px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                          >
                            Set exact count
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onConfirmCountRequest(product)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                            >
                              Adjust
                            </button>
                            <button
                              type="button"
                              onClick={() => openQuickTransaction(product.id, 'SALE')}
                              disabled={product.quantity === 0}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>Sale</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openQuickTransaction(product.id, 'PURCHASE')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-50 cursor-pointer"
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              <span>Buy</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
