import {
  listProducts,
  findProductById,
  findProductByNormalizedName,
  createProduct,
  updateProductById,
  deleteProductById,
} from '../services/inventoryStore.js';
import { parseHardwareCsv } from '../services/csvService.js';
import { HttpError, validateProductPayload } from '../utils/validators.js';

export async function getProducts(req, res, next) {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const products = await listProducts({ search, category });
    res.json({ products });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req, res, next) {
  try {
    const product = await findProductById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found.');
    res.json({ product });
  } catch (err) {
    next(err);
  }
}

export async function addProduct(req, res, next) {
  try {
    const payload = validateProductPayload(req.body, { isUpdate: false });
    const existing = await findProductByNormalizedName(payload.normalizedName);
    if (existing) {
      throw new HttpError(409, `A product named "${payload.name}" already exists.`);
    }
    const product = await createProduct({ ...payload, source: 'manual' });
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
}

export async function editProduct(req, res, next) {
  try {
    const patch = validateProductPayload(req.body, { isUpdate: true });
    const updated = await updateProductById(req.params.id, patch);
    if (!updated) throw new HttpError(404, 'Product not found.');
    res.json({ product: updated });
  } catch (err) {
    next(err);
  }
}

export async function removeProduct(req, res, next) {
  try {
    const deleted = await deleteProductById(req.params.id);
    if (!deleted) throw new HttpError(404, 'Product not found.');
    res.json({ message: `Deleted "${deleted.name}".`, product: deleted });
  } catch (err) {
    next(err);
  }
}

export async function importProductsCsv(req, res, next) {
  try {
    let csvText = '';
    if (req.file && req.file.buffer) {
      csvText = req.file.buffer.toString('utf8');
    } else if (typeof req.body?.csvText === 'string') {
      csvText = req.body.csvText;
    }

    if (!csvText.trim()) {
      throw new HttpError(400, 'Please upload a CSV file or provide CSV text.');
    }

    const dryRun = Boolean(req.body?.dryRun === true || req.query?.dryRun === 'true');
    const { validRows, errorRows, totalRows } = parseHardwareCsv(csvText);

    const existingProducts = await listProducts();
    const existingNames = new Set(existingProducts.map((p) => p.normalizedName));

    const toInsert = [];
    const duplicates = [];

    for (const row of validRows) {
      if (existingNames.has(row.normalizedName)) {
        duplicates.push({
          lineNumber: row.lineNumber,
          name: row.name,
          reason: `Already exists in inventory.`,
        });
      } else {
        toInsert.push(row);
      }
    }

    if (dryRun) {
      return res.json({
        dryRun: true,
        totalRows,
        readyToImport: toInsert.length,
        duplicates,
        errorRows,
        preview: toInsert.slice(0, 50),
      });
    }

    const imported = [];
    for (const row of toInsert) {
      const { lineNumber: _line, ...productFields } = row;
      const created = await createProduct(productFields);
      imported.push(created);
    }

    return res.status(201).json({
      dryRun: false,
      totalRows,
      importedCount: imported.length,
      duplicateCount: duplicates.length,
      errorCount: errorRows.length,
      imported,
      duplicates,
      errorRows,
    });
  } catch (err) {
    next(err);
  }
}
