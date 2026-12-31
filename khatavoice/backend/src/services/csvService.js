import {
  buildAliases,
  cleanString,
  inferCategory,
  normalizeName,
  normalizeUnit,
} from '../utils/validators.js';

/**
 * RFC-4180 quote-safe CSV line parser.
 */
export function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return { fields, hasUnclosedQuote: inQuotes };
}

function normalizeHeader(h) {
  return String(h || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

/**
 * Validates and parses a hardware CSV WITHOUT inventing numbers from ranges.
 * Exact single numbers become confirmed numeric quantities.
 * Ranges like "30–50" or "On demand or 10–20" stay preserved in stockRange with quantity: null.
 */
export function parseHardwareCsv(csvText) {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    return {
      validRows: [],
      errorRows: [{ lineNumber: 1, rawText: '', reason: 'CSV content is empty.' }],
      totalRows: 0,
    };
  }

  const lines = csvText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  let headerIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim()) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    return {
      validRows: [],
      errorRows: [{ lineNumber: 1, rawText: '', reason: 'No header row found in CSV.' }],
      totalRows: 0,
    };
  }

  const { fields: rawHeaders, hasUnclosedQuote: headerBad } = parseCsvLine(lines[headerIdx]);
  if (headerBad) {
    return {
      validRows: [],
      errorRows: [{ lineNumber: headerIdx + 1, rawText: lines[headerIdx], reason: 'Header row has an unclosed quote.' }],
      totalRows: 0,
    };
  }

  const headers = rawHeaders.map(normalizeHeader);
  const nameIdx = headers.findIndex((h) => ['product_name', 'name', 'item_name', 'item', 'product'].includes(h));
  if (nameIdx === -1) {
    return {
      validRows: [],
      errorRows: [
        {
          lineNumber: headerIdx + 1,
          rawText: lines[headerIdx],
          reason: 'Missing required column "product_name" (or "name" / "item_name").',
        },
      ],
      totalRows: 0,
    };
  }

  const priceRangeIdx = headers.findIndex((h) => ['price_range', 'price'].includes(h));
  const priceUnitIdx = headers.findIndex((h) => h === 'price_unit');
  const stockRangeIdx = headers.findIndex((h) => ['stock_range', 'stock', 'quantity', 'qty'].includes(h));
  const stockUnitIdx = headers.findIndex((h) => ['stock_unit', 'unit'].includes(h));
  const categoryIdx = headers.findIndex((h) => ['category', 'group'].includes(h));
  const thresholdIdx = headers.findIndex((h) => ['low_stock_threshold', 'reorder_level', 'threshold'].includes(h));
  const purchasePriceIdx = headers.findIndex((h) => h === 'purchase_price');
  const sellingPriceIdx = headers.findIndex((h) => h === 'selling_price');
  const notesIdx = headers.findIndex((h) => ['notes', 'note'].includes(h));

  const validRows = [];
  const errorRows = [];
  const seenNormalized = new Set();
  let totalRows = 0;

  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const rawLine = lines[i];
    if (!rawLine.trim()) continue;
    totalRows += 1;
    const lineNumber = i + 1;

    const { fields, hasUnclosedQuote } = parseCsvLine(rawLine);
    if (hasUnclosedQuote) {
      errorRows.push({ lineNumber, rawText: rawLine, reason: 'Unclosed double quote in row.' });
      continue;
    }

    const name = cleanString(fields[nameIdx] || '', 140);
    if (!name) {
      errorRows.push({ lineNumber, rawText: rawLine, reason: 'Missing product name.' });
      continue;
    }

    const norm = normalizeName(name);
    if (seenNormalized.has(norm)) {
      errorRows.push({
        lineNumber,
        rawText: rawLine,
        reason: `Duplicate product "${name}" inside the CSV file.`,
      });
      continue;
    }
    seenNormalized.add(norm);

    const rawPriceRange = priceRangeIdx >= 0 ? cleanString(fields[priceRangeIdx] || '', 180) : '';
    const rawPriceUnit = priceUnitIdx >= 0 ? cleanString(fields[priceUnitIdx] || '', 80) : '';
    const rawStockRange = stockRangeIdx >= 0 ? cleanString(fields[stockRangeIdx] || '', 120) : '';
    const rawStockUnit = stockUnitIdx >= 0 ? cleanString(fields[stockUnitIdx] || '', 60) : 'Pieces';
    const rawCategory = categoryIdx >= 0 ? cleanString(fields[categoryIdx] || '', 80) : '';
    const rawThreshold = thresholdIdx >= 0 ? cleanString(fields[thresholdIdx] || '', 40) : '';
    const rawPurchasePrice = purchasePriceIdx >= 0 ? cleanString(fields[purchasePriceIdx] || '', 40) : '';
    const rawSellingPrice = sellingPriceIdx >= 0 ? cleanString(fields[sellingPriceIdx] || '', 40) : '';
    const rawNotes = notesIdx >= 0 ? cleanString(fields[notesIdx] || '', 300) : '';

    // Strictly distinguish EXACT numeric quantity from ranges/text (never invent a midpoint!)
    let quantity = null;
    let hasConfirmedQuantity = false;
    if (rawStockRange) {
      if (/^-?\d+(?:\.\d+)?$/.test(rawStockRange)) {
        const num = Number(rawStockRange);
        if (!Number.isFinite(num) || num < 0) {
          errorRows.push({
            lineNumber,
            rawText: rawLine,
            reason: `Invalid negative or non-numeric stock "${rawStockRange}".`,
          });
          continue;
        }
        quantity = num;
        hasConfirmedQuantity = true;
      } else {
        // Reject obvious garbage words unless it looks like a real range ("30–50", "On demand", "10-20 pieces; 4-6 pairs")
        const looksLikeRangeOrOnDemand =
          /\d+\s*[–—-]\s*\d+/.test(rawStockRange) || /on\s*demand/i.test(rawStockRange);
        if (!looksLikeRangeOrOnDemand) {
          errorRows.push({
            lineNumber,
            rawText: rawLine,
            reason: `Unrecognized stock value "${rawStockRange}". Provide an exact number or a range like "30–50".`,
          });
          continue;
        }
      }
    }

    let lowStockThreshold = null;
    if (rawThreshold) {
      const tNum = Number(rawThreshold);
      if (!Number.isFinite(tNum) || tNum < 0) {
        errorRows.push({
          lineNumber,
          rawText: rawLine,
          reason: `Invalid low-stock threshold "${rawThreshold}".`,
        });
        continue;
      }
      lowStockThreshold = tNum;
    }

    let purchasePrice = null;
    if (rawPurchasePrice) {
      const pNum = Number(rawPurchasePrice);
      if (!Number.isFinite(pNum) || pNum < 0) {
        errorRows.push({ lineNumber, rawText: rawLine, reason: `Invalid purchase price "${rawPurchasePrice}".` });
        continue;
      }
      purchasePrice = pNum;
    }

    let sellingPrice = null;
    if (rawSellingPrice) {
      const sNum = Number(rawSellingPrice);
      if (!Number.isFinite(sNum) || sNum < 0) {
        errorRows.push({ lineNumber, rawText: rawLine, reason: `Invalid selling price "${rawSellingPrice}".` });
        continue;
      }
      sellingPrice = sNum;
    }

    validRows.push({
      lineNumber,
      name,
      normalizedName: norm,
      category: rawCategory || inferCategory(name),
      quantity,
      hasConfirmedQuantity,
      unit: normalizeUnit(rawStockUnit),
      unitDisplay: rawStockUnit || 'Pieces',
      stockRange: rawStockRange,
      priceRange: rawPriceRange,
      priceUnit: rawPriceUnit,
      purchasePrice,
      sellingPrice,
      lowStockThreshold,
      aliases: buildAliases(name),
      notes: rawNotes,
      source: 'csv',
    });
  }

  return { validRows, errorRows, totalRows };
}
