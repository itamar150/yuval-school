// Read a number aloud: pre-recorded mp3 files in the voice "Avri" (user's choice, 30.11.2026),
// one file per number 0.1 .. 5.9 (audio/wNN.mp3, NN = tenths). Same voice on every device and browser.
// The files are made by tools/make-audio.py from the engine's phrase(t).
import { h } from './dom.js';

const AUDIO_DIR = new URL('../../audio/', import.meta.url);
let current = null;

/** URL of the recording of t (in tenths, 1..59, not a whole number). */
export const audioUrl = (t) => new URL(`w${String(t).padStart(2, '0')}.mp3`, AUDIO_DIR).href;

/** Stops any reading in progress (next question, leaving the round). */
export function stopSpeaking() {
  if (!current) return;
  current.pause();
  current = null;
}

export function speak(t) {
  stopSpeaking();
  if (typeof Audio !== 'function') return false;
  const a = new Audio(audioUrl(t));
  current = a;
  const p = a.play();
  if (p && typeof p.catch === 'function') p.catch(() => {}); // autoplay or network refusal: stay silent, never throw
  return true;
}

/** A 🔊 button that plays the recording of t. */
export function speakButton(t, label = 'השמעה', caption = '') {
  return h('button', { class: 'speak-btn', type: 'button', 'data-role': 'speak', 'data-t': t, 'aria-label': label, title: label, onclick: () => speak(t) },
    caption ? `🔊 ${caption}` : '🔊');
}
