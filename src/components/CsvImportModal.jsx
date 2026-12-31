import React, { useRef, useState } from 'react';
import { Upload, X, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  previewCsvImport,
  commitCsvImport,
  getApiErrorMessage,
} from '../services/api.js';

export default function CsvImportModal({ onClose, onImported }) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFileSelect(file) {
    if (!file) return;
    setError('');
    setResult(null);
    setPreview(null);
    setSelectedFile(file);

    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
      setError('Please select a valid .csv file.');
      return;
    }

    setBusy(true);
    try {
      const data = await previewCsvImport(file);
      setPreview(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCommit() {
    if (!selectedFile || !preview || preview.readyToImport === 0) return;
    setBusy(true);
    setError('');
    try {
      const data = await commitCsvImport(selectedFile);
      setResult(data);
      if (onImported) await onImported(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="csv-import-title" className="text-lg font-semibold text-slate-900">
              Import inventory CSV
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Ranges like &ldquo;30–50&rdquo; or &ldquo;On demand&rdquo; are preserved honestly without inventing exact counts. Duplicate names are skipped automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!result ? (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl p-8 text-center cursor-pointer transition-colors bg-slate-50/60"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
              <Upload className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <div className="text-sm font-medium text-slate-900">
                {selectedFile ? selectedFile.name : 'Drop a CSV file here, or click to browse'}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Supports Item, Unit, Stock/Quantity, Price, Category, and Notes columns
              </div>
            </div>

            {busy && !preview && (
              <div className="text-sm text-slate-600 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-700" />
                <span>Checking CSV rows and validating duplicates...</span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {preview && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/60">
                    <div className="text-xs text-slate-500">Ready to import</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
                      {preview.readyToImport}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/60">
                    <div className="text-xs text-slate-500">Duplicates skipped</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
                      {preview.duplicates?.length || 0}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/60">
                    <div className="text-xs text-slate-500">Invalid rows</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums text-red-700">
                      {preview.errorRows?.length || 0}
                    </div>
                  </div>
                </div>

                {preview.preview?.length > 0 && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                      Preview (first {Math.min(preview.preview.length, 15)} of {preview.readyToImport} products)
                    </div>
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                      {preview.preview.slice(0, 15).map((row) => (
                        <div key={row.normalizedName} className="px-3 py-2 text-xs flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">{row.name}</div>
                            <div className="text-slate-500 truncate">
                              {row.category} · {row.unitDisplay || row.unit}
                              {row.priceRange ? ` · ${row.priceRange}` : ''}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0 text-slate-700">
                            {row.hasConfirmedQuantity && row.quantity !== null
                              ? `${row.quantity} ${row.unit}`
                              : row.stockRange
                                ? `Range: ${row.stockRange}`
                                : 'Unconfirmed'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {preview.duplicates?.length > 0 && (
                  <div className="border border-amber-200 bg-amber-50/60 rounded-lg p-3">
                    <div className="text-xs font-semibold text-amber-800 mb-1">
                      Skipped duplicates ({preview.duplicates.length})
                    </div>
                    <ul className="text-xs text-amber-800 space-y-0.5 max-h-24 overflow-y-auto">
                      {preview.duplicates.map((d, i) => (
                        <li key={`${d.lineNumber}-${i}`}>
                          Row {d.lineNumber}: {d.name} — {d.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.errorRows?.length > 0 && (
                  <div className="border border-red-200 bg-red-50/60 rounded-lg p-3">
                    <div className="text-xs font-semibold text-red-800 mb-1">
                      Rows with errors ({preview.errorRows.length})
                    </div>
                    <ul className="text-xs text-red-800 space-y-0.5 max-h-28 overflow-y-auto">
                      {preview.errorRows.map((errRow, i) => (
                        <li key={`${errRow.lineNumber}-${i}`}>
                          Row {errRow.lineNumber}: {errRow.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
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
                type="button"
                disabled={busy || !preview || preview.readyToImport === 0}
                onClick={handleCommit}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                {busy && preview
                  ? 'Importing...'
                  : preview?.readyToImport
                    ? `Import ${preview.readyToImport} products`
                    : 'Import products'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-900">
                <div className="font-semibold">
                  Imported {result.importedCount} {result.importedCount === 1 ? 'product' : 'products'}
                </div>
                <div className="text-xs text-emerald-800 mt-0.5">
                  Skipped {result.duplicateCount} duplicate(s) · {result.errorCount} row error(s).
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Any item imported with a stock range (like &ldquo;30–50&rdquo;) is marked as <span className="font-medium text-slate-900">Confirm count</span> until you enter its exact starting quantity in Inventory or Products.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
