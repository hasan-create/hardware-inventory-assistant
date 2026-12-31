/**
 * Deterministic Hinglish/Hindi/English voice transaction parser — kept strictly
 * separate from speech recognition. Handles real Indian shopkeeper phrasing:
 *   "aaj 5 handle bech diye"
 *   "3 kabja aur 2 lock bik gaye" (trailing Hindi SOV verb applies to both!)
 *   "200 ka fevicol diya" (price disambiguation — qty=1, price=200!)
 *   "5 handle nahi 3 handle beche" (self-correction)
 *   "I purchased 10 boxes of screws for 1200 rupees."
 *   "आज 3 कब्जे बेचे और 2 दर्जन लेडू आए"
 */

const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const WORD_NUMBERS = {
  zero: 0, shunya: 0,
  one: 1, ek: 1, 'एक': 1, single: 1,
  dedh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5,
  two: 2, do: 2, 'दो': 2,
  dhai: 2.5, 'ढाई': 2.5,
  three: 3, teen: 3, 'तीन': 3,
  four: 4, char: 4, chaar: 4, 'चार': 4,
  five: 5, paanch: 5, panch: 5, 'पांच': 5, 'पाँच': 5,
  six: 6, chhe: 6, che: 6, chhay: 6, 'छह': 6, 'छः': 6,
  seven: 7, saat: 7, 'सात': 7,
  eight: 8, aath: 8, 'आठ': 8,
  nine: 9, nau: 9, 'नौ': 9,
  ten: 10, das: 10, 'दस': 10,
  eleven: 11, gyarah: 11, 'ग्यारह': 11,
  twelve: 12, barah: 12, 'बारह': 12,
  thirteen: 13, terah: 13, 'तेरह': 13,
  fourteen: 14, chaudah: 14, 'चौदह': 14,
  fifteen: 15, pandrah: 15, 'पंद्रह': 15, 'पन्द्रह': 15,
  sixteen: 16, solah: 16, 'सोलह': 16,
  seventeen: 17, satrah: 17, 'सत्रह': 17,
  eighteen: 18, atharah: 18, 'अठारह': 18,
  nineteen: 19, unnees: 19, unnis: 19, 'उन्नीस': 19,
  twenty: 20, bees: 20, bis: 20, 'बीस': 20,
  twentyfive: 25, pacchis: 25, pachis: 25, 'पच्चीस': 25,
  thirty: 30, tees: 30, 'तीस': 30,
  forty: 40, chalis: 40, chaalis: 40, 'चालीस': 40,
  fifty: 50, pachas: 50, pachaas: 50, 'पचास': 50,
  sixty: 60, saath: 60, 'साठ': 60,
  seventy: 70, sattar: 70, 'सत्तर': 70,
  eighty: 80, assi: 80, 'अस्सी': 80,
  ninety: 90, nabbe: 90, 'नब्बे': 90,
  hundred: 100, sau: 100, 'सौ': 100,
  thousand: 1000, hazar: 1000, hazaar: 1000, 'हजार': 1000, 'हज़ार': 1000,
};

// Common browser Web Speech API phonetic mishearings when speaking Hinglish in en-IN
const PHONETIC_FIXES = [
  [/\b(beach|batch|bitch|beech)\s+(diya|diye|de|deya|dia)\b/gi, ' bech diya '],
  [/\b(big|pick)\s+(gaya|gaye|gai)\b/gi, ' bik gaya '],
  [/\b(carry|korea|career)\s+(da|de)\b/gi, ' kharida '],
  [/\b(cup|cub|cab|cob)\s*ja\b/gi, ' kabja '],
  [/\b(red|reg|rag)\s+mall\b/gi, ' regmal '],
  [/\b(cheat|sheet)\s+kani\b/gi, ' chitkani '],
  [/\blay\s+do\b/gi, ' ledu '],
  [/\blead\s+u\b/gi, ' ledu '],
  [/\b(durjan|darzan)\b/gi, ' darjan '],
];

const HINDI_REPLACEMENTS = [
  [/बेच\s*दिया|बेच\s*दिए|बेचा|बेचे|बेची|बिका|बिकी|बिक\s*गया|बिक\s*गए|दे\s*दिया|दे\s*दिए|दिया|दिए|निकल\s*गया|निकल\s*गए|ले\s*गया|ले\s*गए|भेज\s*दिया|कम\s*करो|घटा\s*दो/g, ' sold '],
  [/खरीदा|खरीदे|खरीदी|आ\s*गया|आ\s*गए|आया|आए|आयी|मंगवाया|मंगवाए|मंगाया|मंगा\s*लिया|लिया|लिए|उतारा|जोड़ा|जोड़ो|जोड़\s*दो|बढ़ा\s*दो|डाल\s*दो|भर\s*दो/g, ' purchased '],
  [/पीस|नग/g, ' pieces '],
  [/जोड़ी|जोड़े/g, ' pairs '],
  [/डब्बा|डिब्बा|डब्बे|डिब्बे|बॉक्स/g, ' boxes '],
  [/पैकेट|पैक/g, ' packets '],
  [/सेट/g, ' sets '],
  [/किलो|केजी/g, ' kg '],
  [/रोल/g, ' rolls '],
  [/शीट/g, ' sheets '],
  [/आधा\s*दर्जन/g, ' half dozen '],
  [/दर्जन/g, ' dozen '],
  [/डेढ़\s*सौ/g, ' 150 '],
  [/दो\s*सौ/g, ' 200 '],
  [/पांच\s*सौ|पाँच\s*सौ/g, ' 500 '],
  [/और|तथा|फिर|उसके\s*बाद|साथ\s*में/g, ' and '],
  [/नहीं|नही/g, ' nahi '],
  [/हैंडल|हैंडिल|दस्ता/g, ' handle '],
  [/ड्रॉअर|ड्रॉवर|दराज/g, ' drawer '],
  [/चैनल/g, ' channel '],
  [/कब्जा|कब्जे|कब्ज़ा|कब्ज़े|हिंज/g, ' hinges '],
  [/स्क्रू|पेंच|पेच/g, ' screws '],
  [/ताला|ताले|लॉक/g, ' lock '],
  [/फेविकोल|गोंद/g, ' fevicol '],
  [/टावर\s*बोल्ट|चिटकनी|सिटकनी/g, ' tower bolt '],
  [/कील|कीलें/g, ' nails '],
  [/रेगमाल|सैंडपेपर/g, ' sandpaper '],
  [/लेडू|ब्रैकेट/g, ' ledu '],
  [/अल्ड्रॉप|कड़ी|कुंडी/g, ' aldrop '],
  [/प्लाईवुड|प्लाई|सनमाइका/g, ' plywood '],
  [/गिट्टी|वॉल\s*प्लग/g, ' wall plugs '],
  [/रुपए|रुपये|रुपया|₹/g, ' rupees '],
  [/का\b/g, ' ka '],
  [/के\b/g, ' ke '],
  [/में\b/g, ' mein '],
];

const UNIT_PATTERNS = [
  { canonical: 'Pieces', re: /\b(pcs?|pieces?|nos?|nag)\b/i },
  { canonical: 'Pairs', re: /\b(pairs?|jodi)\b/i },
  { canonical: 'Boxes', re: /\b(box|boxes|dabba|dabbe|dibba|dibbe)\b/i },
  { canonical: 'Kilograms', re: /\b(kg|kgs|kilo|kilos|kilograms?)\b/i },
  { canonical: 'Rolls', re: /\b(rolls?)\b/i },
  { canonical: 'Sheets', re: /\b(sheets?)\b/i },
  { canonical: 'Packets', re: /\b(packets?|packs?|pkts?)\b/i },
  { canonical: 'Sets', re: /\b(sets?)\b/i },
];

const SALE_RE = /\b(sold|sell|sale|becha|beche|bechi|bech|bika|biki|bik\s+gaya|bik\s+gaye|de\s+diya|de\s+diye|diya|diye|nikal\s+gaya|nikal\s+gaye|le\s+gaya|le\s+gaye|bhej\s+diya|bheja|kat\s+gaya|gaya|gaye|kam\s+karo|ghata\s+do|minus|out|dispatched)\b/i;
const PURCHASE_RE = /\b(bought|buy|purchase|purchased|add|added|restock|restocked|received|kharida|kharide|khareeda|khareede|aa\s+gaya|aa\s+gaye|aaya|aaye|mangwaya|mangwaye|manga\s+liya|mangaya|liya|liye|utara|utre|jod\s+do|jodo|badha\s+do|daal\s+do|dal\s+do|bhar\s+do|maal\s+aaya|bill\s+aaya)\b/i;

function normalizeDevanagariDigits(text) {
  return String(text || '').replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d);
}

function normalizeHinglish(text) {
  let out = normalizeDevanagariDigits(text);
  for (const [re, replacement] of PHONETIC_FIXES) {
    out = out.replace(re, replacement);
  }
  for (const [re, replacement] of HINDI_REPLACEMENTS) {
    out = out.replace(re, replacement);
  }
  // Normalize compound Romanized Hinglish numbers
  out = out
    .replace(/\bdedh\s+sau\b/gi, ' 150 ')
    .replace(/\bdo\s+sau\b/gi, ' 200 ')
    .replace(/\bteen\s+sau\b/gi, ' 300 ')
    .replace(/\bchar\s+sau\b|\bchaar\s+sau\b/gi, ' 400 ')
    .replace(/\bpaanch\s+sau\b|\bpanch\s+sau\b/gi, ' 500 ')
    .replace(/\bek\s+sau\b/gi, ' 100 ')
    .replace(/\bek\s+hazar\b|\bek\s+hazaar\b/gi, ' 1000 ')
    .replace(/\baadha\s+(?:dozen|darjan)\b/gi, ' half dozen ')
    .replace(/\bsadhe\s+(\d+|ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das)\b/gi, (_m, n) => {
      const base = /^\d+$/.test(n) ? Number(n) : WORD_NUMBERS[n.toLowerCase()];
      return Number.isFinite(base) ? ` ${base + 0.5} ` : _m;
    });

  // Handle "punch" as 5 only when followed by a number/unit/product cue (never standalone)
  out = out.replace(/\bpunch\s+(?=(?:pcs?|pieces?|pairs?|boxes?|box|handle|lock|kabja|screw|nail|fevicol|bolt|ledu|blade|channel|plywood|sheet|roll|packet|set))/gi, '5 ');

  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Resolves Hinglish & English self-corrections like:
 *   "5 handle nahi 3 handle" -> "3 handle"
 *   "paanch sorry teen kabja" -> "teen kabja"
 */
function resolveSelfCorrection(segment) {
  const match = segment.match(/^(.*?)\b(?:sorry|nahi|nahin|nhi|actually|no\s+wait|mera\s+matlab|i\s+mean)\b\s+(.+)$/i);
  if (!match) return { cleaned: segment, note: '' };
  const after = match[2].trim();
  const hasQtyAfter = extractQuantity(after).quantity !== null;
  if (hasQtyAfter) {
    return { cleaned: after, note: 'Applied self-correction' };
  }
  return { cleaned: segment, note: '' };
}

function extractPrice(segment) {
  // Pattern 1: explicit currency/rupee marker ("for 120", "at ₹50", "120 rupaye mein", "200 rs")
  const explicit =
    segment.match(/(?:for|at|price|rs\.?|rupees?|rupaye|rupaya|₹)\s*(\d+(?:\.\d+)?)/i) ||
    segment.match(/(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|rupaye|rupaya|rs|mein|me)\b/i);
  if (explicit) {
    const price = Number(explicit[1]);
    const cleaned = segment
      .replace(explicit[0], ' ')
      .replace(/\b(?:ka|ke|ki)\b/i, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { price: Number.isFinite(price) && price >= 0 ? price : null, cleaned, impliedSingleQty: false };
  }

  // Pattern 2: Hinglish "<price> ka <item>" (e.g. "200 ka fevicol diya", "150 wala lock")
  const kaMatch = segment.match(/\b(\d+(?:\.\d+)?)\s*(?:ka|wali|wala|wale)\b/i);
  if (kaMatch) {
    const num = Number(kaMatch[1]);
    if (Number.isFinite(num) && num >= 20) {
      const cleaned = segment.replace(kaMatch[0], ' ').replace(/\s+/g, ' ').trim();
      const remainingQty = extractQuantity(cleaned).quantity;
      return {
        price: num,
        cleaned,
        impliedSingleQty: remainingQty === null,
      };
    }
  }

  return { price: null, cleaned: segment, impliedSingleQty: false };
}

function extractQuantity(segment) {
  if (/\bhalf\s+(?:a\s+)?(?:dozen|darjan)\b/i.test(segment)) {
    return { quantity: 6, note: 'Converted half dozen to 6' };
  }
  const dozenNum = segment.match(/\b(\d+(?:\.\d+)?|one|two|three|four|five|ek|do|teen|char|chaar|paanch|panch)\s+(?:dozen|darjan)\b/i);
  if (dozenNum) {
    const raw = dozenNum[1].toLowerCase();
    const base = /^\d/.test(raw) ? Number(raw) : WORD_NUMBERS[raw];
    if (Number.isFinite(base)) {
      return { quantity: base * 12, note: `Converted ${base} dozen to ${base * 12}` };
    }
  }
  if (/\b(?:dozen|darjan)\b/i.test(segment)) {
    return { quantity: 12, note: 'Converted dozen to 12' };
  }

  const numMatch = segment.match(/(?:^|\s)(\d+(?:\.\d+)?)(?=\s|$|[a-z])/i);
  if (numMatch) {
    return { quantity: Number(numMatch[1]), note: '' };
  }

  const words = segment
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/);
  for (const w of words) {
    if (Object.prototype.hasOwnProperty.call(WORD_NUMBERS, w)) {
      return { quantity: WORD_NUMBERS[w], note: '' };
    }
  }

  return { quantity: null, note: '' };
}

function extractUnit(segment) {
  for (const entry of UNIT_PATTERNS) {
    if (entry.re.test(segment)) return entry.canonical;
  }
  return '';
}

function detectIntent(segment) {
  const hasSale = SALE_RE.test(segment);
  const hasPurchase = PURCHASE_RE.test(segment);
  if (hasSale && hasPurchase) return { type: null, ambiguous: true };
  if (hasPurchase) return { type: 'PURCHASE', ambiguous: false };
  if (hasSale) return { type: 'SALE', ambiguous: false };
  return { type: null, ambiguous: false };
}

function stripCommandNoise(text) {
  return text
    .toLowerCase()
    .replace(/\b(i|we|just|today|kal|aaj|abhi|bhaiya|bhai|arey|yaar|zara|sir|please|customer|grahak|maal|bill|note|karo|kardo|kar|do|ek\s+kaam)\b/g, ' ')
    .replace(/\b(sold|sell|sale|bought|buy|purchase|purchased|add|added|restock|restocked|received|becha|beche|bechi|bech|bika|biki|bik|khareeda|khareede|kharida|kharide|aaya|aaye|aa|mangwaya|mangwaye|mangaya|manga|liya|liye|diya|diye|de|nikal|bhej|bheja|gaya|gaye|kat|utara|utre|jod|jodo|badha|daal|dal|bhar|kam|ghata|minus|of|to|stock|from|the|a|an|for|at|my|some|more|in|into|on|ka|ki|ke|ko|mein|me|se|par|pe|bhi|wala|wali|wale)\b/g, ' ')
    .replace(/\b(pcs?|pieces?|pairs?|boxes?|box|dabba|dabbe|dibba|dibbe|packets?|packs?|pkts?|sets?|kgs?|kilos?|kilograms?|rolls?|sheets?|dozen|darjan|jodi|nag|rupees?|rupaye|rupaya|rs)\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !/^\d+$/.test(t));
}

function matchProduct(cleanedQuery, products) {
  const tokens = tokenize(cleanedQuery);
  if (!cleanedQuery || tokens.length === 0) {
    return { product: null, confidence: 'unknown', candidates: [] };
  }

  const scored = [];
  for (const product of products) {
    const candidates = [product.name.toLowerCase(), ...(product.aliases || [])];
    let best = 0;

    for (const alias of candidates) {
      if (!alias) continue;
      if (cleanedQuery === alias) {
        best = Math.max(best, 100);
      } else if (cleanedQuery.includes(alias) && alias.length >= 3) {
        best = Math.max(best, 85 + Math.min(alias.length, 10));
      } else if (alias.includes(cleanedQuery) && cleanedQuery.length >= 3) {
        best = Math.max(best, 72);
      } else {
        const aliasTokens = tokenize(alias);
        let overlap = 0;
        for (const qt of tokens) {
          for (const at of aliasTokens) {
            if (qt === at) overlap += 1;
            else if (
              qt.length >= 4 &&
              at.length >= 4 &&
              (qt.startsWith(at) || at.startsWith(qt))
            ) {
              overlap += 0.8;
            }
          }
        }
        if (overlap > 0) {
          best = Math.max(best, Math.round((overlap / tokens.length) * 65));
        }
      }
    }

    if (best >= 40) {
      scored.push({ product, score: best });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) {
    return { product: null, confidence: 'unknown', candidates: [] };
  }
  const top = scored[0];
  const isAmbiguous =
    scored.length > 1 && top.score < 90 && Math.abs(top.score - scored[1].score) <= 6;

  return {
    product: isAmbiguous ? null : top.product,
    confidence: isAmbiguous ? 'unknown' : top.score >= 72 ? 'high' : 'medium',
    candidates: scored.slice(0, 3).map((s) => s.product),
  };
}

export function splitCommandSegments(transcript) {
  const normalized = normalizeHinglish(transcript);
  return normalized
    .split(/\s*(?:,|\n|;|\band\b|\baur\b|\bthen\b|\bfir\b|\bphir\b|\buske\s+baad\b|\bsaath\s+mein\b|\balso\b|\bplus\b)\s*/i)
    .map((s) => s.replace(/[.!?]+$/g, '').trim())
    .filter((s) => s.length > 1);
}

/**
 * Parses a spoken/typed Hinglish/Hindi/English transcript deterministically into
 * draft transactions. Uses two-pass verb propagation so Hindi SOV sentences
 * ("aaj 5 handle aur 2 lock bech diye") apply the trailing verb to both items.
 */
export function parseTransactionLocally(transcript, products) {
  const segments = splitCommandSegments(transcript);
  if (segments.length === 0) return [];

  // Pass 1: parse each segment individually
  const intermediates = segments.map((origSegment) => {
    const corr = resolveSelfCorrection(origSegment);
    const { price, cleaned: withoutPrice, impliedSingleQty } = extractPrice(corr.cleaned);
    const intentRes = detectIntent(withoutPrice);
    const qtyRes = extractQuantity(withoutPrice);
    const finalQty =
      qtyRes.quantity !== null ? qtyRes.quantity : impliedSingleQty ? 1 : null;
    const unit = extractUnit(withoutPrice);
    const productQuery = stripCommandNoise(withoutPrice);
    const matchRes = matchProduct(productQuery, products);

    const notes = [corr.note, qtyRes.note];
    if (impliedSingleQty && qtyRes.quantity === null) {
      notes.push('Assumed quantity 1 from price phrasing (₹' + price + ' ka)');
    }

    return {
      rawSegment: origSegment,
      intentRes,
      qty: finalQty,
      unit,
      price,
      matchRes,
      note: notes.filter(Boolean).join(' · '),
    };
  });

  // Pass 2: propagate explicit type forward (English) and backward (Hindi SOV)
  const resolvedTypes = intermediates.map((it) => it.intentRes.type);
  let lastType = null;
  for (let i = 0; i < resolvedTypes.length; i += 1) {
    if (resolvedTypes[i]) {
      lastType = resolvedTypes[i];
    } else if (!intermediates[i].intentRes.ambiguous && lastType) {
      resolvedTypes[i] = lastType;
    }
  }
  let nextType = null;
  for (let i = resolvedTypes.length - 1; i >= 0; i -= 1) {
    if (intermediates[i].intentRes.type) {
      nextType = intermediates[i].intentRes.type;
    } else if (!resolvedTypes[i] && !intermediates[i].intentRes.ambiguous && nextType) {
      resolvedTypes[i] = nextType;
    }
  }

  return intermediates.map((it, idx) => {
    const type = resolvedTypes[idx];
    const warnings = [];
    if (it.intentRes.ambiguous) {
      warnings.push('Ambiguous command — clarify whether this is a Sale or Purchase.');
    } else if (!type) {
      warnings.push('Action unclear — select Sale or Purchase before saving.');
    }
    if (it.matchRes.candidates.length > 1 && !it.matchRes.product) {
      warnings.push(
        `Multiple products match (${it.matchRes.candidates.map((c) => c.name).join(', ')}) — pick the right one.`
      );
    } else if (!it.matchRes.product) {
      warnings.push('Product not found in your inventory — select a product below.');
    }
    if (it.qty === null || it.qty <= 0) {
      warnings.push('Quantity is missing — enter a positive number before saving.');
    }

    return {
      id: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      rawSegment: it.rawSegment,
      type: type || 'SALE',
      needsTypeReview: !type || it.intentRes.ambiguous,
      productId: it.matchRes.product ? it.matchRes.product.id : '',
      quantity: it.qty !== null && it.qty > 0 ? it.qty : '',
      unit: it.matchRes.product ? it.matchRes.product.unit : it.unit || 'Pieces',
      spokenUnit: it.unit,
      price: it.price !== null ? it.price : '',
      confidence: it.matchRes.confidence,
      note: it.note,
      warnings,
    };
  });
}
