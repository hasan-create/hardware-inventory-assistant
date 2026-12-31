import { getInventoryOverview } from '../services/inventoryService.js';

export async function getInventory(req, res, next) {
  try {
    const overview = await getInventoryOverview();
    res.json(overview);
  } catch (err) {
    next(err);
  }
}
