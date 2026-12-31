import {
  listTransactions,
  findTransactionById,
} from '../services/inventoryStore.js';
import { recordTransaction } from '../services/inventoryService.js';
import { HttpError, validateTransactionPayload } from '../utils/validators.js';

export async function getTransactions(req, res, next) {
  try {
    const type = typeof req.query.type === 'string' ? req.query.type.toUpperCase() : '';
    const limit = req.query.limit ? Number(req.query.limit) : 200;
    const transactions = await listTransactions({ type, limit });
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
}

export async function getTransaction(req, res, next) {
  try {
    const tx = await findTransactionById(req.params.id);
    if (!tx) throw new HttpError(404, 'Transaction not found.');
    res.json({ transaction: tx });
  } catch (err) {
    next(err);
  }
}

export async function addTransaction(req, res, next) {
  try {
    const payload = validateTransactionPayload(req.body);
    const result = await recordTransaction(payload);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
