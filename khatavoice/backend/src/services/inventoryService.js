import {
  listProducts,
  listTransactions,
  executeStockTransaction,
} from './inventoryStore.js';
import { getStorageInfo } from '../config/db.js';

export function getProductStockStatus(product) {
  if (!product.hasConfirmedQuantity || product.quantity === null) {
    return 'unconfirmed';
  }
  if (product.quantity === 0) {
    return 'out';
  }
  if (
    product.lowStockThreshold !== null &&
    product.lowStockThreshold !== undefined &&
    product.quantity <= product.lowStockThreshold
  ) {
    return 'low';
  }
  return 'in-stock';
}

export async function getInventoryOverview() {
  const [products, transactions] = await Promise.all([
    listProducts(),
    listTransactions({ limit: 100 }),
  ]);

  let confirmedProducts = 0;
  let unconfirmedProducts = 0;
  let totalExactUnits = 0;
  const lowStockProducts = [];
  const outOfStockProducts = [];

  const enrichedProducts = products.map((p) => {
    const status = getProductStockStatus(p);
    if (p.hasConfirmedQuantity && p.quantity !== null) {
      confirmedProducts += 1;
      totalExactUnits += p.quantity;
    } else {
      unconfirmedProducts += 1;
    }
    const item = { ...p, stockStatus: status };
    if (status === 'low') lowStockProducts.push(item);
    if (status === 'out') outOfStockProducts.push(item);
    return item;
  });

  const salesCount = transactions.filter((t) => t.type === 'SALE').length;
  const purchasesCount = transactions.filter((t) => t.type === 'PURCHASE').length;

  return {
    storage: getStorageInfo(),
    summary: {
      totalProducts: products.length,
      confirmedProducts,
      unconfirmedProducts,
      totalExactUnits: Math.round(totalExactUnits * 100) / 100,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      alertCount: lowStockProducts.length + outOfStockProducts.length,
      salesCount,
      purchasesCount,
    },
    lowStockProducts: [...outOfStockProducts, ...lowStockProducts],
    recentTransactions: transactions.slice(0, 8),
    products: enrichedProducts,
  };
}

export async function recordTransaction(payload) {
  return executeStockTransaction(payload);
}
