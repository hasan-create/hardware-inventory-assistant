import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Navbar from './components/Navbar.jsx';
import ProductForm from './components/ProductForm.jsx';
import CsvImportModal from './components/CsvImportModal.jsx';
import SetCountModal from './components/SetCountModal.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Inventory from './pages/Inventory.jsx';
import Transactions from './pages/Transactions.jsx';
import {
  fetchInventoryOverview,
  fetchTransactions,
  createProduct,
  updateProduct,
  deleteProduct,
  getApiErrorMessage,
} from './services/api.js';

const PAGE_META = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Live shop inventory, low-stock alerts, and voice entry',
  },
  '/products': {
    title: 'Products',
    subtitle: 'Manage hardware catalog, units, prices, and CSV imports',
  },
  '/inventory': {
    title: 'Inventory',
    subtitle: 'Review stock health and confirm exact starting counts',
  },
  '/transactions': {
    title: 'Transactions',
    subtitle: 'Record sales and purchases by voice or manual entry',
  },
};

function AppShell() {
  const location = useLocation();
  const meta = PAGE_META[location.pathname] || PAGE_META['/'];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overview, setOverview] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [countModalProduct, setCountModalProduct] = useState(null);
  const [savingCount, setSavingCount] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const refreshAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setLoadError('');
    try {
      const [invData, txList] = await Promise.all([
        fetchInventoryOverview(),
        fetchTransactions({ limit: 300 }),
      ]);
      setOverview(invData);
      setTransactions(txList);
    } catch (err) {
      setLoadError(getApiErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const products = overview?.products || [];
  const storageInfo = overview?.storage || null;

  async function handleSaveProduct(payload) {
    setSavingProduct(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        showToast(`Updated "${payload.name}".`);
      } else {
        await createProduct(payload);
        showToast(`Added "${payload.name}".`);
      }
      await refreshAll({ silent: true });
    } catch (err) {
      throw new Error(getApiErrorMessage(err));
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct(id) {
    try {
      const res = await deleteProduct(id);
      showToast(res.message || 'Product deleted.');
      await refreshAll({ silent: true });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  }

  async function handleSaveExactCount(productId, patch) {
    setSavingCount(true);
    try {
      const updated = await updateProduct(productId, patch);
      showToast(`Set exact count for "${updated.name}" to ${updated.quantity} ${updated.unit}.`);
      await refreshAll({ silent: true });
    } catch (err) {
      throw new Error(getApiErrorMessage(err));
    } finally {
      setSavingCount(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        storageInfo={storageInfo}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          title={meta.title}
          subtitle={meta.subtitle}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {loadError && (
            <div className="mb-4 flex items-start justify-between gap-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Could not load inventory from server: {loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => refreshAll()}
                className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  overview={overview}
                  loading={loading}
                  onOpenAddProduct={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onConfirmCountRequest={(p) => setCountModalProduct(p)}
                  onRefreshAll={() => refreshAll({ silent: true })}
                />
              }
            />
            <Route
              path="/products"
              element={
                <Products
                  products={products}
                  loading={loading}
                  onOpenAddProduct={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  onOpenEditProduct={(p) => {
                    setEditingProduct(p);
                    setProductModalOpen(true);
                  }}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onDeleteProduct={handleDeleteProduct}
                  onConfirmCountRequest={(p) => setCountModalProduct(p)}
                />
              }
            />
            <Route
              path="/inventory"
              element={
                <Inventory
                  products={products}
                  loading={loading}
                  onConfirmCountRequest={(p) => setCountModalProduct(p)}
                />
              }
            />
            <Route
              path="/transactions"
              element={
                <Transactions
                  products={products}
                  transactions={transactions}
                  loading={loading}
                  onTransactionSaved={() => refreshAll({ silent: true })}
                  onConfirmCountRequest={(p) => setCountModalProduct(p)}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* Modals */}
      {productModalOpen && (
        <ProductForm
          initialProduct={editingProduct}
          busy={savingProduct}
          onSubmit={handleSaveProduct}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
        />
      )}

      {csvModalOpen && (
        <CsvImportModal
          onClose={() => setCsvModalOpen(false)}
          onImported={async (res) => {
            await refreshAll({ silent: true });
            showToast(
              `Imported ${res.importedCount} product(s). Skipped ${res.duplicateCount} duplicate(s).`
            );
          }}
        />
      )}

      {countModalProduct && (
        <SetCountModal
          product={countModalProduct}
          busy={savingCount}
          onSave={handleSaveExactCount}
          onClose={() => setCountModalProduct(null)}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-xl border text-sm shadow-sm ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          )}
          <span className="leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 ml-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
