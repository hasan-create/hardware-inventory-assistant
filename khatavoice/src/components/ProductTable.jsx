import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { formatRupee, getStockBadgeInfo } from '../utils/constants.js';

export default function ProductTable({
  products,
  onEdit,
  onDeleteRequest,
  onConfirmQtyRequest,
}) {
  if (products.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
        <p className="text-sm font-medium text-slate-900">No products found</p>
        <p className="text-xs text-slate-500 mt-1">
          Add a product manually or import your hardware CSV file to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Product</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4 text-right">Quantity</th>
              <th className="py-3 px-4 text-right">Threshold</th>
              <th className="py-3 px-4">Price</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {products.map((product) => {
              const badge = getStockBadgeInfo(product);
              const priceSummary =
                product.sellingPrice !== null && product.sellingPrice !== undefined
                  ? formatRupee(product.sellingPrice)
                  : '—';

              return (
                <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 align-top">
                    <div className="font-medium text-slate-900">{product.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono">{product.unitDisplay || product.unit}</span>
                      {product.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.notes}</span>
                        </>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                    {product.category}
                  </td>

                  <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                    {product.hasConfirmedQuantity && product.quantity !== null ? (
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {product.quantity}{' '}
                        <span className="font-sans text-xs font-normal text-slate-500">
                          {product.unit}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onConfirmQtyRequest?.(product)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2 cursor-pointer"
                      >
                        Set exact count
                      </button>
                    )}
                  </td>

                  <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                    {product.lowStockThreshold !== null && product.lowStockThreshold !== undefined
                      ? `${product.lowStockThreshold} ${product.unit}`
                      : '—'}
                  </td>

                  <td className="py-3 px-4 align-top text-xs text-slate-600 max-w-[200px]">
                    <div>{priceSummary}</div>
                    {product.purchasePrice !== null && product.purchasePrice !== undefined && (
                      <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                        Buy: {formatRupee(product.purchasePrice)}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <span className={`text-xs ${badge.textClass}`}>{badge.label}</span>
                  </td>

                  <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        aria-label={`Edit ${product.name}`}
                        title="Edit product"
                        className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRequest(product)}
                        aria-label={`Delete ${product.name}`}
                        title="Delete product"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
