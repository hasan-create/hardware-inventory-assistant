import { GoogleGenAI } from '@google/genai';
import { listProducts } from '../services/inventoryStore.js';
import { HttpError } from '../utils/validators.js';

let aiClient = null;
function getAiClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

const PARSE_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['SALE', 'PURCHASE'] },
          productId: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string' },
          price: { type: 'number' },
          confidence: { type: 'string', enum: ['high', 'medium', 'unknown'] },
          rawSegment: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['type', 'productId', 'quantity', 'unit', 'confidence', 'rawSegment', 'note'],
      },
    },
  },
  required: ['entries'],
};

const SYSTEM_INSTRUCTION = `You parse real spoken or typed Indian Hinglish (mixed Hindi + English), Romanized Hindi, Devanagari Hindi, and English hardware shop inventory utterances into structured JSON transactions.

Shopkeepers in India naturally mix Hindi grammar with English product words, and browser speech-to-text often phonetically mangles Hindi words. You MUST understand all of the following:

1. Direction (SALE vs PURCHASE):
   - SALE (stock going out): sold, sell, sale, becha, beche, bechi, bech diya, bech diye, bika, biki, bik gaya, bik gaye, diya, diye, de diya, de diye, nikal gaya, nikal gaye, le gaya, le gaye, bhej diya, bheja, gaya, gaye, kat gaya, kam karo, ghata do, minus, dispatched, customer ko diya, bill bana diya, बेच, बिका, दिया, गए, निकला.
   - PURCHASE (stock coming in): bought, buy, purchase, purchased, add, added, restock, received, kharida, kharide, khareeda, khareede, aaya, aaye, aa gaya, aa gaye, mangwaya, mangwaye, manga liya, mangaya, liya, liye, utara, utre, jod do, jodo, badha do, daal do, dal do, bhar do, stock mein dala, stock mein aaya, maal aaya, bill aaya, खरीदा, आया, मंगवाया, जोड़ा, लिया, डाला.
   - Hindi SOV word order: a verb at the END often applies to ALL earlier items in the clause (e.g. "aaj 5 handle aur 2 lock bech diye" -> BOTH Handle and Lock are SALE).
   - If the utterance contains NO sale/purchase cue at all (just "5 handle"), do not fabricate a direction silently—use SALE only if forced by schema AND add a clear note "Direction unclear - please verify Sale or Purchase", and set confidence to "medium".

2. Common browser Speech-to-Text phonetic mishearings of Hinglish (treat carefully using context):
   - "beach diya" / "batch diya" / "bitch diya" / "beech diya" / "base diya" -> "bech diya" (SALE)
   - "big gaya" / "pick gaya" / "beaker" / "speaker" (in shop context) -> "bik gaya" / "bika" (SALE)
   - "carry da" / "korea da" / "career da" -> "kharida" (PURCHASE)
   - "cup ja" / "cubja" / "cab ja" / "cobja" / "kabza" -> "kabja" (Hinges)
   - "red mall" / "reg mall" / "rag mall" -> "regmal" (Sandpaper)
   - "cheat kani" / "chit kani" / "sheet kani" -> "chitkani" (Tower Bolt)
   - "lay do" / "lead u" / "ladoo" -> "ledu" (Corner Brackets)
   - "kitty" / "getty" / "giti" -> "gitti" (Wall Plugs)
   - "kill" / "keal" / "kil" -> "keel" (Nails)
   - "pitch" / "page" / "pench" -> "pech" (Screws)
   - "punch" (before a product name) -> "paanch" (5)
   - "durjan" / "darzan" / "darjan" -> "dozen" (12)
   - "so" / "saw" (before rupaye/ka) -> "sau" (100)
   - "dasta" / "daste" -> Handle; "tala" / "taala" -> Lock; "kadi" / "kundi" -> Aldrop; "paya" / "paye" -> Sofa Legs; "daraj" -> Drawer Channel.

3. Hinglish numbers & units:
   - ek=1, do=2, teen=3, char/chaar=4, paanch/panch=5, chhe/che/chhay=6, saat=7, aath=8, nau=9, das=10, gyarah=11, barah=12, terah=13, chaudah=14, pandrah=15, solah=16, satrah=17, atharah=18, unnees=19, bees=20, pacchis=25, tees=30, chalis=40, pachas=50, saath=60, sattar=70, assi=80, nabbe=90, sau=100, dedh=1.5, dhai=2.5, sadhe X=X+0.5, dedh sau=150, do sau=200, hazar=1000.
   - dozen/darjan=12, half dozen/aadha darjan=6, jodi=Pairs, dabba/dabbe=Boxes, nag/pcs=Pieces, pkt/pack=Packets, kilo/kg=Kilograms.
   - Devanagari digits (०-९) map to 0-9.

4. Price vs quantity disambiguation (CRITICAL):
   - "5 handle 120 rupaye mein beche" -> quantity=5, price=120.
   - "200 ka fevicol diya" / "150 rupaye ka fevicol becha" -> quantity=1, price=200 (NEVER set quantity=200!).
   - "do sau rupaye ke 4 lock" -> quantity=4, price=200.
   - "500 ka maal aaya screw ka" -> quantity=0 (missing qty), price=500, note="Price mentioned, quantity missing".
   - "50 wala 3 fevicol becha" -> quantity=3, price=150 (3 x 50), note="3 x ₹50 each = ₹150".
   - When no price is mentioned, set price to 0.

5. Self-corrections & fillers:
   - Handle Hinglish corrections: "5 handle nahi 3 handle", "paanch sorry teen kabja", "2 box screw actually 4 box". Always take the corrected final number.
   - Ignore fillers: bhaiya, bhai, arey, sir, aaj, abhi, kal, ek kaam karo, customer ko, grahak ko, bill mein, note kar lo, please, yaar, zara.

6. Multiple items & catalog matching:
   - Extract EVERY distinct item in a continuous run-on sentence even without commas or "and".
   - Match strictly to provided catalog productId values using name and aliases.
   - If an item is NOT in the catalog, set productId to "" and confidence to "unknown".
   - If quantity is truly missing (and not implied by "ek"/"a"/"single" or "200 ka [item]"), set quantity to 0.
   - Put a brief, clear English summary in note when helpful (e.g., if a Hindi word, phonetic fix, dozen conversion, or self-correction was interpreted).
   - Never invent transactions that weren't spoken.`;

export async function parseVoiceTransaction(req, res, next) {
  try {
    const ai = getAiClient();
    if (!ai) {
      throw new HttpError(503, 'Gemini API key is not configured on the server.');
    }

    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
    if (!transcript) {
      throw new HttpError(400, 'Transcript text is required.');
    }
    if (transcript.length > 2000) {
      throw new HttpError(400, 'Transcript is too long (max 2000 characters).');
    }

    const alternatives = Array.isArray(req.body?.alternatives)
      ? req.body.alternatives
          .filter((a) => typeof a === 'string' && a.trim())
          .map((a) => a.trim().slice(0, 500))
          .slice(0, 4)
      : [];

    const products = await listProducts();
    const catalog = products.map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      aliases: (p.aliases || []).slice(0, 12),
    }));
    const validIds = new Set(catalog.map((c) => c.id));

    const altBlock = alternatives.length
      ? `\nOther speech-recognition guesses (use only to fix misheard words):\n${alternatives.map((a, i) => `${i + 1}. ${a}`).join('\n')}`
      : '';

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Catalog:\n${JSON.stringify(catalog)}\n\nUtterance:\n${transcript}${altBlock}`,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PARSE_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new HttpError(502, 'Model returned an empty response.');
    }

    const parsed = JSON.parse(rawText);
    const entries = (Array.isArray(parsed?.entries) ? parsed.entries : []).map((e) => {
      const id = typeof e.productId === 'string' && validIds.has(e.productId) ? e.productId : '';
      const qtyNum = Number(e.quantity);
      const priceNum = Number(e.price);
      return {
        type: e.type === 'PURCHASE' ? 'PURCHASE' : 'SALE',
        productId: id,
        quantity: Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : null,
        unit: typeof e.unit === 'string' ? e.unit.trim() : '',
        price: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null,
        confidence: id ? (e.confidence === 'high' ? 'high' : 'medium') : 'unknown',
        rawSegment: typeof e.rawSegment === 'string' ? e.rawSegment.trim() : transcript,
        note: typeof e.note === 'string' ? e.note.trim() : '',
      };
    });

    res.json({ entries, model: 'gemini-3.5-flash-lite' });
  } catch (err) {
    next(err);
  }
}
