import mongoose from 'mongoose';

export const ALLOWED_UNITS = [
  'Pieces',
  'Pairs',
  'Boxes',
  'Kilograms',
  'Rolls',
  'Sheets',
  'Packets',
  'Sets',
];

export const ALLOWED_CATEGORIES = [
  'Door & Lock Hardware',
  'Drawer & Cabinet Fittings',
  'Fasteners & Brackets',
  'Adhesives & Abrasives',
  'Furniture & Panel Fittings',
  'Cutting & Sheets',
  'Other',
];

export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function cleanString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function normalizeName(name) {
  return cleanString(name, 140).toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeUnit(rawUnit) {
  const s = cleanString(rawUnit, 60).toLowerCase();
  if (/^kg|kilo|kilogram/.test(s)) return 'Kilograms';
  if (/pair|jodi/.test(s)) return 'Pairs';
  if (/box|dabba/.test(s)) return 'Boxes';
  if (/packet|pack|pkt/.test(s)) return 'Packets';
  if (/roll/.test(s)) return 'Rolls';
  if (/sheet/.test(s)) return 'Sheets';
  if (/set/.test(s)) return 'Sets';
  if (/piece|pc|nos/.test(s)) return 'Pieces';
  return ALLOWED_UNITS.includes(cleanString(rawUnit, 40)) ? cleanString(rawUnit, 40) : 'Pieces';
}

export function inferCategory(name) {
  const lower = String(name || '').toLowerCase();
  if (/handle|lock|tower bolt|latch|aldrop|stopper|magnetic catcher|hinge/.test(lower)) {
    return 'Door & Lock Hardware';
  }
  if (/drawer|channel|telescopic|knob|hettich|soft-close|gas spring|lifter/.test(lower)) {
    return 'Drawer & Cabinet Fittings';
  }
  if (/screw|nail|brad|ledu|bracket|wall plug|rawl plug/.test(lower)) {
    return 'Fasteners & Brackets';
  }
  if (/fevicol|adhesive|sandpaper/.test(lower)) {
    return 'Adhesives & Abrasives';
  }
  if (/sofa leg|edge banding|tape/.test(lower)) {
    return 'Furniture & Panel Fittings';
  }
  if (/cutting blade|blade|plywood|laminate/.test(lower)) {
    return 'Cutting & Sheets';
  }
  return 'Other';
}

export function buildAliases(name, extraAliases = []) {
  const lower = normalizeName(name);
  const parts = lower
    .split(/[/&,]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 1);

  const manual = (Array.isArray(extraAliases) ? extraAliases : String(extraAliases || '').split(/[;|]/))
    .map((p) => cleanString(String(p), 80).toLowerCase())
    .filter(Boolean);

  const synonyms = [];
  if (lower.includes('handle')) synonyms.push('handle', 'handles', 'dasta', 'daste', 'kunda');
  if (lower.includes('nail')) synonyms.push('nail', 'nails', 'keel', 'kil', 'keelein', 'brad', 'brads');
  if (lower.includes('screw')) synonyms.push('screw', 'screws', 'pech', 'pench', 'skru');
  if (lower.includes('hinge')) synonyms.push('hinge', 'hinges', 'kabja', 'kabza', 'kabje', 'kabze');
  if (lower.includes('lock')) synonyms.push('lock', 'locks', 'tala', 'taala', 'tale', 'taale');
  if (lower.includes('fevicol') || lower.includes('adhesive')) synonyms.push('fevicol', 'fevikol', 'glue', 'adhesive', 'gond', 'gum');
  if (lower.includes('aldrop')) synonyms.push('aldrop', 'aldrap', 'kadi', 'kundi', 'heavy latch');
  if (lower.includes('tower bolt')) synonyms.push('tower bolt', 'chitkani', 'sitkani', 'chhitkani', 'bolt', 'latch');
  if (lower.includes('sandpaper')) synonyms.push('sandpaper', 'regmal', 'regmaal', 'emery', 'emery paper');
  if (lower.includes('ledu')) synonyms.push('ledu', 'ladoo', 'corner bracket', 'l bracket', 'l patti', 'bracket');
  if (lower.includes('plywood')) synonyms.push('plywood', 'ply', 'laminate', 'sunmica', 'sheet');
  if (lower.includes('wall plug')) synonyms.push('wall plug', 'rawl plug', 'gitti', 'giti', 'gittiyan', 'plug');
  if (lower.includes('gas spring')) synonyms.push('gas spring', 'hydraulic', 'shocker', 'pump', 'lifter');
  if (lower.includes('edge banding')) synonyms.push('edge banding', 'edge tape', 'patti', 'tape');
  if (lower.includes('soft-close')) synonyms.push('soft close', 'hettich', 'soft close channel', 'hydraulic channel');
  if (lower.includes('drawer channel') && !lower.includes('soft')) synonyms.push('channel', 'channels', 'telescopic channel', 'daraj channel', 'slider');
  if (lower.includes('drawer knob') || lower.includes('knob')) synonyms.push('knob', 'knobs', 'nob', 'button');
  if (lower.includes('cutting blade') || lower.includes('blade')) synonyms.push('blade', 'cutter blade', 'cutting disc', 'disc', 'wheel');
  if (lower.includes('stopper')) synonyms.push('stopper', 'door stopper', 'rok');
  if (lower.includes('magnetic catcher') || lower.includes('catcher')) synonyms.push('catcher', 'magnet', 'magnetic catcher', 'chumbak');
  if (lower.includes('sofa leg')) synonyms.push('sofa leg', 'sofa legs', 'paya', 'paye', 'leg', 'legs');

  return Array.from(new Set([lower, ...parts, ...manual, ...synonyms].filter((s) => s.length > 1)));
}

export function isValidId(id, mongoMode) {
  if (typeof id !== 'string' || !id.trim()) return false;
  if (mongoMode) return mongoose.Types.ObjectId.isValid(id);
  return /^[a-f0-9-]{8,64}$/i.test(id) || /^(?:prod|tx)_[a-zA-Z0-9_-]+$/.test(id);
}

export function parseOptionalNumber(val, fieldName, { allowZero = true } = {}) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'object') {
    throw new HttpError(400, `${fieldName} must be a number.`);
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    throw new HttpError(400, `${fieldName} must be a valid number.`);
  }
  if (allowZero ? num < 0 : num <= 0) {
    throw new HttpError(
      400,
      `${fieldName} must be ${allowZero ? '0 or greater' : 'greater than 0'}.`
    );
  }
  return Math.round(num * 100) / 100;
}

export function validateProductPayload(body, { isUpdate = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid product request body.');
  }

  const out = {};

  if (!isUpdate || body.name !== undefined) {
    const name = cleanString(body.name, 140);
    if (!name) {
      throw new HttpError(400, 'Product name is required.');
    }
    out.name = name;
    out.normalizedName = normalizeName(name);
  }

  if (!isUpdate || body.category !== undefined) {
    out.category = cleanString(body.category, 80) || (out.name ? inferCategory(out.name) : 'Other');
  }

  if (!isUpdate || body.unit !== undefined) {
    const rawUnit = cleanString(body.unit, 40) || 'Pieces';
    out.unit = normalizeUnit(rawUnit);
    out.unitDisplay = cleanString(body.unitDisplay, 60) || rawUnit;
  }

  if (!isUpdate || body.quantity !== undefined) {
    const qty = parseOptionalNumber(body.quantity, 'Quantity', { allowZero: true });
    out.quantity = qty;
    out.hasConfirmedQuantity = qty !== null;
  }

  if (!isUpdate || body.stockRange !== undefined) {
    out.stockRange = cleanString(body.stockRange, 120);
  }
  if (!isUpdate || body.priceRange !== undefined) {
    out.priceRange = cleanString(body.priceRange, 180);
  }
  if (!isUpdate || body.priceUnit !== undefined) {
    out.priceUnit = cleanString(body.priceUnit, 80);
  }
  if (!isUpdate || body.purchasePrice !== undefined) {
    out.purchasePrice = parseOptionalNumber(body.purchasePrice, 'Purchase price', { allowZero: true });
  }
  if (!isUpdate || body.sellingPrice !== undefined) {
    out.sellingPrice = parseOptionalNumber(body.sellingPrice, 'Selling price', { allowZero: true });
  }
  if (!isUpdate || body.lowStockThreshold !== undefined) {
    out.lowStockThreshold = parseOptionalNumber(body.lowStockThreshold, 'Low-stock threshold', {
      allowZero: true,
    });
  }
  if (!isUpdate || body.notes !== undefined) {
    out.notes = cleanString(body.notes, 300);
  }
  if (!isUpdate || body.aliases !== undefined) {
    const baseName = out.name || cleanString(body.name, 140);
    out.aliases = buildAliases(baseName, body.aliases);
  }

  return out;
}

export function validateTransactionPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid transaction payload.');
  }

  const productId = cleanString(body.productId, 64);
  if (!productId) {
    throw new HttpError(400, 'Product ID is required.');
  }

  const type = cleanString(body.type, 20).toUpperCase();
  if (type !== 'SALE' && type !== 'PURCHASE') {
    throw new HttpError(400, 'Transaction type must be SALE or PURCHASE.');
  }

  const quantity = parseOptionalNumber(body.quantity, 'Quantity', { allowZero: false });
  if (quantity === null) {
    throw new HttpError(400, 'A positive numeric quantity is required.');
  }

  const price = parseOptionalNumber(body.price, 'Price', { allowZero: true });
  const allowedSources = new Set(['manual', 'voice', 'voice-local', 'voice-ai']);
  const source = allowedSources.has(body.source) ? body.source : 'manual';

  return {
    productId,
    type,
    quantity,
    price,
    source,
    rawInput: cleanString(body.rawInput, 500),
    note: cleanString(body.note, 300),
    clientRequestId: cleanString(body.clientRequestId, 100) || null,
  };
}
