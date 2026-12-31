import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Upload, ArrowLeftRight, AlertTriangle } from 'lucide-react';
import StatCard from '../components/StatCard.jsx';
import VoiceInput from '../components/VoiceInput.jsx';
import { formatDateTime, formatRupee, getStockBadgeInfo } from '../utils/constants.js';

export default function Dashboard({
  overview,
  loading,
  onOpenAddProduct,
  onOpenCsvImport,
  onConfirmCountRequest,
  onRefreshAll,
}) {
  const summary = overview?.summary || {
    totalProducts: 0,
    confirmedProducts: 0,
    unconfirmedProducts: 0,
    totalExactUnits: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    alertCount: 0,
  };
  const products = overview?.products || [];
  const lowStockProducts = overview?.lowStockProducts || [];
  const recentTransactions = overview?.recentTransactions || [];

  return (
    <div className="space-y-6">
      {/* Quick actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenAddProduct}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add product</span>
        </button>
        <Link
          to="/transactions"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Record transaction</span>
        </Link>
        <button
          type="button"
          onClick={onOpenCsvImport}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span>Import CSV</span>
        </button>
      </div>

      {/* KPI cards from real server data */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total products"
          value={loading ? '—' : summary.totalProducts}
          helper={
            loading
              ? 'Loading...'
              : `${summary.confirmedProducts} counted · ${summary.unconfirmedProducts} uncounted`
          }
        />
        <StatCard
          label="Available inventory"
          value={loading ? '—' : summary.totalExactUnits.toLocaleString('en-IN')}
          helper="Exact units across counted items"
          tone="accent"
        />
        <StatCard
          label="Low & out-of-stock"
          value={loading ? '—' : summary.alertCount}
          helper={
            loading
              ? 'Loading...'
              : `${summary.outOfStockCount} out · ${summary.lowStockCount} low`
          }
          tone={summary.alertCount > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Needs count confirmation"
          value={loading ? '—' : summary.unconfirmedProducts}
          helper="Items awaiting exact count"
          tone={summary.unconfirmedProducts > 0 ? 'warn' : 'default'}
        />
      </div>

      {/* Prominent voice transaction entry */}
      <VoiceInput
        products={products}
        onTransactionSaved={onRefreshAll}
        onConfirmCountRequest={onConfirmCountRequest}
      />

      {/* Empty onboarding banner if no products yet */}
      {!loading && products.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">Your shop catalog is empty</h3>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Add products one by one or upload your hardware CSV file. All dashboard numbers, stock updates, and voice commands run directly from your saved inventory.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import CSV file</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add first product</span>
            </button>
          </div>
        </div>
      )}

      {/* Lower two-column overview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Low stock alerts */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">Low-stock products</h2>
            </div>
            <Link
              to="/inventory"
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              View inventory
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              {products.length === 0
                ? 'No products tracked yet.'
                : 'No counted items are currently below their configured low-stock threshold.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 6).map((item) => {
                const badge = getStockBadgeInfo(item);
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.category} · Threshold: {item.lowStockThreshold} {item.unit}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums font-semibold text-slate-900">
                        {item.quantity} {item.unit}
                      </div>
                      <div className={`text-xs ${badge.textClass}`}>{badge.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent transactions */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Recent transactions</h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              View all
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No sales or purchases recorded yet. Use the microphone above or open Transactions to log your first entry.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      {tx.productNameSnapshot}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {formatDateTime(tx.timestamp)}
                      {tx.price !== null && tx.price !== undefined
                        ? ` · ${formatRupee(tx.price)}`
                        : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums font-semibold ${
                        tx.type === 'SALE' ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {tx.type === 'SALE' ? '−' : '+'}
                      {tx.quantity} {tx.unit}
                    </div>
                    <div className="text-xs text-slate-500">
                      {tx.type === 'SALE' ? 'Sale' : 'Purchase'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
