import express from 'express';
import {
  getTransactions,
  getTransaction,
  addTransaction,
} from '../controllers/transactionController.js';

const router = express.Router();

router.get('/', getTransactions);
router.get('/:id', getTransaction);
router.post('/', addTransaction);

export default router;
