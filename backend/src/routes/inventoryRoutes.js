import express from 'express';
import { getInventory } from '../controllers/inventoryController.js';
import { parseVoiceTransaction } from '../controllers/voiceController.js';

const router = express.Router();

router.get('/inventory', getInventory);
router.post('/parse-transaction', parseVoiceTransaction);

export default router;
