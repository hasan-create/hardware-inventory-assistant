import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import Product from '../models/Product.js';
import Transaction from '../models/Transaction.js';
import { getStorageInfo } from '../config/db.js';
import { HttpError, isValidId } from '../utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

function ensureLocalStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial = { products: [], transactions: [] };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return { products: [], transactions: [] };
  }
}

function writeLocalStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function serializeProduct(doc) {
  if (!doc) return null;
  if (typeof doc.toJSON === 'function') return doc.toJSON();
  return { ...doc, id: String(doc.id || doc._id) };
}

function serializeTransaction(doc) {
  if (!doc) return null;
  if (typeof doc.toJSON === 'function') return doc.toJSON();
  return { ...doc, id: String(doc.id || doc._id) };
}

export async function listProducts({ search = '', category = '' } = {}) {
  const { connectedToMongo } = getStorageInfo();

  if (connectedToMongo) {
    const filter = {};
    if (category && category !== 'ALL') {
      filter.category = String(category);
    }
    if (search) {
      const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
        { aliases: { $regex: escaped, $options: 'i' } },
      ];
    }
    const docs = await Product.find(filter).sort({ name: 1 });
    return docs.map(serializeProduct);
  }

  const store = ensureLocalStore();
  const q = String(search || '').trim().toLowerCase();
  return store.products
    .filter((p) => {
      if (category && category !== 'ALL' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function findProductById(id) {
  const { connectedToMongo } = getStorageInfo();
  if (!isValidId(id, connectedToMongo)) {
    throw new HttpError(400, 'Invalid product ID format.');
  }

  if (connectedToMongo) {
    const doc = await Product.findById(id);
    return serializeProduct(doc);
  }

  const store = ensureLocalStore();
  return store.products.find((p) => p.id === id) || null;
}

export async function findProductByNormalizedName(normalizedName) {
  const { connectedToMongo } = getStorageInfo();
  if (connectedToMongo) {
    const doc = await Product.findOne({ normalizedName });
    return serializeProduct(doc);
  }
  const store = ensureLocalStore();
  return store.products.find((p) => p.normalizedName === normalizedName) || null;
}

export async function createProduct(payload) {
  const { connectedToMongo } = getStorageInfo();

  if (connectedToMongo) {
    const doc = await Product.create(payload);
    return serializeProduct(doc);
  }

  const store = ensureLocalStore();
  if (store.products.some((p) => p.normalizedName === payload.normalizedName)) {
    throw new HttpError(409, `Product "${payload.name}" already exists.`);
  }
  const now = new Date().toISOString();
  const item = {
    id: `prod_${crypto.randomUUID().slice(0, 12)}`,
    ...payload,
    createdAt: now,
    updatedAt: now,
  };
  store.products.push(item);
  writeLocalStore(store);
  return item;
}

export async function updateProductById(id, patch) {
  const { connectedToMongo } = getStorageInfo();
  if (!isValidId(id, connectedToMongo)) {
    throw new HttpError(400, 'Invalid product ID format.');
  }

  if (connectedToMongo) {
    const doc = await Product.findByIdAndUpdate(
      id,
      { $set: patch },
      { new: true, runValidators: true }
    );
    return serializeProduct(doc);
  }

  const store = ensureLocalStore();
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  if (
    patch.normalizedName &&
    store.products.some((p, i) => i !== idx && p.normalizedName === patch.normalizedName)
  ) {
    throw new HttpError(409, `Another product named "${patch.name}" already exists.`);
  }

  store.products[idx] = {
    ...store.products[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  writeLocalStore(store);
  return store.products[idx];
}

export async function deleteProductById(id) {
  const { connectedToMongo } = getStorageInfo();
  if (!isValidId(id, connectedToMongo)) {
    throw new HttpError(400, 'Invalid product ID format.');
  }

  if (connectedToMongo) {
    const doc = await Product.findByIdAndDelete(id);
    return serializeProduct(doc);
  }

  const store = ensureLocalStore();
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = store.products.splice(idx, 1);
  writeLocalStore(store);
  return removed;
}

export async function listTransactions({ type = '', limit = 200 } = {}) {
  const { connectedToMongo } = getStorageInfo();
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 500);

  if (connectedToMongo) {
    const filter = {};
    if (type === 'SALE' || type === 'PURCHASE') {
      filter.type = type;
    }
    const docs = await Transaction.find(filter)
      .sort({ timestamp: -1 })
      .limit(safeLimit);
    return docs.map(serializeTransaction);
  }

  const store = ensureLocalStore();
  return store.transactions
    .filter((tx) => {
      if (type === 'SALE' || type === 'PURCHASE') return tx.type === type;
      return true;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, safeLimit);
}

export async function findTransactionById(id) {
  const { connectedToMongo } = getStorageInfo();
  if (!isValidId(id, connectedToMongo)) {
    throw new HttpError(400, 'Invalid transaction ID format.');
  }

  if (connectedToMongo) {
    const doc = await Transaction.findById(id);
    return serializeTransaction(doc);
  }

  const store = ensureLocalStore();
  return store.transactions.find((tx) => tx.id === id) || null;
}

/**
 * Executes a stock-changing transaction atomically.
 * - On MongoDB replica sets / Atlas: uses a real multi-document session transaction.
 * - On standalone MongoDB: uses atomic conditional findOneAndUpdate ($gte check) + rollback if tx insert fails.
 * - On local JSON store: performs a single synchronous read-validate-rename write.
 */
export async function executeStockTransaction({
  productId,
  type,
  quantity,
  price,
  source,
  rawInput,
  note,
  clientRequestId,
}) {
  const { connectedToMongo, supportsTransactions } = getStorageInfo();
  if (!isValidId(productId, connectedToMongo)) {
    throw new HttpError(400, 'Invalid product ID format.');
  }

  const delta = type === 'PURCHASE' ? quantity : -quantity;

  if (connectedToMongo) {
    if (clientRequestId) {
      const dup = await Transaction.findOne({ clientRequestId });
      if (dup) {
        throw new HttpError(409, 'This transaction was already submitted.');
      }
    }

    if (supportsTransactions) {
      const session = await mongoose.startSession();
      try {
        let createdTx = null;
        let updatedProduct = null;
        await session.withTransaction(async () => {
          const existing = await Product.findById(productId).session(session);
          if (!existing) throw new HttpError(404, 'Product not found.');
          if (!existing.hasConfirmedQuantity || existing.quantity === null) {
            throw new HttpError(
              400,
              `Confirm an exact starting quantity for "${existing.name}" before recording stock transactions${existing.stockRange ? ` (saved range: ${existing.stockRange})` : ''}.`
            );
          }

          const nextQty = Math.round((existing.quantity + delta) * 100) / 100;
          if (nextQty < 0) {
            throw new HttpError(
              400,
              `Insufficient stock for "${existing.name}". Available: ${existing.quantity} ${existing.unit}, requested: ${quantity} ${existing.unit}.`
            );
          }

          const previousQty = existing.quantity;
          existing.quantity = nextQty;
          await existing.save({ session });
          updatedProduct = serializeProduct(existing);

          const [txDoc] = await Transaction.create(
            [
              {
                productId: existing._id,
                productNameSnapshot: existing.name,
                categorySnapshot: existing.category,
                type,
                quantity,
                unit: existing.unit,
                price,
                previousQuantity: previousQty,
                newQuantity: nextQty,
                source,
                rawInput,
                note,
                clientRequestId: clientRequestId || undefined,
                timestamp: new Date(),
              },
            ],
            { session }
          );
          createdTx = serializeTransaction(txDoc);
        });
        return { product: updatedProduct, transaction: createdTx };
      } finally {
        await session.endSession();
      }
    }

    // Atomic fallback for standalone MongoDB without replica set
    const filter =
      type === 'SALE'
        ? {
            _id: productId,
            hasConfirmedQuantity: true,
            quantity: { $gte: quantity },
          }
        : {
            _id: productId,
            hasConfirmedQuantity: true,
          };

    const existingCheck = await Product.findById(productId);
    if (!existingCheck) throw new HttpError(404, 'Product not found.');
    if (!existingCheck.hasConfirmedQuantity || existingCheck.quantity === null) {
      throw new HttpError(
        400,
        `Confirm an exact starting quantity for "${existingCheck.name}" before recording stock transactions${existingCheck.stockRange ? ` (saved range: ${existingCheck.stockRange})` : ''}.`
      );
    }

    const updated = await Product.findOneAndUpdate(
      filter,
      { $inc: { quantity: delta } },
      { new: true }
    );
    if (!updated) {
      throw new HttpError(
        400,
        `Insufficient stock for "${existingCheck.name}". Available: ${existingCheck.quantity} ${existingCheck.unit}, requested: ${quantity} ${existingCheck.unit}.`
      );
    }

    const previousQty = Math.round((updated.quantity - delta) * 100) / 100;
    const newQty = Math.round(updated.quantity * 100) / 100;

    try {
      const txDoc = await Transaction.create({
        productId: updated._id,
        productNameSnapshot: updated.name,
        categorySnapshot: updated.category,
        type,
        quantity,
        unit: updated.unit,
        price,
        previousQuantity: previousQty,
        newQuantity: newQty,
        source,
        rawInput,
        note,
        clientRequestId: clientRequestId || undefined,
        timestamp: new Date(),
      });
      return {
        product: serializeProduct(updated),
        transaction: serializeTransaction(txDoc),
      };
    } catch (err) {
      // Compensating rollback to keep inventory consistent
      await Product.findByIdAndUpdate(productId, { $inc: { quantity: -delta } });
      throw err;
    }
  }

  // Local server JSON store fallback (when MONGODB_URI is not yet configured)
  const store = ensureLocalStore();
  if (
    clientRequestId &&
    store.transactions.some((t) => t.clientRequestId && t.clientRequestId === clientRequestId)
  ) {
    throw new HttpError(409, 'This transaction was already submitted.');
  }

  const idx = store.products.findIndex((p) => p.id === productId);
  if (idx === -1) throw new HttpError(404, 'Product not found.');

  const product = store.products[idx];
  if (!product.hasConfirmedQuantity || product.quantity === null) {
    throw new HttpError(
      400,
      `Confirm an exact starting quantity for "${product.name}" before recording stock transactions${product.stockRange ? ` (saved range: ${product.stockRange})` : ''}.`
    );
  }

  const nextQty = Math.round((product.quantity + delta) * 100) / 100;
  if (nextQty < 0) {
    throw new HttpError(
      400,
      `Insufficient stock for "${product.name}". Available: ${product.quantity} ${product.unit}, requested: ${quantity} ${product.unit}.`
    );
  }

  const previousQty = product.quantity;
  const now = new Date().toISOString();
  store.products[idx] = {
    ...product,
    quantity: nextQty,
    updatedAt: now,
  };

  const tx = {
    id: `tx_${crypto.randomUUID().slice(0, 12)}`,
    productId: product.id,
    productNameSnapshot: product.name,
    categorySnapshot: product.category,
    type,
    quantity,
    unit: product.unit,
    price,
    previousQuantity: previousQty,
    newQuantity: nextQty,
    source,
    rawInput,
    note,
    clientRequestId: clientRequestId || null,
    timestamp: now,
  };

  store.transactions.push(tx);
  writeLocalStore(store);

  return { product: store.products[idx], transaction: tx };
}
