// Read a number aloud in Hebrew with the browser's voice (user's choice: Avri, rate 1).
// No Hebrew voice on the device ⇒ the button stays hidden; nothing else changes.
import { h } from './dom.js';

const RATE = 1;
const PREFERRED = /avri/i;
const synth = () => (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);

/** The voice to use: Avri if the device has it, else any Hebrew voice, else null. */
export function hebrewVoice() {
  const s = synth();
  if (!s) return null;
  const he = s.getVoices().filter((v) => /^(he|iw)([-_]|$)/i.test(v.lang)); // he-IL, he_IL (Android), iw-IL
  return he.find((v) => PREFERRED.test(v.name)) || he[0] || null;
}

/** Stops any reading in progress (next question, leaving the round). */
export function stopSpeaking() { synth()?.cancel(); }

export function speak(text) {
  const s = synth();
  const voice = hebrewVoice();
  if (!s || !voice) return false;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = RATE;
  s.speak(u);
  return true;
}

/** A 🔊 button that reads `text`. Hidden until the device has a Hebrew voice (voices load late in some browsers). */
export function speakButton(text, label = 'השמעה', caption = '') {
  const btn = h('button', { class: 'speak-btn', type: 'button', 'data-role': 'speak', 'aria-label': label, title: label, hidden: true, onclick: () => speak(text) },
    caption ? `🔊 ${caption}` : '🔊');
  btn.hidden = !hebrewVoice();
  listen();
  return btn;
}

// one listener for the whole page: when the voice list arrives, show/hide every speak button on screen
let listening = false;
function listen() {
  const s = synth();
  if (listening || !s?.addEventListener) return;
  listening = true;
  s.addEventListener('voiceschanged', () => {
    const off = !hebrewVoice();
    document.querySelectorAll('.speak-btn').forEach((b) => { b.hidden = off; });
  });
}
