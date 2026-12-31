/**
 * Browser Web Speech API wrapper.
 * Kept isolated so another STT provider (e.g. local or hosted Whisper)
 * can be swapped in later without touching UI components.
 */

export function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

export function startListening({
  lang = 'en-IN',
  onInterim,
  onFinal,
  onError,
  onEnd,
}) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    if (onError) {
      onError('Voice input is not supported in this browser. Use "Type instead" below.');
    }
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;

  let finalTranscript = '';
  let latestCombined = '';
  let latestAlternatives = [];

  recognition.onresult = (event) => {
    let finals = '';
    let interim = '';
    const altChunks = [];
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = (result[0]?.transcript || '').trim();
      if (!text) continue;
      if (result.isFinal) {
        finals += ` ${text}`;
      } else {
        interim += ` ${text}`;
      }
      if (result.length > 1) {
        for (let a = 1; a < Math.min(result.length, 3); a += 1) {
          const alt = (result[a]?.transcript || '').trim();
          if (alt && alt.toLowerCase() !== text.toLowerCase() && !altChunks.includes(alt)) {
            altChunks.push(alt);
          }
        }
      }
    }
    finalTranscript = finals.trim();
    latestCombined = `${finalTranscript} ${interim}`.trim();
    latestAlternatives = altChunks.slice(0, 4);
    if (onInterim) onInterim(latestCombined);
    if (onFinal && finalTranscript) onFinal(finalTranscript, latestAlternatives);
  };

  recognition.onerror = (event) => {
    const code = event.error;
    let message = 'Could not capture voice input. Try again or type instead.';
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      message = 'Microphone permission was blocked. Allow microphone access or use "Type instead".';
    } else if (code === 'no-speech') {
      message = 'No speech detected. Speak clearly near the mic or try "Type instead".';
    } else if (code === 'network') {
      message = 'Speech service needs internet in this browser. Use "Type instead" offline.';
    } else if (code === 'aborted') {
      return;
    }
    if (onError) onError(message);
  };

  recognition.onend = () => {
    if (onEnd) onEnd(finalTranscript || latestCombined, latestAlternatives);
  };

  try {
    recognition.start();
  } catch (err) {
    if (onError) {
      onError(err?.message || 'Unable to start microphone.');
    }
    return null;
  }

  return recognition;
}
