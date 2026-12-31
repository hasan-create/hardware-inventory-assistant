import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, AlertCircle, Check, Trash2, Keyboard } from 'lucide-react';
import { isSpeechSupported, startListening } from '../voice/voiceService.js';
import { parseTransactionLocally } from '../voice/transactionParser.js';
import {
  createTransaction,
  getApiErrorMessage,
  parseVoiceWithAI,
} from '../services/api.js';

function makeRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vtx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function VoiceInput({
  products,
  onTransactionSaved,
  onConfirmCountRequest,
  compact = false,
}) {
  const [lang, setLang] = useState('en-IN');
  const [useSmartAI, setUseSmartAI] = useState(true);
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [transcript, setTranscript] = useState('');
  const [showTypeBox, setShowTypeBox] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');
  const alternativesRef = useRef([]);
  const speechSupported = isSpeechSupported();

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  function buildWarnings(entry, matchedProduct) {
    const warnings = [];
    if (Array.isArray(entry.warnings)) {
      warnings.push(...entry.warnings);
    }
    if (!matchedProduct && !warnings.some((w) => w.toLowerCase().includes('product'))) {
      warnings.push('Product not found in your inventory — pick a product before saving.');
    }
    if ((entry.quantity === '' || entry.quantity === null || Number(entry.quantity) <= 0) &&
        !warnings.some((w) => w.toLowerCase().includes('quantity'))) {
      warnings.push('Quantity is missing — enter a positive number.');
    }
    if (matchedProduct && (!matchedProduct.hasConfirmedQuantity || matchedProduct.quantity === null)) {
      warnings.push('Starting count not confirmed — set exact count before updating stock.');
    }
    return warnings;
  }

  async function runParse(rawText, alternatives = []) {
    const text = (rawText || '').trim();
    if (!text) {
      setError('No command captured. Speak clearly or type your transaction below.');
      return;
    }
    if (products.length === 0) {
      setError('Add or import products first so voice commands can match your inventory.');
      return;
    }

    setError('');
    setStatusMessage('');
    setParsing(true);

    try {
      let parsedEntries = [];
      if (useSmartAI) {
        try {
          const aiEntries = await parseVoiceWithAI(text, alternatives);
          parsedEntries = aiEntries.map((entry, idx) => {
            const product = products.find((p) => p.id === entry.productId) || null;
            return {
              id: `ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              rawSegment: entry.rawSegment || text,
              type: entry.type === 'PURCHASE' ? 'PURCHASE' : 'SALE',
              needsTypeReview: false,
              productId: product ? product.id : '',
              quantity: entry.quantity ?? '',
              unit: product ? product.unit : entry.unit || 'Pieces',
              price: entry.price ?? '',
              confidence: entry.confidence || (product ? 'high' : 'unknown'),
              note: entry.note || '',
              source: 'voice-ai',
              warnings: buildWarnings(entry, product),
            };
          });
        } catch (aiErr) {
          // Transparently fall back to deterministic Hinglish parser if AI route fails
          const fallback = parseTransactionLocally(text, products).map((d) => ({
            ...d,
            source: 'voice-local',
            warnings: buildWarnings(
              d,
              products.find((p) => p.id === d.productId) || null
            ),
          }));
          setStatusMessage(
            `Smart AI unavailable (${getApiErrorMessage(aiErr)}). Parsed with offline Hinglish rules — please double-check.`
          );
          setDrafts(fallback);
          return;
        }
      } else {
        parsedEntries = parseTransactionLocally(text, products).map((d) => ({
          ...d,
          source: 'voice-local',
          warnings: buildWarnings(
            d,
            products.find((p) => p.id === d.productId) || null
          ),
        }));
      }

      if (parsedEntries.length === 0) {
        setError(
          'Could not understand a transaction from that command. Try: "aaj 5 handle bech diye" or "2 box screw aaye".'
        );
      }
      setDrafts(parsedEntries);
    } finally {
      setParsing(false);
    }
  }

  function handleToggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setError('');
    setStatusMessage('');
    setDrafts([]);
    setTranscript('');
    transcriptRef.current = '';
    alternativesRef.current = [];

    const rec = startListening({
      lang,
      onInterim: (text) => {
        transcriptRef.current = text;
        setTranscript(text);
      },
      onFinal: (text, alts) => {
        transcriptRef.current = text;
        alternativesRef.current = Array.isArray(alts) ? alts : [];
        setTranscript(text);
      },
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: (finalText, alts) => {
        setListening(false);
        recognitionRef.current = null;
        const captured = (finalText || transcriptRef.current || '').trim();
        const finalAlts =
          Array.isArray(alts) && alts.length > 0 ? alts : alternativesRef.current;
        if (captured) {
          transcriptRef.current = captured;
          alternativesRef.current = finalAlts;
          setTranscript(captured);
          runParse(captured, finalAlts);
        }
      },
    });

    if (rec) {
      recognitionRef.current = rec;
      setListening(true);
    }
  }

  function updateDraft(id, patch) {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const next = { ...d, ...patch };
        if (Object.prototype.hasOwnProperty.call(patch, 'productId')) {
          const p = products.find((item) => item.id === patch.productId);
          if (p) next.unit = p.unit;
        }
        return next;
      })
    );
  }

  function removeDraft(id) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  }

  async function handleConfirmDraft(draft) {
    setError('');
    const product = products.find((p) => p.id === draft.productId);
    if (!product) {
      setError('Select a matching product before confirming this voice entry.');
      return;
    }
    if (!product.hasConfirmedQuantity || product.quantity === null) {
      setError(
        `Set an exact starting count for "${product.name}" before saving this transaction.`
      );
      return;
    }
    const qtyNum = Number(draft.quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setError('Enter a valid quantity greater than 0 before confirming.');
      return;
    }
    if (draft.type === 'SALE' && qtyNum > product.quantity) {
      setError(
        `Cannot sell ${qtyNum} ${product.unit} of ${product.name}. Only ${product.quantity} in stock.`
      );
      return;
    }

    let priceNum = null;
    if (draft.price !== '' && draft.price !== null && draft.price !== undefined) {
      priceNum = Number(draft.price);
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        setError('Price must be 0 or higher.');
        return;
      }
    }

    setSavingId(draft.id);
    try {
      const data = await createTransaction({
        productId: product.id,
        type: draft.type,
        quantity: qtyNum,
        price: priceNum,
        source: draft.source || 'voice-local',
        rawInput: draft.rawSegment || transcript,
        note: draft.note || '',
        clientRequestId: makeRequestId(),
      });
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      setStatusMessage(
        `Saved: ${draft.type === 'SALE' ? 'Sold' : 'Purchased'} ${qtyNum} ${product.unit} of ${product.name}. New stock: ${data.product?.quantity} ${product.unit}.`
      );
      if (onTransactionSaved) await onTransactionSaved(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSavingId('');
    }
  }

  return (
    <div className={`bg-white border border-slate-200 rounded-xl ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Voice transaction entry</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Speak naturally in Hinglish, Hindi, or English. Nothing saves until you confirm below.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Speech language"
            className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="en-IN">Hinglish / English (IN)</option>
            <option value="hi-IN">Hindi / Hinglish (IN)</option>
          </select>

          <button
            type="button"
            onClick={() => setUseSmartAI((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              useSmartAI
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
            title="Toggle between Smart AI Hinglish parsing and offline deterministic rules"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{useSmartAI ? 'Smart AI parse' : 'Offline rules'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTypeBox((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>{showTypeBox ? 'Hide text box' : 'Type instead'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <button
          type="button"
          onClick={handleToggleMic}
          disabled={!speechSupported && !listening}
          className={`flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            listening
              ? 'bg-red-700 hover:bg-red-800 text-white'
              : 'bg-blue-700 hover:bg-blue-800 text-white disabled:bg-slate-300 disabled:cursor-not-allowed'
          }`}
        >
          {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span>{listening ? 'Stop listening' : 'Tap to speak'}</span>
        </button>

        <div className="flex-1 min-w-0">
          {transcript ? (
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-slate-500">Heard</div>
              <div className="text-sm text-slate-900 mt-0.5 break-words">{transcript}</div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 leading-relaxed">
              Try Hinglish: <span className="text-slate-700 font-medium">&ldquo;aaj 5 handle aur 2 lock bech diye&rdquo;</span>,{' '}
              <span className="text-slate-700 font-medium">&ldquo;200 ka fevicol diya&rdquo;</span>, or{' '}
              <span className="text-slate-700 font-medium">&ldquo;3 kabja bika aur 2 darjan ledu aaye&rdquo;</span>.
            </div>
          )}
        </div>
      </div>

      {(showTypeBox || !speechSupported) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runParse(transcript);
          }}
          className="mt-4 flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={transcript}
            onChange={(e) => {
              transcriptRef.current = e.target.value;
              setTranscript(e.target.value);
            }}
            placeholder='Type a command, e.g. "5 drawer channels sold"'
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={parsing || !transcript.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {parsing ? 'Understanding...' : 'Parse command'}
          </button>
        </form>
      )}

      {parsing && (
        <div className="mt-3 text-xs text-slate-600">
          Understanding command and matching your inventory...
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="mt-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {statusMessage}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">
              Review &amp; confirm before saving ({drafts.length})
            </h3>
            <button
              type="button"
              onClick={() => setDrafts([])}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Clear all
            </button>
          </div>

          {drafts.map((draft) => {
            const matchedProduct = products.find((p) => p.id === draft.productId) || null;
            const qtyNum = Number(draft.quantity);
            const hasValidQty = Number.isFinite(qtyNum) && qtyNum > 0;
            const isUnconfirmed =
              matchedProduct &&
              (!matchedProduct.hasConfirmedQuantity || matchedProduct.quantity === null);
            const previewNewQty =
              matchedProduct && !isUnconfirmed && hasValidQty
                ? draft.type === 'SALE'
                  ? matchedProduct.quantity - qtyNum
                  : matchedProduct.quantity + qtyNum
                : null;
            const wouldGoNegative = previewNewQty !== null && previewNewQty < 0;

            return (
              <div
                key={draft.id}
                className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs text-slate-600">
                    Heard: <span className="font-medium text-slate-900">&ldquo;{draft.rawSegment}&rdquo;</span>
                    {draft.note && <span className="ml-2 text-slate-500">· {draft.note}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDraft(draft.id)}
                    aria-label="Discard draft"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Type</label>
                    <select
                      value={draft.type}
                      onChange={(e) => updateDraft(draft.id, { type: e.target.value, needsTypeReview: false })}
                      className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      <option value="SALE">Sale (out)</option>
                      <option value="PURCHASE">Purchase (in)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Product</label>
                    <select
                      value={draft.productId}
                      onChange={(e) => updateDraft(draft.id, { productId: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      <option value="">Pick a product...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.hasConfirmedQuantity && p.quantity !== null ? `${p.quantity} ${p.unit}` : 'uncounted'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Qty {matchedProduct ? `(${matchedProduct.unit})` : ''}
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={draft.quantity}
                      onChange={(e) => updateDraft(draft.id, { quantity: e.target.value })}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Price ₹</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={draft.price}
                      onChange={(e) => updateDraft(draft.id, { price: e.target.value })}
                      placeholder="Opt."
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {draft.warnings?.length > 0 && (
                  <div className="text-xs text-amber-800 space-y-0.5">
                    {draft.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                  <div className="text-xs text-slate-600">
                    {matchedProduct && isUnconfirmed && (
                      <div className="flex items-center gap-2 text-amber-800">
                        <span>Exact starting count needed before updating stock.</span>
                        {onConfirmCountRequest && (
                          <button
                            type="button"
                            onClick={() => onConfirmCountRequest(matchedProduct)}
                            className="font-medium text-blue-700 underline underline-offset-2 cursor-pointer"
                          >
                            Set count
                          </button>
                        )}
                      </div>
                    )}
                    {matchedProduct && !isUnconfirmed && previewNewQty !== null && (
                      <span className={wouldGoNegative ? 'text-red-700 font-medium' : 'text-slate-700'}>
                        Stock preview:{' '}
                        <span className="font-mono tabular-nums">
                          {matchedProduct.quantity} → {Math.round(previewNewQty * 100) / 100} {matchedProduct.unit}
                        </span>
                        {wouldGoNegative ? ' (not enough stock)' : ''}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={
                      savingId === draft.id ||
                      !matchedProduct ||
                      !hasValidQty ||
                      isUnconfirmed ||
                      wouldGoNegative
                    }
                    onClick={() => handleConfirmDraft(draft)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingId === draft.id ? 'Saving...' : 'Confirm & save'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
